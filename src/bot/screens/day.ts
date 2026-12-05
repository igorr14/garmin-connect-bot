import { formatInt, formatKm, formatPercent, progressBar } from '../../ui/format.ts';
import { stressLabel } from '../../ui/strings.ts';
import { emptyScreen, header, quote } from './shared.ts';
import type { Screen } from './types.ts';

const TITLE = 'Підсумок дня';

export const renderDay: Screen = async (api, date) => {
  const summary = await api.dailySummary(date);
  if (!summary) return emptyScreen('📊', TITLE, date);

  const steps = summary.movement?.steps;
  const activity = [`👟 Кроки — <b>${formatInt(steps?.value)}</b> з ${formatInt(steps?.goal)}`];
  if (steps?.value != null && steps.goal) {
    const ratio = steps.value / steps.goal;
    activity.push(`${progressBar(ratio)} ${formatPercent(ratio)}${ratio >= 1 ? ' ✅' : ''}`);
  }
  activity.push(
    `📍 ${formatKm(steps?.distanceInMeters)} · 🔥 ${formatInt(summary.calories?.burnedTotal)} ккал`,
  );

  const heart = summary.heartRate;
  const stress = summary.stress?.avgLevel;
  const battery = summary.bodyBattery;
  const body = [
    `❤️ Пульс спокою — <b>${formatInt(heart?.restingValue)}</b> уд/хв` +
      (heart?.minValue != null && heart.maxValue != null
        ? ` · діапазон ${heart.minValue}–${heart.maxValue}`
        : ''),
    `😌 Стрес — <b>${formatInt(stress)}</b>${stress != null ? ` · ${stressLabel(stress)}` : ''}`,
    `🔋 Body Battery — <b>${formatInt(battery?.minValue)}–${formatInt(battery?.maxValue)}</b>` +
      (battery?.latestValue != null ? ` · зараз ${battery.latestValue}` : ''),
  ];
  if (battery?.latestValue != null) {
    body.push(`${progressBar(battery.latestValue / 100)} ${battery.latestValue}%`);
  }

  return [header('📊', TITLE, date), '', quote(activity), quote(body)].join('\n');
};
