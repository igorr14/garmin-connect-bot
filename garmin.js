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

async function getAccessToken() {
  // Reuse token if it has at least 5 minutes of life left
  if (cachedToken && Date.now() < tokenExpiresAt - 5 * 60 * 1000) {
    return cachedToken;
  }

  const res = await fetch(TOKEN_URL, {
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

  const data = await res.json();
  cachedToken = data.access_token;
  // Tokens last 24 hours (86400s) unless expires_in specifies shorter
  const expiresInSec = data.expires_in || 86400;
  tokenExpiresAt = Date.now() + expiresInSec * 1000;

  return cachedToken;
}

/**
 * Performs an authenticated GET request against the Garmin Personal API.
 */
export async function garminGet(path) {
  const token = await getAccessToken();
  const res = await fetch(`${GARMIN_BASE_URL}${path}`, {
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
