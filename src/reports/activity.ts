import type { GarminApi } from '../garmin/api.ts';
import { columnChartSvg } from '../charts/columns.ts';
import { renderPng } from '../charts/render.ts';
import { formatDuration, formatInt } from '../ui/format.ts';
import { buildCaption, periodLabel, reportDates, xLabelsFor } from './shared.ts';
import type { Report } from './types.ts';

export function createActivityReport(api: GarminApi): Report {
  return async (endDate) => {
    const dates = reportDates(endDate);
    const activities = await api.activitiesBetween(dates[0] ?? endDate, endDate);

    if (activities.length === 0) return null;

    const secondsByDate = new Map<string, number>();
    for (const activity of activities) {
      const date = activity.startTimeLocal.slice(0, 10);
      secondsByDate.set(date, (secondsByDate.get(date) ?? 0) + (activity.duration ?? 0));
    }
    // A day without workouts is a real 0, not missing data
    const minutes = dates.map((d) => Math.round((secondsByDate.get(d) ?? 0) / 60));
    const totalSeconds = [...secondsByDate.values()].reduce((a, b) => a + b, 0);

    const svg = columnChartSvg({
      title: 'Тренування',
      subtitle: periodLabel(dates),
      labels: xLabelsFor(dates),
      values: minutes,
      highlightIndex: dates.length - 1,
      formatValue: (v) => `${formatInt(v)} хв`,
      formatTick: formatInt,
    });

    const summary = `Тренувань: <b>${activities.length}</b> · разом <b>${formatDuration(totalSeconds)}</b>`;
    return {
      png: renderPng(svg),
      caption: buildCaption('📈 Тренування за 7 днів', summary, dates, minutes.map((m) => `${formatInt(m)} хв`)),
    };
  };
}
