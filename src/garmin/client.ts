import type { GarminAccess } from '../config.ts';

const DIRECT_BASE_URL = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
/** Reuse a token only while it has at least this much life left */
const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;
const DEFAULT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 400;

export interface GarminClient {
  /** GET a Garmin API path; resolves to null when Garmin answers 204 (no data) */
  get<T>(path: string): Promise<T | null>;
}

export class GarminError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GarminError';
    this.status = status;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Returns the JWT's `exp` claim in ms, or a 24h default if it can't be read. */
export function getJwtExpiry(token: string, now = Date.now()): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString());
    if (typeof payload.exp === 'number') return payload.exp * 1000;
  } catch {
    // Not a decodable JWT; fall through to the default
  }
  return now + DEFAULT_TOKEN_TTL_MS;
}

export function createGarminClient(
  access: GarminAccess,
  fetchImpl: typeof fetch = fetch,
): GarminClient {
  const baseUrl = access.kind === 'proxy' ? access.url : DIRECT_BASE_URL;
  // Through the proxy, the Worker holds the API key
  const tokenUrl = access.kind === 'proxy' ? `${baseUrl}/token` : `${baseUrl}${TOKEN_PATH}`;
  const tokenHeaders: Record<string, string> =
    access.kind === 'proxy'
      ? { 'X-Proxy-Secret': access.secret }
      : { Authorization: `ApiKey ${access.apiKey}` };
  // The proxy rejects requests without this header
  const proxyHeaders: Record<string, string> =
    access.kind === 'proxy' ? { 'X-Proxy-Secret': access.secret } : {};

  let token: { value: string; expiresAt: number } | null = null;
  let pendingToken: Promise<string> | null = null;

  /** fetch() that retries once on network errors and 502-504, and names the host on failure */
  async function send(url: string, init: RequestInit): Promise<Response> {
    for (let attempt = 1; ; attempt++) {
      const isLastAttempt = attempt >= MAX_ATTEMPTS;
      try {
        const res = await fetchImpl(url, init);
        if (res.status >= 502 && res.status <= 504 && !isLastAttempt) {
          await res.body?.cancel();
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        return res;
      } catch (err) {
        if (!isLastAttempt) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        const e = err as Error & { cause?: { code?: string; message?: string } };
        const reason = e.cause?.code || e.cause?.message || e.message;
        throw new Error(`Request to ${new URL(url).host} failed: ${reason}`);
      }
    }
  }

  async function fetchToken(): Promise<string> {
    const res = await send(tokenUrl, { method: 'POST', headers: tokenHeaders });
    if (!res.ok) {
      const text = await res.text();
      throw new GarminError(`Garmin token exchange failed (${res.status}): ${text}`, res.status);
    }

    // Garmin returns the bare JWT as text; also accept an { access_token, expires_in } object
    const body = (await res.text()).trim();
    const data: { access_token: string; expires_in?: number } = body.startsWith('{')
      ? JSON.parse(body)
      : { access_token: body };
    token = {
      value: data.access_token,
      expiresAt: data.expires_in
        ? Date.now() + data.expires_in * 1000
        : getJwtExpiry(data.access_token),
    };
    return token.value;
  }

  function getToken(): Promise<string> {
    if (token && Date.now() < token.expiresAt - TOKEN_REFRESH_MARGIN_MS) {
      return Promise.resolve(token.value);
    }
    // Share one exchange between concurrent callers (e.g. a 7-day chart fetch)
    pendingToken ??= fetchToken().finally(() => {
      pendingToken = null;
    });
    return pendingToken;
  }

  async function get<T>(path: string, isRetry = false): Promise<T | null> {
    const res = await send(`${baseUrl}${path}`, {
      headers: {
        Authorization: `Bearer ${await getToken()}`,
        Accept: 'application/json',
        ...proxyHeaders,
      },
    });

    if (res.status === 401 && !isRetry) {
      // The token was revoked or expired early; get a fresh one and try again
      await res.body?.cancel();
      token = null;
      return get<T>(path, true);
    }
    if (!res.ok) {
      const text = await res.text();
      throw new GarminError(`Garmin GET ${path} failed (${res.status}): ${text}`, res.status);
    }
    // Some endpoints (e.g. HRV) answer 204 with an empty body when there's no data
    if (res.status === 204) return null;
    return (await res.json()) as T;
  }

  return { get: (path) => get(path) };
}
