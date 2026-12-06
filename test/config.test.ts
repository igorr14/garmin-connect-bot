import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig } from '../src/config.ts';

const base = {
  TELEGRAM_BOT_TOKEN: '123:abc',
  TELEGRAM_WEBHOOK_SECRET: 'secret',
  ALLOWED_TELEGRAM_USER_ID: '42',
};

test('direct Garmin access with an API key', () => {
  const config = loadConfig({ ...base, GARMIN_PERSONAL_API_KEY: 'key', PUBLIC_URL: 'https://x.example/' });
  assert.deepEqual(config.garmin, { kind: 'direct', apiKey: 'key' });
  assert.equal(config.telegram.allowedUserId, 42);
  assert.equal(config.publicUrl, 'https://x.example');
  assert.equal(config.port, 3000);
});

test('proxy access wins over a direct key and trims the trailing slash', () => {
  const config = loadConfig({
    ...base,
    GARMIN_PERSONAL_API_KEY: 'key',
    GARMIN_PROXY_URL: 'https://proxy.example//',
    GARMIN_PROXY_SECRET: 's',
    PORT: '8080',
  });
  assert.deepEqual(config.garmin, { kind: 'proxy', url: 'https://proxy.example', secret: 's' });
  assert.equal(config.port, 8080);
});

test('reports every problem at once', () => {
  assert.throws(
    () => loadConfig({ ALLOWED_TELEGRAM_USER_ID: 'abc', GARMIN_PROXY_URL: 'https://p.example' }),
    (err: Error) =>
      err.message.includes('TELEGRAM_BOT_TOKEN') &&
      err.message.includes('TELEGRAM_WEBHOOK_SECRET') &&
      err.message.includes('must be a positive integer') &&
      err.message.includes('GARMIN_PROXY_SECRET'),
  );
});

test('rejects invalid ports, IDs, secrets and URLs without echoing their values', () => {
  for (const override of [
    { PORT: '65536' }, { PORT: '0xBB8' }, { ALLOWED_TELEGRAM_USER_ID: '0' },
    { ALLOWED_TELEGRAM_USER_ID: '9007199254740992' }, { TELEGRAM_WEBHOOK_SECRET: 'bad token here' },
    { PUBLIC_URL: 'http://example.com' }, { PUBLIC_URL: 'https://example.com/?token=private-value' },
    { GARMIN_PROXY_URL: 'https://name:private-value@example.com', GARMIN_PROXY_SECRET: 's' },
  ]) {
    assert.throws(() => loadConfig({ ...base, GARMIN_PERSONAL_API_KEY: 'key', ...override }),
      (err: Error) => err.message.includes(Object.keys(override)[0]!) && !err.message.includes('private-value'));
  }
});

test('requires some way to reach Garmin', () => {
  assert.throws(() => loadConfig(base), /GARMIN_PERSONAL_API_KEY/);
});
