import type { WeekData } from '../../insights/data.ts';
import { formatShortDate } from '../../ui/dates.ts';
import { formatDuration, formatInt } from '../../ui/format.ts';
import { quote } from './shared.ts';

function observed(values: (number | null)[]): number[] {
  return values.filter((value) => value != null);
}

function average(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

function avgLine(label: string, current: (number | null)[], previous: (number | null)[],
  format: (value: number | null) => string, delta: (value: number) => string): string {
  const now = observed(current);
  const last = observed(previous);
  const mean = average(now);
  const prior = average(last);
  const change = mean != null && prior != null && now.length >= 4 && last.length >= 4
    ? ` · ${delta(mean - prior)}` : '';
  return `${label} · <b>${format(mean)}</b>${change} <i>(${now.length}/7)</i>`;
}

function signed(value: number, format: (n: number) => string, roundIn = 1): string {
  const rounded = Math.sign(value) * Math.round(Math.abs(value) / roundIn) * roundIn;
  return rounded === 0 ? 'без зміни' : `${rounded > 0 ? '+' : '−'}${format(Math.abs(rounded))}`;
}

const units = (unit: string) => (n: number | null) => n == null ? '—' : `${formatInt(n)} ${unit}`;

export function renderWeek({ current, previous, failed }: WeekData): string {
  const span = (days: typeof current) => `${formatShortDate(days[0]!.date)} – ${formatShortDate(days.at(-1)!.date)}`;
  const goalDays = current.filter((day) => day.steps != null && day.stepGoal != null);
  const hit = goalDays.filter((day) => day.steps! >= day.stepGoal!).length;
  const workouts = observed(current.map((day) => day.workouts));
  const priorWorkouts = observed(previous.map((day) => day.workouts));
  const duration = observed(current.map((day) => day.workoutSeconds));
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const workoutCount = workouts.length === 7 ? sum(workouts) : null;
  const change = workoutCount != null && priorWorkouts.length === 7 ? ` · ${signed(workoutCount - sum(priorWorkouts), formatInt)}` : '';
  const unavailable = [failed.steps && 'кроки', failed.sleep && 'сон', failed.hrv && 'HRV', failed.workouts && 'тренування'].filter(Boolean);

  return [
    '📈 <b>Тиждень у цифрах</b>', `<i>${span(current)}</i>`, '',
    quote([
      '<b>РУХ</b>',
      avgLine('👟 Кроки / день', current.map((d) => d.steps), previous.map((d) => d.steps), formatInt, (n) => signed(n, formatInt)),
      `🎯 Ціль кроків · <b>${goalDays.length ? `${hit} із ${goalDays.length} дн. з ціллю` : '—'}</b>`,
      `🏋️ Тренувань · <b>${formatInt(workoutCount)}</b>${change}${duration.length === 7
        ? ` · ${formatDuration(sum(duration))}` : workoutCount == null ? '' : ' · не всі мають тривалість'}`,
    ]), '',
    quote([
      '<b>НІЧ</b>',
      avgLine('🌙 Сон / ніч', current.map((d) => d.sleepSeconds), previous.map((d) => d.sleepSeconds), formatDuration, (n) => signed(n, formatDuration, 60)),
      avgLine('⭐ Оцінка сну', current.map((d) => d.sleepScore), previous.map((d) => d.sleepScore), formatInt, (n) => signed(n, formatInt)),
      avgLine('💓 HRV / ніч', current.map((d) => d.hrv), previous.map((d) => d.hrv), units('мс'), (n) => signed(n, units('мс'))),
    ]), '',
    `<i>Зміна проти ${span(previous)}. Середні — лише за записами; Δ показано від 4 записів у кожному тижні.</i>`,
    ...(unavailable.length ? [`⚠️ Частина даних недоступна: ${unavailable.join(', ')}.`] : []),
  ].join('\n');
}
