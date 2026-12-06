import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createServer } from '../src/server.ts';
import { ALLOWED, setup } from './harness.ts';
import { stubApi } from './fixtures.ts';
import type { Server } from 'node:http';

const SECRET = 's';
let failing = false;
let server: Server;
let baseUrl: string;
let harness: Awaited<ReturnType<typeof setup>>;

before(async () => {
  const api = stubApi({
    hrv: async () => {
      if (failing) throw new Error('Request to proxy.example failed: ETIMEDOUT');
      return null;
    },
  });
  harness = await setup(api);
  const config = {
    port: 0,
    publicUrl: undefined,
    telegram: { botToken: '1:test', webhookSecret: SECRET, allowedUserId: ALLOWED },
    garmin: { kind: 'direct' as const, apiKey: 'k' },
  };
  server = createServer(harness.bot, config).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => server?.close());

const post = (update: unknown, secret?: string) =>
  fetch(`${baseUrl}/telegram/webhook`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(secret ? { 'X-Telegram-Bot-Api-Secret-Token': secret } : {}),
    },
    body: JSON.stringify(update),
  });

test('GET /health answers OK', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'OK');
});

test('the webhook rejects a missing or wrong secret and does no work', async () => {
  const before = harness.calls.length;
  assert.equal((await post(harness.message('/today'))).status, 401);
  assert.equal((await post(harness.message('/today'), 'wrong')).status, 401);
  assert.equal(harness.calls.length, before);
});

test('the webhook handles an update that carries the right secret', async () => {
  const res = await post(harness.message('/today'), SECRET);
  assert.equal(res.status, 200);
  assert.match(String(harness.sent('sendMessage').at(-1)?.payload.text), /Підсумок дня/);
});

test('a Garmin failure still answers Telegram with 200 (no endless retries) and tells the user', async () => {
  failing = true;
  const errors = console.error;
  console.error = () => {};
  try {
    const res = await post(harness.message('/hrv'), SECRET);
    assert.equal(res.status, 200);
  } finally {
    console.error = errors;
    failing = false;
  }
  const text = String(harness.sent('sendMessage').at(-1)?.payload.text);
  assert.match(text, /Не вдалося виконати запит/);
  assert.doesNotMatch(text, /ETIMEDOUT/);
});

test('bad JSON is rejected without disclosing the body, and auth runs before JSON parsing', async () => {
  const send = (secret: string) => fetch(`${baseUrl}/telegram/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': secret },
    body: '{private-data',
  });
  assert.equal((await send('wrong')).status, 401);
  const res = await send(SECRET);
  assert.equal(res.status, 400);
  assert.doesNotMatch(await res.text(), /private-data/);
  assert.equal((await post({ message: 'not an update' }, SECRET)).status, 400);
});
