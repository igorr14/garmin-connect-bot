import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeCallback, encodeCallback } from '../src/bot/callbackData.ts';
import type { CallbackAction } from '../src/bot/callbackData.ts';
import { dashboardKeyboard } from '../src/bot/keyboards.ts';
import { VIEWS } from '../src/views.ts';

test('callback data round-trips and fits Telegram\'s 64-byte limit', () => {
  for (const view of VIEWS) {
    for (const type of ['view', 'chart'] as const) {
      const action = { type, view, date: '2026-12-05' };
      const data = encodeCallback(action);
      assert.ok(Buffer.byteLength(data) <= 64);
      assert.deepEqual(decodeCallback(data), action);
    }
  }
});

test('decodeCallback rejects data the bot did not produce', () => {
  for (const bad of ['', 'x', 'v:day', 'v:nope:2026-12-05', 'v:day:2026-13-40', 'z:day:2026-12-05',
    'v:day:2026-12-05:extra', 'p:1999-12-31', 'l:2026-12-05:-1', 'a:2026-12-05:0',
    'a:2026-12-05:9007199254740992', 'a:2026-12-05:2e2', 'a:2026-12-05:001']) {
    assert.equal(decodeCallback(bad), null, bad);
  }
});

test('all new stateless buttons fit Telegram limits and round-trip', () => {
  const date = '2026-12-05';
  const actions: CallbackAction[] = [{ type: 'pulse', date }, { type: 'week', date },
    { type: 'album', date }, { type: 'export', date }, { type: 'refresh', date, view: 'week' },
    { type: 'workouts', date, page: 23 }, { type: 'workout', date, id: Number.MAX_SAFE_INTEGER }];
  for (const action of actions) {
    const encoded = encodeCallback(action);
    assert.ok(Buffer.byteLength(encoded) < 64);
    assert.deepEqual(decodeCallback(encoded), action);
  }
});

const rows = (view: Parameters<typeof dashboardKeyboard>[0], date: string, today = '2026-12-05') =>
  dashboardKeyboard(view, date, today).inline_keyboard.map((row) =>
    row.map((b) => ('text' in b ? b.text : '')),
  );

test('dashboard keyboard marks the active tab and offers back/today on today', () => {
  const [tabs, nav, actions] = rows('sleep', '2026-12-05');
  assert.deepEqual(tabs, ['День', '• Сон •', 'HRV', 'Спорт']);
  assert.deepEqual(nav, ['◀ 4 грудня', '📅 Сьогодні']);
  assert.deepEqual(actions, ['⚡ Пульс', '📈 Графік', '🔄 Оновити']);
});

test('dashboard keyboard adds a forward button on past days', () => {
  const [, nav] = rows('day', '2026-12-03');
  assert.deepEqual(nav, ['◀ 2 грудня', '📅 Сьогодні', '4 грудня ▶']);
});

test('the workouts view moves by a week and can jump to today', () => {
  const [, nav, actions] = rows('act', '2026-12-05');
  assert.deepEqual(nav, ['◀ 28 листопада', '📅 Сьогодні']);
  assert.deepEqual(actions, ['⚡ Пульс', '📈 Графік', '🔄 Оновити']);
});

test('navigation buttons carry the target view and date', () => {
  const keyboard = dashboardKeyboard('hrv', '2026-12-03', '2026-12-05');
  const data = keyboard.inline_keyboard.flat().map((b) => ('callback_data' in b ? b.callback_data : ''));
  assert.ok(data.includes('v:hrv:2026-12-02'));
  assert.ok(data.includes('v:hrv:2026-12-05'));
  assert.ok(data.includes('v:hrv:2026-12-04'));
  assert.ok(data.includes('c:hrv:2026-12-03'));
  assert.ok(data.includes('r:hrv:2026-12-03'));
  assert.ok(data.includes('v:sleep:2026-12-03'), 'tabs keep the date being viewed');
});
