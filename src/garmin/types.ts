// Only the fields the bot reads; Garmin returns many more.

export interface DailySummary {
  calendarDate: string;
  movement?: {
    steps?: { goal?: number; value?: number; distanceInMeters?: number };
  };
  calories?: { burnedActive?: number; burnedTotal?: number };
  heartRate?: { minValue?: number; maxValue?: number; restingValue?: number };
  stress?: { avgLevel?: number; maxLevel?: number };
  bodyBattery?: {
    minValue?: number;
    maxValue?: number;
    latestValue?: number;
  };
}

export interface DailySummariesResponse {
  data: DailySummary[];
}

export interface Sleep {
  /** null when Garmin has no sleep recorded for the requested date */
  calendarDate: string | null;
  sleepTimeSeconds: number | null;
  /** Epoch ms shifted by the UTC offset: read it as UTC to get local wall-clock time */
  sleepStartTimestampLocal: number | null;
  sleepEndTimestampLocal: number | null;
  deepSleepSeconds: number | null;
  lightSleepSeconds: number | null;
  remSleepSeconds: number | null;
  awakeSleepSeconds: number | null;
  avgHeartRate?: number | null;
  avgSleepStress?: number | null;
  averageRespirationValue?: number | null;
  sleepScores?: { overall?: { value?: number; qualifierKey?: string } };
}

export interface HrvSummary {
  calendarDate: string;
  weeklyAvg?: number;
  lastNightAvg?: number;
  lastNight5MinHigh?: number;
  status?: string;
  baseline?: { lowUpper?: number; balancedLow?: number; balancedUpper?: number };
}

export interface HrvResponse {
  hrvSummary?: HrvSummary;
}

export interface HrvRangeResponse {
  hrvSummaries: HrvSummary[];
}

export interface Activity {
  activityId: number;
  activityName: string;
  /** "YYYY-MM-DD HH:MM:SS" in the user's local time */
  startTimeLocal: string;
  activityType?: { typeKey: string };
  /** meters */
  distance?: number;
  /** seconds */
  duration?: number;
  calories?: number;
  averageHR?: number;
}
