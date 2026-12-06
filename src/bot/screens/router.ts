import type { InlineKeyboard } from 'grammy';
import type { GarminApi } from '../../garmin/api.ts';
import { loadWeek, loadWorkouts } from '../../insights/data.ts';
import { addDays, formatClock, todayKyiv } from '../../ui/dates.ts';
import type { ScreenAction } from '../callbackData.ts';
import { dashboardKeyboard, pulseKeyboard, weekKeyboard, workoutKeyboard, workoutsKeyboard } from '../keyboards.ts';
import { activitiesText, workoutText, WORKOUTS_PER_PAGE } from './activities.ts';
import { renderView } from './index.ts';
import { renderPulse } from './pulse.ts';
import { renderWeek } from './week.ts';

export interface Dashboard {
  text: string;
  keyboard: InlineKeyboard;
}

export async function buildDashboard(action: ScreenAction, api: GarminApi, now: Date): Promise<Dashboard> {
  const today = todayKyiv(now);
  const recentWeek = addDays(today, -1);
  const { date } = action;
  const viewed = (text: string) => `${text}\n\n<i>Переглянуто ${formatClock(now)} · Київ</i>`;

  if (action.type === 'pulse') {
    return { text: viewed(await renderPulse(api, date)), keyboard: pulseKeyboard(date, today, recentWeek) };
  }
  if (action.type === 'week') {
    return { text: viewed(renderWeek(await loadWeek(api, date))), keyboard: weekKeyboard(date, recentWeek, today) };
  }
  if (action.type === 'view' && action.view !== 'act') {
    return { text: await renderView(action.view, api, date, now), keyboard: dashboardKeyboard(action.view, date, today) };
  }

  const activities = await loadWorkouts(api, date);
  if (action.type === 'workout') {
    const index = activities.findIndex((activity) => activity.activityId === action.id);
    const workout = activities[index];
    return workout
      ? { text: workoutText(workout), keyboard: workoutKeyboard(date, Math.floor(index / WORKOUTS_PER_PAGE), workout.activityId) }
      : { text: 'Тренування більше не доступне за цей період.', keyboard: workoutKeyboard(date, 0) };
  }

  const pageCount = Math.ceil(activities.length / WORKOUTS_PER_PAGE);
  const page = action.type === 'workouts' ? Math.min(action.page, Math.max(0, pageCount - 1)) : 0;
  return { text: viewed(activitiesText(activities, page, date)), keyboard: workoutsKeyboard(date, today, activities, page) };
}
