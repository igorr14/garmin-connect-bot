import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderView } from '../src/bot/screens/index.ts';
import { NO_DATA_HINT } from '../src/ui/strings.ts';
import { activities, stubApi } from './fixtures.ts';

const DATE = '2026-12-05';
const render = (view: Parameters<typeof renderView>[0], api = stubApi()) =>
  renderView(view, api, DATE, new Date('2026-12-05T16:05:00Z'));
const plain = (s: string) => s.replace(/ | /g, ' ');

test('day screen shows the date, steps with progress, and vitals', async () => {
  const text = plain(await render('day'));
  assert.match(text, /Субота, 5 грудня 2026/);
  assert.match(text, /Кроки — <b>12 174<\/b> з 10 000/);
  assert.match(text, /▰▰▰▰▰▰▰▰▰▰ 122% ✅/);
  assert.match(text, /Пульс спокою — <b>51<\/b> уд\/хв · діапазон 50–122/);
  assert.match(text, /Стрес — <b>26<\/b> · низький/);
  assert.match(text, /Body Battery — <b>28–80<\/b> · останнє 41/);
  assert.match(text, /Переглянуто 18:05/, 'footer uses Kyiv time');
});

test('day screen reads "no data" when nothing is synced yet', async () => {
  const text = await render('day', stubApi({ dailySummary: async () => null }));
  assert.ok(text.includes(NO_DATA_HINT));
});

test('sleep screen shows score, duration, window and stages', async () => {
  const text = plain(await render('sleep'));
  assert.match(text, /Оцінка — <b>75<\/b> · задовільно/);
  assert.match(text, /Тривалість — <b>5 год 50 хв<\/b>/);
  assert.match(text, /23:19 → 05:12/);
  assert.match(text, /Глибокий\n▰▰▱▱▱▱▱▱▱▱ 22% · <b>1 год 17 хв<\/b>/);
  assert.match(text, /Неспання — <b>3 хв<\/b>/);
});

test('sleep screen reads "no data" for a night without sleep', async () => {
  const text = await render('sleep', stubApi({ sleep: async () => null }));
  assert.ok(text.includes(NO_DATA_HINT));
});

test('hrv screen translates the status and shows the personal range', async () => {
  const text = await render('hrv');
  assert.match(text, /Минула ніч — <b>46<\/b> мс/);
  assert.match(text, /Статус — <b>Збалансований<\/b>/);
  assert.match(text, /Ваш діапазон Garmin — 44–56 мс/);
});

test('hrv screen reads "no data" on a 204 day', async () => {
  const text = await render('hrv', stubApi({ hrv: async () => null }));
  assert.ok(text.includes(NO_DATA_HINT));
});

test('activities screen names workouts by type, in Ukrainian', async () => {
  const text = plain(await render('act'));
  assert.match(text, /🚣 <b>1\. Веслування в залі<\/b>/);
  assert.match(text, /🚶 <b>2\. Ходьба<\/b>/);
  assert.match(text, /17 хв/);
  assert.match(text, /2 год/);
  assert.match(text, /11,07 км/);
  assert.ok(!text.includes('Remo indoor'), "Garmin's own (Spanish) name is not shown");
});

test('activities screen escapes the name of an unknown activity type', async () => {
  const [first] = activities;
  assert.ok(first);
  const odd = { ...first, activityType: { typeKey: 'underwater_hockey' }, activityName: 'A <b> & C' };
  const text = await render('act', stubApi({ activitiesBetween: async () => [odd] }));
  assert.match(text, /A &lt;b&gt; &amp; C/);
});
