import type { GarminAccess } from '../config.ts';

const DIRECT_BASE_URL = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
/** Reuse a token only while it has at least this much life left */
const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;
const DEFAULT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 400;
const REQUEST_TIMEOUT_MS = 4_000;
const CACHE_TTL_MS = 30_000;
const CACHE_LIMIT = 256;

export interface GarminClient {
  /** Resolves to null when Garmin answers 204. Fresh reads bypass cached responses. */
  get<T>(path: string, options?: { fresh?: boolean }): Promise<T | null>;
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
    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp * 1000)) return payload.exp * 1000;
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

  type Token = { value: string; refreshAt: number };
  let token: Token | null = null;
  let pendingToken: Promise<Token> | null = null;
  const cache = new Map<string, { value: unknown; expiresAt: number }>();
  const inFlight = new Map<string, Promise<unknown>>();

  /** fetch() that retries once on network errors and 502-504, and names the host on failure */
  async function send(url: string, init: RequestInit): Promise<Response> {
    for (let attempt = 1; ; attempt++) {
      const isLastAttempt = attempt >= MAX_ATTEMPTS;
      try {
        const res = await fetchImpl(url, {
          ...init,
          redirect: 'error',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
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
        const code = e?.cause?.code;
        const reason = typeof code === 'string' && /^[A-Z0-9_]{1,40}$/.test(code)
          ? code : e?.name === 'TimeoutError' ? 'timeout' : 'network error';
        throw new GarminError(`Request to ${new URL(url).host} failed: ${reason}`, 0);
      }
    }
  }

  async function fetchToken(): Promise<Token> {
    const res = await send(tokenUrl, { method: 'POST', headers: tokenHeaders });
    if (!res.ok) {
      await res.body?.cancel();
      throw new GarminError(`Garmin token exchange failed (${res.status})`, res.status);
    }

    // Garmin returns the bare JWT as text; also accept an { access_token, expires_in } object
    let data: { access_token?: unknown; expires_in?: unknown } | null;
    try {
      const body = (await res.text()).trim();
      data = body.startsWith('{') ? JSON.parse(body) : { access_token: body };
    } catch {
      throw new GarminError('Invalid Garmin token response', res.status);
    }
    if (typeof data?.access_token !== 'string' || !/^[-A-Za-z0-9._~+/]+=*$/.test(data.access_token)) {
      throw new GarminError('Invalid Garmin token response', res.status);
    }
    const now = Date.now();
    const expiresAt = typeof data.expires_in === 'number' && Number.isFinite(data.expires_in * 1000) && data.expires_in > 0
      ? now + data.expires_in * 1000
      : getJwtExpiry(data.access_token, now);
    token = {
      value: data.access_token,
      refreshAt: expiresAt - Math.min(TOKEN_REFRESH_MARGIN_MS, Math.max(0, (expiresAt - now) / 10)),
    };
    return token;
  }

  function getToken(): Promise<Token> {
    if (token && Date.now() < token.refreshAt) {
      return Promise.resolve(token);
    }
    // Share one exchange between concurrent callers (e.g. a 7-day chart fetch)
    pendingToken ??= fetchToken().finally(() => {
      pendingToken = null;
    });
    return pendingToken;
  }

  async function fetchPath<T>(path: string, isRetry = false): Promise<T | null> {
    const usedToken = await getToken();
    const res = await send(`${baseUrl}${path}`, {
      headers: {
        Authorization: `Bearer ${usedToken.value}`,
        Accept: 'application/json',
        ...proxyHeaders,
      },
    });

    if (res.status === 401 && !isRetry) {
      // The token was revoked or expired early; get a fresh one and try again
      await res.body?.cancel();
      if (token === usedToken) token = null;
      return fetchPath<T>(path, true);
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new GarminError(`Garmin GET failed (${res.status})`, res.status);
    }
    // Some endpoints (e.g. HRV) answer 204 with an empty body when there's no data
    if (res.status === 204) return null;
    try {
      return (await res.json()) as T;
    } catch {
      throw new GarminError('Could not read Garmin data response', res.status);
    }
  }

  function get<T>(path: string, options?: { fresh?: boolean }): Promise<T | null> {
    const pending = inFlight.get(path);
    if (pending) return pending as Promise<T | null>;
    const cached = cache.get(path);
    if (!options?.fresh && cached && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached.value as T | null);
    }
    cache.delete(path);
    const request = fetchPath<T>(path).then((value) => {
      cache.set(path, { value, expiresAt: Date.now() + CACHE_TTL_MS });
      const oldest = cache.keys().next().value;
      if (cache.size > CACHE_LIMIT && oldest !== undefined) cache.delete(oldest);
      return value;
    }).finally(() => inFlight.delete(path));
    inFlight.set(path, request);
    return request;
  }

  return { get };
}
