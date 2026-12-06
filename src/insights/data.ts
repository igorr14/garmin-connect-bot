import type { GarminApi } from '../garmin/api.ts';
import type { Activity } from '../garmin/types.ts';
import { mapConcurrent } from '../garmin/concurrency.ts';
import { addDays, dateRange, isValidDate } from '../ui/dates.ts';

export type Result<T> = { ok: true; value: T } | { ok: false };

/** A missing measurement and a failed fetch have different meanings. */
export async function available<T>(load: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await load() };
  } catch {
    return { ok: false };
  }
}

export const loadNights = (api: GarminApi, dates: string[]) =>
  mapConcurrent(dates, 4, (date) => available(() => api.sleep(date)));

export function metric(value: number | null | undefined, min = 0, max = Infinity): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null;
}

export function workoutDate(activity: Activity): string {
  return typeof activity.startTimeLocal === 'string' ? activity.startTimeLocal.slice(0, 10) : '';
}

export function validActivityId(id: number): boolean {
  return Number.isSafeInteger(id) && id > 0;
}

export function workoutsIn(activities: Activity[], from: string, to: string): Activity[] {
  const unique = new Map<number, Activity>();
  for (const activity of activities) {
    const day = workoutDate(activity);
    if (isValidDate(day) && day >= from && day <= to && validActivityId(activity.activityId)) {
      unique.set(activity.activityId, activity);
    }
  }
  return [...unique.values()].sort((a, b) =>
    b.startTimeLocal.localeCompare(a.startTimeLocal) || b.activityId - a.activityId,
  );
}

export async function loadWorkouts(api: GarminApi, date: string): Promise<Activity[]> {
  const from = addDays(date, -6);
  return workoutsIn(await api.activitiesBetween(from, date), from, date);
}

export interface WeekDay {
  date: string;
  steps: number | null;
  stepGoal: number | null;
  sleepSeconds: number | null;
  sleepScore: number | null;
  hrv: number | null;
  workouts: number | null;
  workoutSeconds: number | null;
}

export interface WeekData {
  current: WeekDay[];
  previous: WeekDay[];
  failed: FeedFailures;
}

interface FeedFailures { steps: boolean; sleep: boolean; hrv: boolean; workouts: boolean }

async function loadPeriod(api: GarminApi, end: string, count: 7 | 14) {
  const dates = dateRange(end, count);
  const from = addDays(end, 1 - count);
  const [steps, sleep, hrv, workouts] = await Promise.all([
    available(() => api.dailySummaries(from, end)),
    loadNights(api, dates),
    available(() => api.hrvRange(from, end)),
    available(() => api.activitiesBetween(from, end)),
  ]);
  const stepsByDate = new Map(steps.ok ? steps.value.map((day) => [day.calendarDate, day.movement?.steps]) : []);
  const hrvByDate = new Map(hrv.ok ? hrv.value.map((day) => [day.calendarDate, day.lastNightAvg]) : []);
  const workoutsByDate = new Map<string, Activity[]>();
  if (workouts.ok) {
    for (const workout of workoutsIn(workouts.value, from, end)) {
      const date = workoutDate(workout);
      const entries = workoutsByDate.get(date) ?? [];
      entries.push(workout);
      workoutsByDate.set(date, entries);
    }
  }

  const days = dates.map((date, i): WeekDay => {
    const night = sleep[i];
    const sleepRecord = night?.ok && night.value?.calendarDate === date ? night.value : null;
    const entries = workoutsByDate.get(date) ?? [];
    const durations = entries.map((entry) => metric(entry.duration));
    return {
      date,
      steps: metric(stepsByDate.get(date)?.value),
      stepGoal: metric(stepsByDate.get(date)?.goal, 1),
      sleepSeconds: metric(sleepRecord?.sleepTimeSeconds, 1),
      sleepScore: metric(sleepRecord?.sleepScores?.overall?.value, 0, 100),
      hrv: metric(hrvByDate.get(date), 1),
      workouts: workouts.ok ? entries.length : null,
      workoutSeconds: workouts.ok && durations.every((value) => value != null)
        ? durations.reduce((sum, value) => sum + value, 0) : null,
    };
  });
  return {
    days,
    failed: { steps: !steps.ok, sleep: sleep.some((night) => !night.ok), hrv: !hrv.ok, workouts: !workouts.ok },
  };
}

/** Compare two adjacent, non-overlapping seven-day windows, fetching shared feeds once. */
export async function loadWeek(api: GarminApi, end: string): Promise<WeekData> {
  const { days, failed } = await loadPeriod(api, end, 14);
  return { current: days.slice(7), previous: days.slice(0, 7), failed };
}

export const loadExportPeriod = (api: GarminApi, end: string) => loadPeriod(api, end, 7);

export function weekCsv(days: WeekDay[]): string {
  const header = 'date,steps,step_goal,sleep_seconds,sleep_score,hrv_ms,workouts,workout_seconds';
  const lines = days.map((day) => [day.date, day.steps, day.stepGoal, day.sleepSeconds, day.sleepScore,
    day.hrv, day.workouts, day.workoutSeconds].join(','));
  return [header, ...lines, ''].join('\r\n');
}
