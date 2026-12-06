import type { GarminApi } from '../garmin/api.ts';
import { columnChartSvg } from '../charts/columns.ts';
import { renderPng } from '../charts/render.ts';
import { metric } from '../insights/data.ts';
import { formatInt } from '../ui/format.ts';
import { average, buildCaption, periodLabel, reportDates, xLabelsFor } from './shared.ts';
import type { Report } from './types.ts';

export function createStepsReport(api: GarminApi): Report {
  return async (endDate) => {
    const dates = reportDates(endDate);
    const summaries = await api.dailySummaries(dates[0] ?? endDate, endDate);
    const byDate = new Map(summaries.map((s) => [s.calendarDate, s]));

    const values = dates.map((d) => metric(byDate.get(d)?.movement?.steps?.value));
    const goals = dates.map((d) => metric(byDate.get(d)?.movement?.steps?.goal, 1));
    if (values.every((v) => v == null)) return null;
    const recorded = values.flatMap((value, i) => value == null ? [] : [{ value, goal: goals[i] ?? null }]);
    const withGoal = recorded.filter((day) => day.goal != null);
    const goal = recorded[0]?.goal;
    const constantGoal = goal != null && recorded.every((day) => day.goal === goal);
    const daysOnGoal = withGoal.filter((day) => day.value >= day.goal!).length;

    const svg = columnChartSvg({
      title: 'Кроки',
      subtitle: periodLabel(dates),
      labels: xLabelsFor(dates),
      values,
      highlightIndex: dates.length - 1,
      formatValue: formatInt,
      formatTick: formatInt,
      reference: constantGoal ? { value: goal, label: `Ціль ${formatInt(goal)}` } : undefined,
    });

    const summary = `Середнє: <b>${formatInt(average(values))}</b> (${recorded.length}/7)` +
      (withGoal.length ? ` · ціль виконано ${daysOnGoal} із ${withGoal.length} дн. з ціллю` : '');
    return {
      png: renderPng(svg),
      caption: buildCaption('📈 Кроки за 7 днів', summary, dates, values.map((v, i) =>
        v != null && goals[i] != null ? `${formatInt(v)} / ${formatInt(goals[i])}` : formatInt(v),
      )),
    };
  };
}
