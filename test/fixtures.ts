import type { GarminApi } from '../src/garmin/api.ts';
import type { Activity, DailySummary, HrvSummary, Sleep } from '../src/garmin/types.ts';

export const summary = (date: string): DailySummary => ({
  calendarDate: date,
  movement: { steps: { goal: 10000, value: 12174, distanceInMeters: 9805 } },
  calories: { burnedTotal: 1690, burnedActive: 552 },
  heartRate: { minValue: 50, maxValue: 122, restingValue: 51 },
  stress: { avgLevel: 26, maxLevel: 92 },
  bodyBattery: { minValue: 28, maxValue: 80, latestValue: 41 },
});

export const sleep = (date: string): Sleep => ({
  calendarDate: date,
  sleepTimeSeconds: 21000,
  sleepStartTimestampLocal: 1796426340000,
  sleepEndTimestampLocal: 1796447520000,
  deepSleepSeconds: 4620,
  lightSleepSeconds: 12780,
  remSleepSeconds: 3600,
  awakeSleepSeconds: 180,
  avgHeartRate: 55,
  avgSleepStress: 16,
  averageRespirationValue: 14,
  sleepScores: { overall: { value: 75, qualifierKey: 'FAIR' } },
});

export const hrv = (date: string): HrvSummary => ({
  calendarDate: date,
  weeklyAvg: 49,
  lastNightAvg: 46,
  lastNight5MinHigh: 86,
  status: 'BALANCED',
  baseline: { lowUpper: 41, balancedLow: 44, balancedUpper: 56 },
});

export const activities: Activity[] = [
  {
    activityId: 1,
    activityName: 'Remo indoor',
    startTimeLocal: '2026-12-03 09:01:57',
    activityType: { typeKey: 'indoor_rowing' },
    distance: 0,
    duration: 1027.2,
    calories: 178,
    averageHR: 134,
  },
  {
    activityId: 2,
    activityName: 'Tysmenytskyi raion Caminar',
    startTimeLocal: '2026-11-29 11:39:34',
    activityType: { typeKey: 'walking' },
    distance: 11066.6,
    duration: 7212.3,
    calories: 765,
    averageHR: 113,
  },
];

/** A GarminApi with plausible data for every call; override what a test cares about. */
export function stubApi(overrides: Partial<GarminApi> = {}): GarminApi {
  const dates = (from: string, to: string) => [from, to];
  return {
    dailySummary: async (date) => summary(date),
    dailySummaries: async (from, to) => dates(from, to).map(summary),
    sleep: async (date) => sleep(date),
    sleeps: async (days) => days.map(sleep),
    hrv: async (date) => hrv(date),
    hrvRange: async (from, to) => dates(from, to).map(hrv),
    recentActivities: async () => activities,
    activitiesBetween: async () => activities,
    ...overrides,
  };
}
