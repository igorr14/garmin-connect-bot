import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createReports } from '../src/reports/index.ts';
import { VIEWS } from '../src/views.ts';
import { stubApi } from './fixtures.ts';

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
      sleeps: async (days) => days.map(() => null),
      hrvRange: async () => [],
      activitiesBetween: async () => [],
    }),
  );
  for (const view of VIEWS) assert.equal(await reports[view]('2026-12-05'), null, view);
});

test('a week with gaps still renders', async () => {
  const reports = createReports(
    stubApi({
      sleeps: async (days) => days.map((d, i) => (i % 2 === 0 ? null : { ...stubSleep(d) })),
      hrvRange: async (from) => [{ calendarDate: from, lastNightAvg: 50 }],
    }),
  );
  assert.ok(await reports.sleep('2026-12-05'));
  assert.ok(await reports.hrv('2026-12-05'));
});

import { sleep as stubSleep } from './fixtures.ts';
