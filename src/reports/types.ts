export interface ChartImage {
  png: Buffer;
  /** Telegram HTML caption: a one-line summary plus the exact values per day */
  caption: string;
}

/** One chart of the 7 days ending at `endDate`; null when Garmin has no data for the whole period. */
export type Report = (endDate: string) => Promise<ChartImage | null>;
