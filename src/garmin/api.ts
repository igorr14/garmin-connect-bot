import type { GarminClient } from './client.ts';
import type {
  Activity,
  DailySummariesResponse,
  DailySummary,
  HrvRangeResponse,
  HrvResponse,
  HrvSummary,
  Sleep,
} from './types.ts';

/** One method per Garmin endpoint the bot uses; dates are YYYY-MM-DD strings. */
export interface GarminApi {
  dailySummary(date: string): Promise<DailySummary | null>;
  dailySummaries(from: string, to: string): Promise<DailySummary[]>;
  /** null when Garmin has no sleep for that date */
  sleep(date: string): Promise<Sleep | null>;
  /** One request per date (Garmin has no range endpoint for sleep); results keep input order */
  sleeps(dates: string[]): Promise<(Sleep | null)[]>;
  hrv(date: string): Promise<HrvSummary | null>;
  hrvRange(from: string, to: string): Promise<HrvSummary[]>;
  /** Most recent activities, newest first */
  recentActivities(limit: number): Promise<Activity[]>;
  activitiesBetween(from: string, to: string): Promise<Activity[]>;
}

const ACTIVITIES_PATH = '/activitylist-service/activities/search/activities';

export function createGarminApi(client: GarminClient): GarminApi {
  const api: GarminApi = {
    async dailySummaries(from, to) {
      const res = await client.get<DailySummariesResponse>(
        `/usersummary-service/v2/dailysummaries?startDate=${from}&endDate=${to}`,
      );
      return res?.data ?? [];
    },

    async dailySummary(date) {
      return (await api.dailySummaries(date, date))[0] ?? null;
    },

    async sleep(date) {
      const res = await client.get<Sleep>(`/sleep-service/sleep/dailySleep?date=${date}`);
      // Days without sleep come back as an object with every field null
      return res?.calendarDate ? res : null;
    },

    sleeps(dates) {
      return Promise.all(dates.map((date) => api.sleep(date)));
    },

    async hrv(date) {
      const res = await client.get<HrvResponse>(`/hrv-service/hrv/${date}`);
      return res?.hrvSummary ?? null;
    },

    async hrvRange(from, to) {
      const res = await client.get<HrvRangeResponse>(`/hrv-service/hrv/daily/${from}/${to}`);
      return res?.hrvSummaries ?? [];
    },

    async recentActivities(limit) {
      const res = await client.get<Activity[]>(`${ACTIVITIES_PATH}?start=0&limit=${limit}`);
      return res ?? [];
    },

    async activitiesBetween(from, to) {
      const res = await client.get<Activity[]>(
        `${ACTIVITIES_PATH}?startDate=${from}&endDate=${to}&start=0&limit=100`,
      );
      return res ?? [];
    },
  };
  return api;
}
