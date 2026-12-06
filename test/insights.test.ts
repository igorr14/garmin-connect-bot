import assert from 'node:assert/strict';
import { test } from 'node:test';
import { workoutSpeed } from '../src/bot/screens/activities.ts';
import { renderPulse } from '../src/bot/screens/pulse.ts';
import { renderWeek } from '../src/bot/screens/week.ts';
import { loadWeek, weekCsv } from '../src/insights/data.ts';
import { dateRange } from '../src/ui/dates.ts';
import { activities, hrv, sleep, stubApi, summary } from './fixtures.ts';

const END = '2026-12-05';
const DAYS = dateRange(END, 14);

test('weekly averages compare the recorded samples and use each day’s own step goal', async () => {
  const api = stubApi({
    dailySummaries: async () => DAYS.map((day, i) => ({
      calendarDate: day, movement: { steps: { value: i < 7 ? 6000 : 8000, goal: i % 2 ? 7500 : 9000 } },
    })),
    hrvRange: async () => DAYS.map((day, i) => ({ ...hrv(day), lastNightAvg: i < 7 ? 53 : 49 })),
    sleep: async (day) => ({ ...sleep(day), sleepTimeSeconds: day > DAYS[6]! ? 27_000 : 25_200 }),
    activitiesBetween: async () => [...activities, activities[0]!, { ...activities[0]!, activityId: 103, startTimeLocal: '2026-12-06 12:00:00' }],
  });
  const data = await loadWeek(api, END);
  assert.equal(data.current.length, 7);
  assert.equal(data.previous.length, 7);
  assert.equal(data.current[0]?.date, '2026-11-29');
  assert.equal(data.previous[6]?.date, '2026-11-28');
  const text = renderWeek(data).replace(/[\u00a0\u202f]/g, ' ');
  assert.match(text, /8 000<\/b> · \+2 000/);
  assert.match(text, /4 із 7 дн\. з ціллю/);
  assert.match(text, /7 год 30 хв<\/b> · \+30 хв/);
  assert.match(text, /49 мс<\/b> · −4 мс/);
  assert.match(text, /Тренувань · <b>2<\/b> · \+2/);
});

test('weekly gaps stay blank, successful empty workouts stay zero, and sparse averages omit changes', async () => {
  const api = stubApi({
    dailySummaries: async () => [summary(END)],
    sleep: async () => null,
    hrvRange: async () => { throw new Error('unavailable'); },
    activitiesBetween: async () => [],
  });
  const data = await loadWeek(api, END);
  const text = renderWeek(data).replace(/[\u00a0\u202f]/g, ' ');
  assert.equal(data.current[0]?.steps, null);
  assert.equal(data.current[0]?.workouts, 0);
  assert.match(text, /12 174<\/b> <i>\(1\/7\)<\/i>/);
  assert.match(text, /Частина даних недоступна: HRV/);
  const rows = weekCsv(data.current).trimEnd().split('\r\n');
  assert.equal(rows.length, 8);
  assert.equal(rows[1], '2026-11-29,,,,,,0,0');
  assert.equal(rows[7], '2026-12-05,12174,10000,,,,0,0');
});

test('one failed night does not erase other nights in the comparison', async () => {
  const data = await loadWeek(stubApi({
    sleep: async (date) => {
      if (date === END) throw new Error('one timeout');
      return sleep(date);
    },
  }), END);
  assert.equal(data.current.at(-1)?.sleepSeconds, null);
  assert.equal(data.current.at(-2)?.sleepSeconds, 21000);
  assert.equal(data.failed.sleep, true);
  assert.match(renderWeek(data), /Частина даних недоступна: сон/);
});

test('Pulse retains working panels when Garmin temporarily fails one feed', async () => {
  const text = await renderPulse(stubApi({ sleep: async () => { throw new Error('secret'); } }), END);
  assert.match(text, /Сон · <i>недоступний/);
  assert.match(text, /HRV · <b>46 мс/);
  assert.match(text, /Body Battery · <b>41\/100/);
  assert.doesNotMatch(text, /secret/);
});

test('pace uses sport-specific units and hides metrics without distance or duration', () => {
  const speed = (typeKey: string, distance = 1000, duration = 300) =>
    workoutSpeed({ ...activities[0]!, distance, duration, activityType: { typeKey } });
  assert.match(String(speed('running')), /5:00 хв\/км/);
  assert.match(String(speed('road_biking')), /12,0 км\/год/);
  assert.match(String(speed('lap_swimming')), /0:30 хв\/100 м/);
  assert.match(String(speed('indoor_rowing')), /2:30 хв\/500 м/);
  assert.equal(speed('strength_training'), null);
  assert.equal(speed('running', 0), null);
});
