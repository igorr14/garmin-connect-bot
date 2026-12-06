import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { ScreenAction } from '../src/bot/callbackData.ts';
import { buildDashboard } from '../src/bot/screens/router.ts';
import { loadWeek, weekCsv } from '../src/insights/data.ts';
import { createReports } from '../src/reports/index.ts';
import { addDays, dateRange, todayKyiv } from '../src/ui/dates.ts';
import { escapeHtml } from '../src/ui/html.ts';
import { VIEWS } from '../src/views.ts';
import { hrv, sleep, summary, stubApi } from '../test/fixtures.ts';

// Only synthetic data; no environment variables, network requests or external fonts.
const now = new Date('2026-12-06T07:14:00Z');
const today = todayKyiv(now);
const end = addDays(today, -1);
const api = stubApi({
  dailySummaries: async (from, to) => {
    const values = [6312, 7191, 5711, 8290, 14123, 7200, 8182, 9152, 11947, 8645, 0, 6899, 13554, 10127];
    return dateRange(end, values.length).flatMap((date, i) => date < from || date > to || i === 10 ? [] : [{
      ...summary(date), movement: { steps: { goal: 10_000, value: values[i], distanceInMeters: (values[i] ?? 0) * 0.8 } },
    }]);
  },
  sleep: async (date) => {
    if (date === '2026-11-27' || date === '2026-12-02') return null;
    const total = 22440 + (Number(date.slice(-2)) % 8) * 960 + (date > '2026-11-28' ? 1500 : 0);
    return { ...sleep(date), sleepTimeSeconds: total, deepSleepSeconds: Math.round(total * 0.22),
      lightSleepSeconds: Math.round(total * 0.53), remSleepSeconds: date === '2026-12-03' ? null : Math.round(total * 0.25),
      sleepScores: { overall: { value: 68 + Number(date.slice(-2)) % 7 * 3 } } };
  },
  hrvRange: async (from, to) => dateRange(to, 14).filter((d) => d >= from && d !== '2026-12-02').map((date) => ({
    ...hrv(date), lastNightAvg: 45 + (Number(date.slice(-2)) * 7) % 17,
  })),
  activitiesBetween: async (from, to) => [
    { activityId: 101, startTimeLocal: '2026-12-06 07:30:00', activityName: 'Ранковий трейл', activityType: { typeKey: 'trail_running' }, distance: 7200, duration: 2720, averageHR: 140, calories: 480 },
    { activityId: 102, startTimeLocal: '2026-12-04 17:30:00', activityName: 'Після роботи', activityType: { typeKey: 'strength_training' }, duration: 1900, averageHR: 108, calories: 180 },
    { activityId: 103, startTimeLocal: '2026-12-03 08:00:00', activityName: 'Ранкова ходьба', activityType: { typeKey: 'walking' }, distance: 2300, duration: 1500, calories: 170 },
    { activityId: 104, startTimeLocal: '2026-11-30 07:30:00', activityName: 'Дорога в місто', activityType: { typeKey: 'cycling' }, distance: 9600, duration: 1800, averageHR: 130, calories: 230 },
    { activityId: 105, startTimeLocal: '2026-11-27 12:30:00', activityName: 'Легкий біг', activityType: { typeKey: 'running' }, distance: 5100, duration: 1800 },
  ].filter((a) => a.startTimeLocal.slice(0, 10) >= from && a.startTimeLocal.slice(0, 10) <= to),
});
const output = resolve(process.argv[2] ?? 'preview');
await mkdir(output, { recursive: true });
const screens: { label: string; action: ScreenAction }[] = [
  { label: 'Start / Pulse', action: { type: 'pulse', date: today } },
  { label: 'Weekly comparison', action: { type: 'week', date: end } },
  { label: 'Workout journal', action: { type: 'view', view: 'act', date: today } },
  { label: 'Workout detail', action: { type: 'workout', id: 101, date: today } },
];
const sections = await Promise.all(screens.map(async ({ label, action }) => {
  const { text, keyboard } = await buildDashboard(action, api, now);
  const buttons = keyboard.inline_keyboard.map((row) =>
    `<div class="buttons">${row.map((button) => `<span>${escapeHtml(button.text)}</span>`).join('')}</div>`,
  ).join('');
  return `<section><h2>${label}</h2><div class="message">${text}</div>${buttons}</section>`;
}));
const reports = createReports(api);
const charts = await Promise.all(VIEWS.map(async (view) => {
  const chart = await reports[view](end);
  if (!chart) return '';
  await writeFile(join(output, `${view}.png`), chart.png);
  return `<section><img src="${view}.png" alt="${view} chart"><div class="message">${chart.caption}</div></section>`;
}));
await writeFile(join(output, 'week.csv'), weekCsv((await loadWeek(api, end)).current));
await writeFile(join(output, 'index.html'), `<!doctype html><html lang="uk"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Garmin Pulse · Preview</title>
<style>
:root{color-scheme:dark;font:16px/1.45 system-ui;background:#080f20;color:#f3f7ff}
body{max-width:1024px;margin:auto;padding:22px} h1{margin-bottom:0} h2{font-size:1rem;color:#9faec7}
p,i{color:#b2bfd6} .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:16px}
section{align-self:start;background:#111b31;border:1px solid #263653;border-radius:16px;padding:14px;min-width:0}
.message{white-space:pre-line;overflow-wrap:anywhere;padding:10px 12px 12px;background:#172540;border-radius:12px;margin-bottom:4px}
blockquote{border-inline-start:3px solid #70e2c1;background:#1d2e4d;margin:0;padding:7px 10px;border-radius:4px}
.buttons{display:flex;gap:4px;margin-top:4px}.buttons span{flex:1;text-align:center;font-size:.8rem;background:#1b2d4f;border-radius:6px;padding:6px 1px}
img{display:block;width:100%;margin-bottom:10px} a{color:#70e2c1}
</style><body><h1>⚡ Garmin Pulse</h1><p>Offline preview · synthetic data · buttons are illustrative.</p>
<div class="grid">${sections.join('')}</div><h2>Weekly charts · <a href="week.csv">CSV sample</a></h2>
<div class="grid">${charts.join('')}</div></body></html>`);
console.log(`Preview: ${join(output, 'index.html')}`);
