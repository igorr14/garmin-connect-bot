import type { GarminApi } from '../garmin/api.ts';
import { renderPng } from '../charts/render.ts';
import { stackedChartSvg } from '../charts/stacked.ts';
import { SLEEP_STAGE_COLORS } from '../charts/theme.ts';
import { formatDecimal, formatDuration } from '../ui/format.ts';
import { average, buildCaption, periodLabel, reportDates, xLabelsFor } from './shared.ts';
import type { Report } from './types.ts';

const toHours = (seconds: number | null | undefined) => (seconds == null ? null : seconds / 3600);

export function createSleepReport(api: GarminApi): Report {
  return async (endDate) => {
    const dates = reportDates(endDate);
    const nights = await api.sleeps(dates);

    if (nights.every((n) => n == null)) return null;

    const stage = (pick: (n: NonNullable<(typeof nights)[number]>) => number | null | undefined) =>
      nights.map((n) => (n ? toHours(pick(n)) : null));
    const totals = nights.map((n) => n?.sleepTimeSeconds ?? null);
    const scores = nights.map((n) => n?.sleepScores?.overall?.value ?? null);

    const svg = stackedChartSvg({
      title: 'Сон',
      subtitle: periodLabel(dates),
      labels: xLabelsFor(dates),
      series: [
        { name: 'Глибокий', color: SLEEP_STAGE_COLORS.deep, values: stage((n) => n.deepSleepSeconds) },
        { name: 'Легкий', color: SLEEP_STAGE_COLORS.light, values: stage((n) => n.lightSleepSeconds) },
        { name: 'REM', color: SLEEP_STAGE_COLORS.rem, values: stage((n) => n.remSleepSeconds) },
        { name: 'Неспання', color: SLEEP_STAGE_COLORS.awake, values: stage((n) => n.awakeSleepSeconds) },
      ],
      highlightIndex: dates.length - 1,
      formatTotal: (hours) => `${formatDecimal(hours)} год`,
      formatTick: (hours) => `${hours} год`,
      targetTicks: 5,
    });

    const avgSeconds = average(totals);
    const avgScore = average(scores);
    const summary =
      `Середня тривалість: <b>${formatDuration(avgSeconds)}</b>` +
      (avgScore == null ? '' : ` · середня оцінка <b>${Math.round(avgScore)}</b>`);
    const cells = nights.map((n, i) =>
      n ? `${formatDuration(totals[i])}${scores[i] == null ? '' : ` · оцінка ${scores[i]}`}` : '—',
    );
    return {
      png: renderPng(svg),
      caption: buildCaption('📈 Сон за 7 ночей', summary, dates, cells),
    };
  };
}
