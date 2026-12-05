import type { GarminApi } from '../garmin/api.ts';
import { lineChartSvg } from '../charts/line.ts';
import { renderPng } from '../charts/render.ts';
import { formatInt } from '../ui/format.ts';
import { average, buildCaption, periodLabel, reportDates, xLabelsFor } from './shared.ts';
import type { Report } from './types.ts';

export function createHrvReport(api: GarminApi): Report {
  return async (endDate) => {
    const dates = reportDates(endDate);
    const summaries = await api.hrvRange(dates[0] ?? endDate, endDate);
    const byDate = new Map(summaries.map((s) => [s.calendarDate, s]));

    const values = dates.map((d) => byDate.get(d)?.lastNightAvg ?? null);
    if (values.every((v) => v == null)) return null;
    const baseline = summaries.at(-1)?.baseline;
    const low = baseline?.balancedLow;
    const high = baseline?.balancedUpper;

    const svg = lineChartSvg({
      title: 'HRV уві сні',
      subtitle: periodLabel(dates),
      labels: xLabelsFor(dates),
      values,
      highlightIndex: dates.length - 1,
      band: low != null && high != null ? { low, high, label: `Норма ${low}–${high} мс` } : undefined,
      formatValue: (v) => `${formatInt(v)} мс`,
      formatTick: formatInt,
    });

    const summary = `Середнє за тиждень: <b>${formatInt(average(values))} мс</b>`;
    return {
      png: renderPng(svg),
      caption: buildCaption('📈 HRV за 7 ночей', summary, dates, values.map((v) => (v == null ? '—' : `${v} мс`))),
    };
  };
}
