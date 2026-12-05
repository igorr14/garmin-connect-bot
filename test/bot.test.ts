import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setup } from './harness.ts';
import { stubApi } from './fixtures.ts';

test('/today replies with the dashboard and its inline keyboard', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('/today'));

  const [reply] = sent('sendMessage');
  assert.ok(reply);
  assert.match(String(reply.payload.text), /Підсумок дня/);
  assert.equal(reply.payload.parse_mode, 'HTML');
  const keyboard = reply.payload.reply_markup as { inline_keyboard: { text: string }[][] };
  assert.equal(keyboard.inline_keyboard[0]?.length, 4);
});

test('the menu keyboard buttons work like commands', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('😴 Сон'));
  assert.match(String(sent('sendMessage')[0]?.payload.text), /Сон/);
});

test('/start shows help with the persistent menu keyboard', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('/start'));
  const reply = sent('sendMessage')[0];
  assert.match(String(reply?.payload.text), /Garmin Connect/);
  assert.ok((reply?.payload.reply_markup as { keyboard?: unknown }).keyboard);
});

test('pressing a tab edits the same message in place', async () => {
  const { bot, press, sent } = await setup();
  await bot.handleUpdate(press('v:hrv:2026-12-03'));

  const [edit] = sent('editMessageText');
  assert.ok(edit);
  assert.match(String(edit.payload.text), /Варіабельність серцевого ритму/);
  assert.match(String(edit.payload.text), /Четвер, 3 грудня 2026/);
  assert.equal(sent('answerCallbackQuery').length, 1);
});

test('the chart button sends a photo with a caption', async () => {
  const { bot, press, sent } = await setup();
  await bot.handleUpdate(press('c:day:2026-12-05'));
  const [photo] = sent('sendPhoto');
  assert.ok(photo);
  assert.match(String(photo.payload.caption), /Кроки за 7 днів/);
});

test('/week sends one album with a chart per view', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('/week'));
  const [album] = sent('sendMediaGroup');
  assert.equal((album?.payload.media as unknown[]).length, 4);
});

test('a stale or unknown button is refused politely', async () => {
  const { bot, press, sent } = await setup();
  await bot.handleUpdate(press('old-format-data'));
  assert.match(String(sent('answerCallbackQuery')[0]?.payload.text), /застаріла/);
  assert.equal(sent('editMessageText').length, 0);
});

test('anyone but the owner is refused, and no Garmin data is fetched', async () => {
  let fetched = 0;
  const api = stubApi({
    dailySummary: async () => {
      fetched++;
      return null;
    },
  });
  const { bot, message, press, sent } = await setup(api);
  await bot.handleUpdate(message('/today', 999));
  await bot.handleUpdate(press('v:day:2026-12-05', 999));

  assert.match(String(sent('sendMessage')[0]?.payload.text), /Доступ заборонено/);
  assert.equal(sent('answerCallbackQuery')[0]?.payload.show_alert, true);
  assert.equal(fetched, 0);
});

test('a Garmin failure is reported to the user instead of crashing the handler', async () => {
  const api = stubApi({
    hrv: async () => {
      throw new Error('Request to proxy.example failed: ETIMEDOUT');
    },
  });
  const { bot, message, sent } = await setup(api);
  const errors = console.error;
  console.error = () => {};
  try {
    await bot.handleUpdate(message('/hrv'));
  } finally {
    console.error = errors;
  }
  const text = String(sent('sendMessage').at(-1)?.payload.text);
  assert.match(text, /Не вдалося отримати дані з Garmin/);
  assert.match(text, /ETIMEDOUT/);
});

test('free text gets a hint instead of silence', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('привіт'));
  assert.match(String(sent('sendMessage')[0]?.payload.text), /Не розумію/);
});
