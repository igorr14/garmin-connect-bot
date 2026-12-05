import type { GarminApi } from '../garmin/api.ts';
import type { Report } from '../reports/index.ts';
import type { View } from '../views.ts';

/** What the handlers need from the outside world; tests pass stubs. */
export interface BotDeps {
  api: GarminApi;
  reports: Record<View, Report>;
}
