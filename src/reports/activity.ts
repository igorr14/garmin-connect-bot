import type { GarminApi } from '../garmin/api.ts';
import { columnChartSvg } from '../charts/columns.ts';
import { renderPng } from '../charts/render.ts';
import { ACCENTS } from '../charts/theme.ts';
import { metric, workoutsIn, workoutDate } from '../insights/data.ts';
import { formatDuration, formatInt } from '../ui/format.ts';
import { buildCaption, periodLabel, reportDates, xLabelsFor } from './shared.ts';
import type { Report } from './types.ts';

export function createActivityReport(api: GarminApi): Report {
  return async (endDate) => {
    const dates = reportDates(endDate);
    const startDate = dates[0] ?? endDate;
    const activities = workoutsIn(await api.activitiesBetween(startDate, endDate), startDate, endDate);

    if (activities.length === 0) return null;

    const secondsByDate = new Map<string, number | null>();
    for (const activity of activities) {
      const date = workoutDate(activity);
      const duration = metric(activity.duration);
      const prior = secondsByDate.get(date);
      secondsByDate.set(date, duration == null || prior === null ? null : (prior ?? 0) + duration);
    }
    // A day without workouts is a real 0, not missing data
    const minutes = dates.map((d) => {
      const seconds = secondsByDate.get(d);
      return seconds === null ? null : Math.round((seconds ?? 0) / 60);
    });
    const seconds = [...secondsByDate.values()];
    const totalSeconds = seconds.every((value) => value != null) ? seconds.reduce((a, b) => a + b, 0) : null;

    const svg = columnChartSvg({
      title: 'Тренування',
      subtitle: periodLabel(dates),
      labels: xLabelsFor(dates),
      values: minutes,
      highlightIndex: dates.length - 1,
      formatValue: (v) => `${formatInt(v)} хв`,
      formatTick: formatInt,
      accent: ACCENTS.activity,
    });

    const summary = `Тренувань: <b>${activities.length}</b> · ${totalSeconds == null
      ? 'є записи без тривалості' : `разом <b>${formatDuration(totalSeconds)}</b>`}`;
    return {
      png: renderPng(svg),
      caption: buildCaption('📈 Тренування за 7 днів', summary, dates, minutes.map((m) => m == null ? '—' : `${formatInt(m)} хв`)),
    };
  };
}
