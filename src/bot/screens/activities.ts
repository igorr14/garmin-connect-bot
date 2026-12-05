import { describeActivity } from '../../ui/activityTypes.ts';
import { addDays, formatShortDate, todayKyiv } from '../../ui/dates.ts';
import { formatDuration, formatInt, formatKm } from '../../ui/format.ts';
import { NO_DATA_HINT } from '../../ui/strings.ts';
import type { Screen } from './types.ts';

const TITLE = 'Останні тренування';
const LIMIT = 5;

/** "Сьогодні", "Вчора" or "3 грудня" */
function relativeDay(date: string, today: string): string {
  if (date === today) return 'Сьогодні';
  if (date === addDays(today, -1)) return 'Вчора';
  return formatShortDate(date);
}

/** A rolling list of the latest workouts, so it ignores the date the tabs carry along. */
export const renderActivities: Screen = async (api) => {
  const activities = await api.recentActivities(LIMIT);
  const title = `🏃 <b>${TITLE}</b>`;
  if (activities.length === 0) return `${title}\n\n${NO_DATA_HINT}`;

  const today = todayKyiv();
  const entries = activities.map((activity) => {
    const { emoji, name } = describeActivity(activity.activityType?.typeKey, activity.activityName);
    const [day = '', time = ''] = activity.startTimeLocal.split(' ');
    const facts = [
      `${relativeDay(day, today)}, ${time.slice(0, 5)}`,
      formatDuration(activity.duration),
      activity.distance ? formatKm(activity.distance, 2) : null,
      activity.calories ? `${formatInt(activity.calories)} ккал` : null,
      activity.averageHR ? `❤️ ${Math.round(activity.averageHR)}` : null,
    ].filter(Boolean);
    return `${emoji} <b>${name}</b>\n<i>${facts.join(' · ')}</i>`;
  });

  return [title, '', entries.join('\n\n')].join('\n');
};
