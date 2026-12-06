import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createReports } from '../src/reports/index.ts';
import { VIEWS } from '../src/views.ts';
import { activities, sleep, stubApi } from './fixtures.ts';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test('every report renders a PNG with a caption that lists each day', async () => {
  const reports = createReports(stubApi());
  for (const view of VIEWS) {
    const image = await reports[view]('2026-12-05');
    assert.ok(image, view);
    assert.deepEqual(image.png.subarray(0, 8), PNG_SIGNATURE, `${view} is a PNG`);
    assert.match(image.caption, /<blockquote expandable>/);
    assert.match(image.caption, /Субота, 5 грудня 2026/);
    assert.match(image.caption, /Неділя, 29 листопада 2026/);
    assert.ok(image.caption.length <= 1024, `${view} caption fits Telegram's limit`);
  }
});

test('reports return null when Garmin has nothing for the whole week', async () => {
  const reports = createReports(
    stubApi({
      dailySummaries: async () => [],
      sleep: async () => null,
      hrvRange: async () => [],
      activitiesBetween: async () => [],
    }),
  );
  for (const view of VIEWS) assert.equal(await reports[view]('2026-12-05'), null, view);
});

test('a week with gaps still renders', async () => {
  const reports = createReports(
    stubApi({
      sleep: async (d) => Number(d.slice(-2)) % 2 === 0 ? null : sleep(d),
      hrvRange: async (from) => [{ calendarDate: from, lastNightAvg: 50 }],
    }),
  );
  assert.ok(await reports.sleep('2026-12-05'));
  assert.ok(await reports.hrv('2026-12-05'));
});

test('a sleep chart keeps successful nights and flags a failed night', async () => {
  const reports = createReports(stubApi({
    sleep: async (date) => {
      if (date === '2026-12-05') throw new Error('timeout');
      return sleep(date);
    },
  }));
  const image = await reports.sleep('2026-12-05');
  assert.match(image?.caption ?? '', /Частина ночей недоступна/);
  assert.match(image?.caption ?? '', /Субота, 5 грудня 2026 — —/);
});

test('steps charts never apply a current goal to previous days', async () => {
  const chart = await createReports(stubApi({
    dailySummaries: async (from, to) => [
      { calendarDate: from, movement: { steps: { value: 9000, goal: 8000 } } },
      { calendarDate: to, movement: { steps: { value: 9000, goal: 10000 } } },
    ],
  })).day('2026-12-05');
  assert.match(chart?.caption ?? '', /ціль виконано 1 із 2 дн/);
});

test('workout charts distinguish an absent duration from a day without workouts', async () => {
  const chart = await createReports(stubApi({
    activitiesBetween: async () => [{ ...activities[0]!, duration: undefined }],
  })).act('2026-12-05');
  assert.match(chart?.caption ?? '', /є записи без тривалості/);
  assert.match(chart?.caption ?? '', /Четвер, 3 грудня 2026 — —/);
  assert.match(chart?.caption ?? '', /, 4 грудня 2026 — 0 хв/);
});
