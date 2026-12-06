import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGarminClient, getJwtExpiry, GarminError } from '../src/garmin/client.ts';

interface Call {
  url: string;
  headers: Record<string, string>;
  method: string;
}

type Responder = (call: Call, n: number) => Response | Error;

/** A fetch stand-in that records requests and answers from `respond`. */
function fakeFetch(respond: Responder) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit = {}) => {
    const call = { url, headers: (init.headers ?? {}) as Record<string, string>, method: init.method ?? 'GET' };
    calls.push(call);
    const result = respond(call, calls.length);
    if (result instanceof Error) throw result;
    return result;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const jwt = (exp: number) =>
  `h.${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.s`;
const FAR_FUTURE = Math.floor(Date.now() / 1000) + 3600;
const isToken = (call: Call) => call.url.includes('/token');

test('exchanges the API key for a bare-JWT token, then sends it as a Bearer', async () => {
  const token = jwt(FAR_FUTURE);
  const { impl, calls } = fakeFetch((call) =>
    isToken(call) ? new Response(token) : Response.json({ ok: true }),
  );
  const client = createGarminClient({ kind: 'direct', apiKey: 'KEY' }, impl);

  assert.deepEqual(await client.get('/some/path'), { ok: true });
  assert.equal(calls[0]?.method, 'POST');
  assert.equal(calls[0]?.headers.Authorization, 'ApiKey KEY');
  assert.equal(calls[1]?.url, 'https://personal.connectapi.garmin.com/some/path');
  assert.equal(calls[1]?.headers.Authorization, `Bearer ${token}`);
});

test('accepts a JSON token response and caches the token between calls', async () => {
  const { impl, calls } = fakeFetch((call) =>
    isToken(call) ? Response.json({ access_token: 'T', expires_in: 3600 }) : Response.json({}),
  );
  const client = createGarminClient({ kind: 'direct', apiKey: 'K' }, impl);
  await client.get('/a');
  await client.get('/b');
  assert.equal(calls.filter(isToken).length, 1);
});

test('concurrent requests share one token exchange', async () => {
  const { impl, calls } = fakeFetch((call) =>
    isToken(call) ? new Response(jwt(FAR_FUTURE)) : Response.json({}),
  );
  const client = createGarminClient({ kind: 'direct', apiKey: 'K' }, impl);
  await Promise.all([client.get('/1'), client.get('/2'), client.get('/3')]);
  assert.equal(calls.filter(isToken).length, 1);
});

test('through the proxy, every request carries the proxy secret and no API key', async () => {
  const { impl, calls } = fakeFetch((call) =>
    isToken(call) ? new Response(jwt(FAR_FUTURE)) : Response.json({}),
  );
  const client = createGarminClient({ kind: 'proxy', url: 'https://proxy.example', secret: 'S' }, impl);
  await client.get('/x');
  assert.equal(calls[0]?.url, 'https://proxy.example/token');
  assert.ok(calls.every((c) => c.headers['X-Proxy-Secret'] === 'S'));
  assert.ok(calls.every((c) => !c.headers.Authorization?.startsWith('ApiKey')));
  assert.equal(calls[1]?.url, 'https://proxy.example/x');
});

test('a 204 means "no data" and resolves to null', async () => {
  const { impl } = fakeFetch((call) =>
    isToken(call) ? new Response(jwt(FAR_FUTURE)) : new Response(null, { status: 204 }),
  );
  const client = createGarminClient({ kind: 'direct', apiKey: 'K' }, impl);
  assert.equal(await client.get('/hrv-service/hrv/2026-12-07'), null);
});

test('a 401 triggers one token refresh and a retry', async () => {
  let dataCalls = 0;
  const { impl, calls } = fakeFetch((call) => {
    if (isToken(call)) return new Response(jwt(FAR_FUTURE));
    return ++dataCalls === 1 ? new Response('expired', { status: 401 }) : Response.json({ ok: 1 });
  });
  const client = createGarminClient({ kind: 'direct', apiKey: 'K' }, impl);
  assert.deepEqual(await client.get('/x'), { ok: 1 });
  assert.equal(calls.filter(isToken).length, 2);
});

test('HTTP errors keep the status without disclosing the provider body', async () => {
  const { impl } = fakeFetch((call) =>
    isToken(call) ? new Response(jwt(FAR_FUTURE)) : new Response('nope', { status: 403 }),
  );
  const client = createGarminClient({ kind: 'direct', apiKey: 'K' }, impl);
  await assert.rejects(client.get('/x'), (err: unknown) => {
    assert.ok(err instanceof GarminError);
    assert.equal(err.status, 403);
    assert.match(err.message, /Garmin GET failed \(403\)/);
    assert.doesNotMatch(err.message, /nope/);
    return true;
  });
});

test('identical reads share work, cache for 30 seconds, and refresh bypasses that cache', async (t) => {
  const now = t.mock.method(Date, 'now', () => 1_000_000);
  let reads = 0;
  const { impl, calls } = fakeFetch((call) =>
    isToken(call) ? Response.json({ access_token: 'T', expires_in: 60 }) : Response.json(++reads),
  );
  const client = createGarminClient({ kind: 'direct', apiKey: 'K' }, impl);
  assert.deepEqual(await Promise.all([client.get('/x'), client.get('/x'), client.get('/x')]), [1, 1, 1]);
  assert.equal(await client.get('/x'), 1);
  assert.equal(await client.get('/x', { fresh: true }), 2);
  assert.equal(await client.get('/x'), 2);
  now.mock.mockImplementation(() => 1_031_000);
  assert.equal(await client.get('/x'), 3);
  assert.equal(calls.filter(isToken).length, 1, 'a valid short-lived token is reused');
});

test('failed reads are not cached and an empty token is never sent', async () => {
  let reads = 0;
  const { impl } = fakeFetch((call) => isToken(call) ? Response.json({ access_token: 'T' })
    : ++reads === 1 ? new Response('no', { status: 403 }) : Response.json('yes'));
  const client = createGarminClient({ kind: 'direct', apiKey: 'K' }, impl);
  await assert.rejects(client.get('/x'), GarminError);
  assert.equal(await client.get('/x'), 'yes');

  const empty = fakeFetch(() => new Response(''));
  await assert.rejects(createGarminClient({ kind: 'direct', apiKey: 'K' }, empty.impl).get('/x'), /Invalid Garmin token/);
  assert.equal(empty.calls.length, 1);
});

test('a network blip is retried once; a persistent failure names the host and cause', async () => {
  let attempts = 0;
  const flaky = fakeFetch((call) => {
    if (isToken(call)) return new Response(jwt(FAR_FUTURE));
    return ++attempts === 1 ? new TypeError('fetch failed') : Response.json({ ok: 1 });
  });
  const client = createGarminClient({ kind: 'direct', apiKey: 'K' }, flaky.impl);
  assert.deepEqual(await client.get('/x'), { ok: 1 });

  const cause = Object.assign(new TypeError('fetch failed'), { cause: { code: 'ETIMEDOUT' } });
  const down = fakeFetch(() => cause);
  const failing = createGarminClient({ kind: 'proxy', url: 'https://proxy.example', secret: 'S' }, down.impl);
  await assert.rejects(failing.get('/x'), /Request to proxy\.example failed: ETIMEDOUT/);
  assert.equal(down.calls.length, 2);
});

test('getJwtExpiry reads exp, and falls back to 24h for an opaque token', () => {
  assert.equal(getJwtExpiry(jwt(1_800_000_000)), 1_800_000_000_000);
  assert.equal(getJwtExpiry('not-a-jwt', 1000), 1000 + 86_400_000);
});
