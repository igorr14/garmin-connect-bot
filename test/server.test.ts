import assert from 'node:assert/strict';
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
  server = createServer(harness.bot, config).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => server.close());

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
  assert.match(String(harness.sent('sendMessage').at(-1)?.payload.text), /ETIMEDOUT/);
});
