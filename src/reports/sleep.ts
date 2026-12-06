import type { GarminApi } from '../garmin/api.ts';
import { renderPng } from '../charts/render.ts';
import { stackedChartSvg } from '../charts/stacked.ts';
import { SLEEP_STAGE_COLORS } from '../charts/theme.ts';
import { loadNights, metric } from '../insights/data.ts';
import { formatDecimal, formatDuration } from '../ui/format.ts';
import { average, buildCaption, periodLabel, reportDates, xLabelsFor } from './shared.ts';
import type { Report } from './types.ts';

const toHours = (seconds: number | null | undefined) => (seconds == null ? null : seconds / 3600);

export function createSleepReport(api: GarminApi): Report {
  return async (endDate) => {
    const dates = reportDates(endDate);
    const results = await loadNights(api, dates);
    const nights = results.map((night) => night.ok ? night.value : null);
    const failed = results.some((night) => !night.ok);

    const stage = (pick: (n: NonNullable<(typeof nights)[number]>) => number | null | undefined) =>
      nights.map((n) => (n ? toHours(metric(pick(n))) : null));
    const totals = nights.map((n) => metric(n?.sleepTimeSeconds, 1));
    const scores = nights.map((n) => metric(n?.sleepScores?.overall?.value, 0, 100));
    const deep = stage((n) => n.deepSleepSeconds);
    const light = stage((n) => n.lightSleepSeconds);
    const rem = stage((n) => n.remSleepSeconds);
    if ([...totals, ...deep, ...light, ...rem].every((v) => v == null || v === 0)) {
      if (failed) throw new Error('Sleep feed unavailable');
      return null;
    }
    const unknown = totals.map((total, i) => {
      if (total == null) return null;
      const known = ((deep[i] ?? 0) + (light[i] ?? 0) + (rem[i] ?? 0)) * 3600;
      const remainder = total - Math.round(known);
      return remainder >= 60 ? remainder / 3600 : 0;
    });

    const svg = stackedChartSvg({
      title: 'Сон',
      subtitle: periodLabel(dates),
      labels: xLabelsFor(dates),
      series: [
        { name: 'Глибокий', color: SLEEP_STAGE_COLORS.deep, values: deep },
        { name: 'Легкий', color: SLEEP_STAGE_COLORS.light, values: light },
        { name: 'REM', color: SLEEP_STAGE_COLORS.rem, values: rem },
        ...(unknown.some((hours) => (hours ?? 0) > 0)
          ? [{ name: 'Без фази', color: SLEEP_STAGE_COLORS.unknown, values: unknown }] : []),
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
      (avgScore == null ? '' : ` · середня оцінка <b>${Math.round(avgScore)}</b>`) +
      (failed ? '\n⚠️ Частина ночей недоступна.' : '');
    const cells = nights.map((n, i) =>
      n ? `${formatDuration(totals[i])}${scores[i] == null ? '' : ` · оцінка ${scores[i]}`}` : '—',
    );
    return {
      png: renderPng(svg),
      caption: buildCaption('📈 Сон за 7 ночей', summary, dates, cells),
    };
  };
}
