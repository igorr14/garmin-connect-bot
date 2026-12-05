// When set, all Garmin traffic goes through the Cloudflare Worker proxy
const PROXY_URL = process.env.GARMIN_PROXY_URL?.replace(/\/+$/, '');
const GARMIN_BASE_URL = PROXY_URL || 'https://personal.connectapi.garmin.com';
const TOKEN_URL = PROXY_URL
  ? `${PROXY_URL}/token`
  : `${GARMIN_BASE_URL}/personalapitoken-service/personal-api/personal-api-key/token`;
// The proxy rejects requests without this header
const PROXY_HEADERS = PROXY_URL ? { 'X-Proxy-Secret': process.env.GARMIN_PROXY_SECRET } : {};

let cachedToken = null;
let tokenExpiresAt = 0;

/**
 * fetch() wrapper whose network errors name the host and cause (e.g. ETIMEDOUT).
 */
async function fetchWithContext(url, options) {
  try {
    return await fetch(url, options);
  } catch (err) {
    const cause = err.cause?.code || err.cause?.message || err.message;
    throw new Error(`Request to ${new URL(url).host} failed: ${cause}`);
  }
}

/**
 * Returns the JWT's `exp` claim in ms, or 24 hours from now if it can't be read.
 */
function getJwtExpiry(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    if (payload.exp) return payload.exp * 1000;
  } catch {
    // Not a decodable JWT; fall through to the default
  }
  return Date.now() + 86400 * 1000;
}

async function getAccessToken() {
  // Reuse token if it has at least 5 minutes of life left
  if (cachedToken && Date.now() < tokenExpiresAt - 5 * 60 * 1000) {
    return cachedToken;
  }

  const res = await fetchWithContext(TOKEN_URL, {
    method: 'POST',
    // Through the proxy, the Worker holds the API key
    headers: PROXY_URL
      ? PROXY_HEADERS
      : { Authorization: `ApiKey ${process.env.GARMIN_PERSONAL_API_KEY}` },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Garmin token exchange failed (${res.status}): ${errText}`);
  }

  // Garmin returns the bare JWT as text; also accept an { access_token, expires_in } object
  const body = (await res.text()).trim();
  const data = body.startsWith('{') ? JSON.parse(body) : { access_token: body };
  cachedToken = data.access_token;
  tokenExpiresAt = data.expires_in
    ? Date.now() + data.expires_in * 1000
    : getJwtExpiry(cachedToken);

  return cachedToken;
}

/**
 * Performs an authenticated GET request against the Garmin Personal API.
 */
export async function garminGet(path) {
  const token = await getAccessToken();
  const res = await fetchWithContext(`${GARMIN_BASE_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...PROXY_HEADERS,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Garmin GET ${path} failed (${res.status}): ${errText}`);
  }

  // Some endpoints (e.g. HRV) answer 204 with an empty body when there's no data
  if (res.status === 204) return null;

  return res.json();
}

/**
 * Returns a YYYY-MM-DD date string in the Europe/Kyiv timezone.
 */
export function getLocalDateString(daysOffset = 0) {
  const date = new Date(Date.now() + daysOffset * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
