import type { GarminApi } from '../garmin/api.ts';
import type { View } from '../views.ts';
import { createActivityReport } from './activity.ts';
import { createHrvReport } from './hrv.ts';
import { createSleepReport } from './sleep.ts';
import { createStepsReport } from './steps.ts';
import type { Report } from './types.ts';

export type { ChartImage, Report } from './types.ts';

/** The chart that goes with each dashboard view. */
export function createReports(api: GarminApi): Record<View, Report> {
  return {
    day: createStepsReport(api),
    sleep: createSleepReport(api),
    hrv: createHrvReport(api),
    act: createActivityReport(api),
  };
}
