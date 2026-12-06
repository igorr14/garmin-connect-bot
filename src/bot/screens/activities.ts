import type { Activity } from '../../garmin/types.ts';
import { loadWorkouts, metric, workoutDate } from '../../insights/data.ts';
import { describeActivity } from '../../ui/activityTypes.ts';
import { addDays, formatShortDate } from '../../ui/dates.ts';
import { formatDecimal, formatDuration, formatInt, formatKm } from '../../ui/format.ts';
import { escapeHtml } from '../../ui/html.ts';
import { header, quote } from './shared.ts';
import type { Screen } from './types.ts';

export const WORKOUTS_PER_PAGE = 5;

function localTime(activity: Activity): string | undefined {
  return /[ T](\d{2}:\d{2})/.exec(activity.startTimeLocal)?.[1];
}

function durationLabel(activity: Activity): string {
  return formatDuration(metric(activity.duration));
}

export function activitiesText(activities: Activity[], page: number, date: string): string {
  const title = `🏃 <b>Журнал тренувань</b>\n<i>${formatShortDate(addDays(date, -6))} – ${formatShortDate(date)}</i>`;
  if (activities.length === 0) return `${title}\n\nЗа ці 7 днів тренувань не знайдено.`;

  const entries = activities.slice(page * WORKOUTS_PER_PAGE, (page + 1) * WORKOUTS_PER_PAGE).map((activity, i) => {
    const { emoji, name } = describeActivity(activity.activityType?.typeKey, activity.activityName);
    const distance = metric(activity.distance, 1);
    const facts = [formatShortDate(workoutDate(activity)), localTime(activity), durationLabel(activity),
      distance == null ? null : formatKm(distance, 2)].filter(Boolean);
    return `${emoji} <b>${page * WORKOUTS_PER_PAGE + i + 1}. ${name}</b>\n<i>${facts.join(' · ')}</i>`;
  });

  return [title, '', entries.join('\n\n'), '', `<i>Усього: ${activities.length} · натисніть номер для деталей.</i>`].join('\n');
}

export const renderActivities: Screen = async (api, date) => activitiesText(await loadWorkouts(api, date), 0, date);

function pace(seconds: number, unit: string): string {
  const value = Math.round(seconds);
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')} хв/${unit}`;
}

const WALKING = new Set(['walking', 'casual_walking', 'speed_walking', 'hiking']);
const RIDING = new Set(['cycling', 'road_biking', 'mountain_biking', 'indoor_cycling']);
const SWIMMING = new Set(['lap_swimming', 'open_water_swimming']);

export function workoutSpeed(activity: Activity): string | null {
  const secs = metric(activity.duration, 1);
  const meters = metric(activity.distance, 1);
  const type = activity.activityType?.typeKey;
  if (secs == null || meters == null || !type) return null;
  if (RIDING.has(type)) return `Сер. швидкість · <b>${formatDecimal(meters / secs * 3.6)} км/год</b>`;
  const unit = type.includes('running') || WALKING.has(type) ? [1000, 'км'] as const
    : SWIMMING.has(type) ? [100, '100 м'] as const
    : type === 'rowing' || type === 'indoor_rowing' ? [500, '500 м'] as const : null;
  return unit ? `Сер. темп · <b>${pace(secs / meters * unit[0], unit[1])}</b>` : null;
}

export function workoutText(activity: Activity): string {
  const rawName = typeof activity.activityName === 'string' ? activity.activityName.trim().slice(0, 80) : '';
  const { emoji, name } = describeActivity(activity.activityType?.typeKey, rawName);
  const distance = metric(activity.distance, 1);
  const hr = metric(activity.averageHR, 1);
  const calories = metric(activity.calories);
  return [
    header(emoji, name, workoutDate(activity)),
    ...(rawName && escapeHtml(rawName) !== name ? [`<i>${escapeHtml(rawName)}</i>`] : []),
    '', quote([
      `⏱ Тривалість · <b>${durationLabel(activity)}</b>`,
      localTime(activity) ? `🕓 Початок · <b>${localTime(activity)}</b>` : null,
      distance == null ? null : `📍 Дистанція · <b>${formatKm(distance, 2)}</b>`,
      workoutSpeed(activity),
      hr == null ? null : `❤️ Сер. пульс · <b>${formatInt(hr)} уд/хв</b>`,
      calories == null ? null : `🔥 Енергія · <b>${formatInt(calories)} ккал</b>`,
    ].filter((line) => line != null)),
  ].join('\n');
}
