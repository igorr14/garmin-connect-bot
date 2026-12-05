import type { GarminApi } from '../garmin/api.ts';
import { columnChartSvg } from '../charts/columns.ts';
import { renderPng } from '../charts/render.ts';
import { formatInt } from '../ui/format.ts';
import { average, buildCaption, periodLabel, reportDates, xLabelsFor } from './shared.ts';
import type { Report } from './types.ts';

const DEFAULT_GOAL = 10_000;

export function createStepsReport(api: GarminApi): Report {
  return async (endDate) => {
    const dates = reportDates(endDate);
    const summaries = await api.dailySummaries(dates[0] ?? endDate, endDate);
    const byDate = new Map(summaries.map((s) => [s.calendarDate, s]));

    const values = dates.map((d) => byDate.get(d)?.movement?.steps?.value ?? null);
    if (values.every((v) => v == null)) return null;
    const goal = summaries.at(-1)?.movement?.steps?.goal ?? DEFAULT_GOAL;
    const daysOnGoal = values.filter((v) => v != null && v >= goal).length;

    const svg = columnChartSvg({
      title: 'Кроки',
      subtitle: periodLabel(dates),
      labels: xLabelsFor(dates),
      values,
      highlightIndex: dates.length - 1,
      formatValue: formatInt,
      formatTick: formatInt,
      reference: { value: goal, label: `Ціль ${formatInt(goal)}` },
    });

    const summary = `Середнє: <b>${formatInt(average(values))}</b> · ціль виконано ${daysOnGoal} з ${dates.length} днів`;
    return {
      png: renderPng(svg),
      caption: buildCaption('📈 Кроки за 7 днів', summary, dates, values.map((v) => formatInt(v))),
    };
  };
}
