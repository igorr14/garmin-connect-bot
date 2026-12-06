import { GarminError } from './client.ts';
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
  hrv(date: string): Promise<HrvSummary | null>;
  hrvRange(from: string, to: string): Promise<HrvSummary[]>;
  activitiesBetween(from: string, to: string): Promise<Activity[]>;
}

const ACTIVITIES_PATH = '/activitylist-service/activities/search/activities';
const PAGE_SIZE = 100;
const MAX_PAGES = 10;

export function createGarminApi(client: GarminClient, fresh = false): GarminApi {
  const get = <T>(path: string) => client.get<T>(path, { fresh });
  const api: GarminApi = {
    async dailySummaries(from, to) {
      const res = await get<DailySummariesResponse>(
        `/usersummary-service/v2/dailysummaries?startDate=${from}&endDate=${to}`,
      );
      if (res != null && !Array.isArray(res.data)) throw new GarminError('Invalid Garmin summaries response', 200);
      return res?.data ?? [];
    },

    async dailySummary(date) {
      return (await api.dailySummaries(date, date)).find((day) => day.calendarDate === date) ?? null;
    },

    async sleep(date) {
      const res = await get<Sleep>(`/sleep-service/sleep/dailySleep?date=${date}`);
      // Days without sleep come back as an object with every field null
      return res?.calendarDate === date ? res : null;
    },

    async hrv(date) {
      const res = await get<HrvResponse>(`/hrv-service/hrv/${date}`);
      return res?.hrvSummary ?? null;
    },

    async hrvRange(from, to) {
      const res = await get<HrvRangeResponse>(`/hrv-service/hrv/daily/${from}/${to}`);
      if (res?.hrvSummaries != null && !Array.isArray(res.hrvSummaries)) {
        throw new GarminError('Invalid Garmin HRV response', 200);
      }
      return res?.hrvSummaries ?? [];
    },

    async activitiesBetween(from, to) {
      const activities = new Map<number, Activity>();
      for (let page = 0; page < MAX_PAGES; page++) {
        const res = await get<Activity[]>(
          `${ACTIVITIES_PATH}?startDate=${from}&endDate=${to}&start=${page * PAGE_SIZE}&limit=${PAGE_SIZE}`,
        );
        if (res != null && !Array.isArray(res)) throw new GarminError('Invalid Garmin activities response', 200);
        const count = activities.size;
        for (const activity of res ?? []) activities.set(activity.activityId, activity);
        if (!res || res.length < PAGE_SIZE) return [...activities.values()];
        if (activities.size === count) break;
      }
      throw new GarminError('Garmin activity list could not be fully loaded', 200);
    },
  };
  return api;
}
