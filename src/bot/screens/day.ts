import { metric } from '../../insights/data.ts';
import { formatInt, formatKm, formatPercent, progressBar } from '../../ui/format.ts';
import { stressLabel } from '../../ui/strings.ts';
import { emptyScreen, header, quote } from './shared.ts';
import type { Screen } from './types.ts';

const TITLE = 'Підсумок дня';

export const renderDay: Screen = async (api, date) => {
  const summary = await api.dailySummary(date);
  if (!summary) return emptyScreen('📊', TITLE, date);

  const steps = summary.movement?.steps;
  const stepCount = metric(steps?.value);
  const goal = metric(steps?.goal, 1);
  const activity = [`👟 Кроки — <b>${formatInt(stepCount)}</b>${goal == null ? '' : ` з ${formatInt(goal)}`}`];
  if (stepCount != null && goal != null) {
    const ratio = stepCount / goal;
    activity.push(`${progressBar(ratio)} ${formatPercent(ratio)}${ratio >= 1 ? ' ✅' : ''}`);
  }
  activity.push(
    `📍 ${formatKm(metric(steps?.distanceInMeters))} · 🔥 ${formatInt(metric(summary.calories?.burnedTotal))} ккал`,
  );

  const heart = summary.heartRate;
  const stress = metric(summary.stress?.avgLevel, 0, 100);
  const battery = summary.bodyBattery;
  const latest = metric(battery?.latestValue, 0, 100);
  const min = metric(battery?.minValue, 0, 100);
  const max = metric(battery?.maxValue, 0, 100);
  const body = [
    `❤️ Пульс спокою — <b>${formatInt(metric(heart?.restingValue, 1))}</b> уд/хв` +
      (heart?.minValue != null && heart.maxValue != null
        ? ` · діапазон ${heart.minValue}–${heart.maxValue}`
        : ''),
    `😌 Стрес — <b>${formatInt(stress)}</b>${stress != null ? ` · ${stressLabel(stress)}` : ''}`,
    `🔋 Body Battery — <b>${min == null || max == null ? '—' : `${min}–${max}`}</b>` +
      (latest != null ? ` · останнє ${latest}` : ''),
  ];
  if (latest != null) {
    body.push(`${progressBar(latest / 100)} ${latest}%`);
  }

  return [header('📊', TITLE, date), '', quote(activity), quote(body)].join('\n');
};
