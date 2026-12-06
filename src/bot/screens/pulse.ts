import type { GarminApi } from '../../garmin/api.ts';
import { available, metric, workoutsIn } from '../../insights/data.ts';
import { formatDuration, formatInt, formatPercent, progressBar } from '../../ui/format.ts';
import { HRV_STATUSES, NO_DATA_HINT } from '../../ui/strings.ts';
import { header, quote } from './shared.ts';

export async function renderPulse(api: GarminApi, date: string): Promise<string> {
  const [day, sleep, hrv, workouts] = await Promise.all([
    available(() => api.dailySummary(date)),
    available(() => api.sleep(date)),
    available(() => api.hrv(date)),
    available(() => api.activitiesBetween(date, date)),
  ]);
  const summary = day.ok ? day.value : null;
  const steps = metric(summary?.movement?.steps?.value);
  const goal = metric(summary?.movement?.steps?.goal, 1);
  const battery = metric(summary?.bodyBattery?.latestValue, 0, 100);
  const resting = metric(summary?.heartRate?.restingValue, 1);
  const sleepSeconds = sleep.ok ? metric(sleep.value?.sleepTimeSeconds, 1) : null;
  const score = sleep.ok ? metric(sleep.value?.sleepScores?.overall?.value, 0, 100) : null;
  const nightly = hrv.ok ? metric(hrv.value?.lastNightAvg, 1) : null;
  const status = hrv.ok && hrv.value?.status ? HRV_STATUSES[hrv.value.status]?.label : null;
  const count = workouts.ok ? workoutsIn(workouts.value, date, date).length : null;

  const movement = [
    !day.ok ? '👟 Кроки · <i>недоступні</i>' : `👟 Кроки · <b>${formatInt(steps)}</b>${goal == null ? '' : ` / ${formatInt(goal)}`}`,
    steps != null && goal != null ? `${progressBar(steps / goal)} ${formatPercent(steps / goal)}${steps >= goal ? ' ✓' : ''}` : '',
    !workouts.ok ? '🏋️ Тренування · <i>недоступні</i>' : `🏋️ Тренувань за день · <b>${count}</b>`,
  ].filter(Boolean);
  const recovery = [
    !sleep.ok ? '🌙 Сон · <i>недоступний</i>' : `🌙 Сон · <b>${formatDuration(sleepSeconds)}</b>${score == null ? '' : ` · ${score}/100`}`,
    !hrv.ok ? '💓 HRV · <i>недоступний</i>' : `💓 HRV · <b>${nightly == null ? '—' : `${formatInt(nightly)} мс`}</b>${status ? ` · ${status.toLowerCase()}` : ''}`,
  ];
  const vitals = [
    battery == null ? '' : `🔋 Body Battery · <b>${formatInt(battery)}/100</b>`,
    resting == null ? '' : `❤️ Пульс спокою · <b>${formatInt(resting)} уд/хв</b>`,
  ].filter(Boolean);
  const noMeasurements = [steps, sleepSeconds, score, nightly, battery, resting].every((x) => x == null) && !count;
  const synced = day.ok && sleep.ok && hrv.ok && workouts.ok;
  return [
    header('⚡', 'Garmin Pulse', date), '',
    quote(['<b>РУХ</b>', ...movement]), '',
    quote(['<b>НІЧ</b>', ...recovery]),
    ...(vitals.length ? ['', quote(vitals)] : []),
    ...(synced && noMeasurements ? ['', NO_DATA_HINT] : []),
  ].join('\n');
}
