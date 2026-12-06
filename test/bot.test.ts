import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputFile } from 'grammy';
import { setup } from './harness.ts';
import { activities, stubApi } from './fixtures.ts';
import { GarminError } from '../src/garmin/client.ts';

test('/today replies with the dashboard and its inline keyboard', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('/today'));

  const [reply] = sent('sendMessage');
  assert.ok(reply);
  assert.match(String(reply.payload.text), /Підсумок дня/);
  assert.equal(reply.payload.parse_mode, 'HTML');
  assert.equal(reply.payload.protect_content, true);
  const keyboard = reply.payload.reply_markup as { inline_keyboard: { text: string }[][] };
  assert.equal(keyboard.inline_keyboard[0]?.length, 4);
});

test('the menu keyboard buttons work like commands', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('😴 Сон'));
  assert.match(String(sent('sendMessage')[0]?.payload.text), /Сон/);
});

test('/start opens Pulse immediately, and /help restores the persistent keyboard', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('/start'));
  const reply = sent('sendMessage')[0];
  assert.match(String(reply?.payload.text), /Garmin Pulse/);
  assert.match(String(reply?.payload.text), /Body Battery/);
  assert.match(String(reply?.payload.text), /HRV/);
  await bot.handleUpdate(message('/help'));
  assert.ok((sent('sendMessage')[1]?.payload.reply_markup as { keyboard?: unknown }).keyboard);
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

test('/charts sends a protected album with a chart per view', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('/charts'));
  const [album] = sent('sendMediaGroup');
  assert.equal((album?.payload.media as unknown[]).length, 4);
  assert.equal(album?.payload.protect_content, true);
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
      throw new GarminError('private-upstream-details', 503);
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
  assert.doesNotMatch(text, /private-upstream-details/);
});

test('/week anchors on yesterday and opens an editable comparison, not an album', async () => {
  const ranges: string[][] = [];
  const { bot, message, sent, press } = await setup(stubApi({
    dailySummaries: async (from, to) => { ranges.push([from, to]); return []; },
  }));
  await bot.handleUpdate(message('/week'));
  assert.match(String(sent('sendMessage')[0]?.payload.text), /29 листопада – 5 грудня/);
  assert.deepEqual(ranges[0], ['2026-11-22', '2026-12-05']);
  assert.equal(sent('sendMediaGroup').length, 0);
  await bot.handleUpdate(press('w:2026-11-28'));
  assert.deepEqual(ranges[1], ['2026-11-15', '2026-11-28']);
  assert.match(String(sent('editMessageText')[0]?.payload.text), /22 листопада – 28 листопада/);
});

test('/date jumps to a day; invalid, too old, and future dates never fetch data', async () => {
  const calls: string[] = [];
  const { bot, message, press, sent } = await setup(stubApi({
    dailySummary: async (date) => { calls.push(date); return null; },
  }));
  for (const input of ['/date', '/date 2026-02-30', '/date 1999-12-31', '/date 2026-12-07']) {
    await bot.handleUpdate(message(input));
  }
  await bot.handleUpdate(press('p:2026-12-07'));
  assert.deepEqual(calls, []);
  assert.equal(sent('sendMessage').length, 4);
  assert.equal(sent('answerCallbackQuery')[0]?.payload.show_alert, true);
  await bot.handleUpdate(message('/date 2026-11-30'));
  assert.deepEqual(calls, ['2026-11-30']);
});

test('the owner cannot fetch or reveal health data in a group', async () => {
  let requested = false;
  const { bot, message, press, sent } = await setup(stubApi({
    dailySummary: async () => { requested = true; return null; },
  }));
  await bot.handleUpdate(message('/today', undefined, true));
  await bot.handleUpdate(press('p:2026-12-05', undefined, true));
  assert.equal(requested, false);
  assert.equal(sent('sendMessage').length, 0);
  assert.equal(sent('editMessageText').length, 0);
  assert.equal(sent('answerCallbackQuery')[0]?.payload.show_alert, true);
});

test('refresh uses the fresh API; an ordinary tab does not', async () => {
  const reads: string[] = [];
  const { bot, press, sent } = await setup(stubApi({
    dailySummary: async () => { reads.push('normal'); return null; },
  }), { freshApi: stubApi({
    dailySummary: async () => { reads.push('fresh'); return null; },
  }) });
  await bot.handleUpdate(press('v:day:2026-12-05'));
  await bot.handleUpdate(press('r:day:2026-12-05'));
  assert.deepEqual(reads, ['normal', 'fresh']);
  assert.equal(sent('editMessageText').length, 2);
});

test('a slower tab tap never overwrites the newer selection', async () => {
  let start!: () => void;
  let finish!: (value: null) => void;
  const started = new Promise<void>((resolve) => { start = resolve; });
  const settle = new Promise<null>((resolve) => { finish = resolve; });
  const { bot, press, sent } = await setup(stubApi({
    sleep: async () => { start(); return settle; },
  }));
  const slow = bot.handleUpdate(press('v:sleep:2026-12-05'));
  await started;
  assert.equal(sent('answerCallbackQuery').length, 1, 'the tap is acknowledged before Garmin responds');
  await bot.handleUpdate(press('v:hrv:2026-12-05'));
  finish(null);
  await slow;
  const edits = sent('editMessageText');
  assert.equal(edits.length, 1);
  assert.match(String(edits[0]?.payload.text), /Варіабельність/);
});

test('workout details open in place and link to the matching Garmin ID', async () => {
  const { bot, press, sent } = await setup();
  await bot.handleUpdate(press('a:2026-12-05:2'));
  const [edit] = sent('editMessageText');
  assert.match(String(edit?.payload.text), /Ходьба/);
  assert.match(String(edit?.payload.text), /10:52 хв\/км/);
  assert.match(JSON.stringify(edit?.payload.reply_markup), /garmin.com\/modern\/activity\/2/);
});

test('workout pagination exposes older entries and bounds a forged page', async () => {
  const batch = Array.from({ length: 8 }, (_, i) => ({ ...activities[0]!, activityId: i + 1 }));
  const { bot, press, sent } = await setup(stubApi({ activitiesBetween: async () => batch }));
  await bot.handleUpdate(press('v:act:2026-12-05'));
  assert.match(JSON.stringify(sent('editMessageText')[0]?.payload.reply_markup), /l:2026-12-05:1/);
  await bot.handleUpdate(press('l:2026-12-05:99'));
  assert.match(String(sent('editMessageText')[1]?.payload.text), /8\. Веслування/);
  await bot.handleUpdate(press('a:2026-12-05:999'));
  assert.match(String(sent('editMessageText')[2]?.payload.text), /не доступне/);
});

test('a partial album falls back to a single photo and reports provider failures', async () => {
  const { bot, press, sent } = await setup(stubApi(), {
    reports: {
      day: async () => ({ png: Buffer.from('photo'), caption: 'Only chart' }),
      sleep: async () => { throw new Error('temporary failure'); },
      hrv: async () => null,
      act: async () => null,
    },
  });
  await bot.handleUpdate(press('b:2026-12-05'));
  assert.equal(sent('sendPhoto').length, 1);
  assert.equal(sent('sendMediaGroup').length, 0);
  assert.match(String(sent('sendMessage')[0]?.payload.text), /Не всі графіки/);
});

test('CSV is downloadable only on explicit request from the owner', async () => {
  const { bot, press, sent } = await setup();
  await bot.handleUpdate(press('e:2026-12-05', 12345));
  assert.equal(sent('sendDocument').length, 0);
  await bot.handleUpdate(press('e:2026-12-05'));
  const [document] = sent('sendDocument');
  const file = document?.payload.document;
  assert.ok(file instanceof InputFile);
  assert.equal(file.filename, 'garmin-pulse-2026-12-05.csv');
  assert.equal(document?.payload.protect_content, undefined);
});

test('free text gets a hint instead of silence', async () => {
  const { bot, message, sent } = await setup();
  await bot.handleUpdate(message('привіт'));
  assert.match(String(sent('sendMessage')[0]?.payload.text), /Не розумію/);
});
