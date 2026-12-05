import type { GarminApi } from '../../garmin/api.ts';

/** Builds the HTML text of one dashboard view for a given day (YYYY-MM-DD). */
export type Screen = (api: GarminApi, date: string) => Promise<string>;
