import { isValidDate } from '../ui/dates.ts';
import { isView } from '../views.ts';
import type { View } from '../views.ts';

/** What a button press asks for. Buttons carry everything in their data, so the bot keeps no state. */
export interface CallbackAction {
  /** `view` re-renders the message in place; `chart` sends a chart image */
  type: 'view' | 'chart';
  view: View;
  /** YYYY-MM-DD */
  date: string;
}

const PREFIX = { view: 'v', chart: 'c' } as const;

/** "v:sleep:2026-12-05"; Telegram limits callback data to 64 bytes. */
export function encodeCallback(action: CallbackAction): string {
  return `${PREFIX[action.type]}:${action.view}:${action.date}`;
}

/** Returns null for anything the bot didn't produce (e.g. buttons from an older version). */
export function decodeCallback(data: string): CallbackAction | null {
  const parts = data.split(':');
  const [prefix, view, date] = parts;
  if (parts.length !== 3 || !view || !date || !isView(view) || !isValidDate(date)) return null;
  if (prefix === PREFIX.view) return { type: 'view', view, date };
  if (prefix === PREFIX.chart) return { type: 'chart', view, date };
  return null;
}
