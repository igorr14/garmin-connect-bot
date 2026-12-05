import type { XLabel } from '../charts/plot.ts';
import { dateRange, formatLongDate, formatShortDate, formatWeekday } from '../ui/dates.ts';
import { escapeHtml } from '../ui/html.ts';

export const REPORT_DAYS = 7;

export function reportDates(endDate: string): string[] {
  return dateRange(endDate, REPORT_DAYS);
}

export function xLabelsFor(dates: string[]): XLabel[] {
  return dates.map((date) => ({
    top: formatWeekday(date),
    bottom: String(Number(date.slice(8))),
  }));
}

/** "29 листопада – 5 грудня" */
export function periodLabel(dates: string[]): string {
  return `${formatShortDate(dates[0] ?? '')} – ${formatShortDate(dates.at(-1) ?? '')}`;
}

/**
 * Caption with a headline and the per-day values in a collapsed quote, so every
 * number in the chart is also available as text.
 */
export function buildCaption(headline: string, summary: string, dates: string[], cells: string[]): string {
  const rows = dates.map((date, i) => `${formatLongDate(date)} — ${cells[i] ?? '—'}`);
  return [
    `<b>${escapeHtml(headline)}</b>`,
    summary,
    '',
    `<blockquote expandable>${rows.map(escapeHtml).join('\n')}</blockquote>`,
  ].join('\n');
}

export function average(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v != null);
  return known.length === 0 ? null : known.reduce((a, b) => a + b, 0) / known.length;
}
