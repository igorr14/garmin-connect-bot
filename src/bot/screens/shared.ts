import { formatLongDate } from '../../ui/dates.ts';
import { NO_DATA_HINT } from '../../ui/strings.ts';

/** Title line plus the date, the same for every view. */
export function header(emoji: string, title: string, date: string): string {
  return `${emoji} <b>${title}</b>\n<i>${formatLongDate(date)}</i>`;
}

export function emptyScreen(emoji: string, title: string, date: string): string {
  return `${header(emoji, title, date)}\n\n${NO_DATA_HINT}`;
}

/** Telegram renders each blockquote as a card; a blank line separates them. */
export function quote(lines: string[]): string {
  return `<blockquote>${lines.join('\n')}</blockquote>`;
}
