import type { GarminApi } from '../../garmin/api.ts';
import { formatClock } from '../../ui/dates.ts';
import type { View } from '../../views.ts';
import { renderActivities } from './activities.ts';
import { renderDay } from './day.ts';
import { renderHrv } from './hrv.ts';
import { renderSleep } from './sleep.ts';
import type { Screen } from './types.ts';

const SCREENS: Record<View, Screen> = {
  day: renderDay,
  sleep: renderSleep,
  hrv: renderHrv,
  act: renderActivities,
};

/** The message text for a view, with a footer showing when the view was opened. */
export async function renderView(
  view: View,
  api: GarminApi,
  date: string,
  now = new Date(),
): Promise<string> {
  const text = await SCREENS[view](api, date);
  return `${text}\n\n<i>Переглянуто ${formatClock(now)} · Київ</i>`;
}
