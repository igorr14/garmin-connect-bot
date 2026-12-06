import { isValidDate } from '../ui/dates.ts';
import { validActivityId } from '../insights/data.ts';
import { isView } from '../views.ts';
import type { View } from '../views.ts';

export type ScreenAction =
  | { type: 'view'; view: View; date: string }
  | { type: 'pulse'; date: string }
  | { type: 'week'; date: string }
  | { type: 'workouts'; date: string; page: number }
  | { type: 'workout'; date: string; id: number };

export type CallbackAction = ScreenAction
  | { type: 'chart'; view: View; date: string }
  | { type: 'album'; date: string }
  | { type: 'export'; date: string }
  | { type: 'refresh'; view: View | 'pulse' | 'week'; date: string };

const PREFIX = {
  view: 'v', chart: 'c', pulse: 'p', week: 'w', workouts: 'l', workout: 'a',
  album: 'b', export: 'e', refresh: 'r',
} as const;

/** Stateless, under Telegram's 64-byte limit; existing v:/c: buttons remain valid. */
export function encodeCallback(action: CallbackAction): string {
  const prefix = PREFIX[action.type];
  if ('view' in action) return `${prefix}:${action.view}:${action.date}`;
  if (action.type === 'workout') return `${prefix}:${action.date}:${action.id}`;
  if (action.type === 'workouts') return `${prefix}:${action.date}:${action.page}`;
  return `${prefix}:${action.date}`;
}

export const EARLIEST_DATE = '2000-01-01';
export const navigableDate = (date: string): boolean => isValidDate(date) && date >= EARLIEST_DATE;

export function decodeCallback(data: string): CallbackAction | null {
  if (Buffer.byteLength(data) > 64) return null;
  const parts = data.split(':');
  const [prefix, arg, last] = parts;
  if (!arg) return null;
  if (parts.length === 2 && navigableDate(arg)) {
    if (prefix === PREFIX.pulse) return { type: 'pulse', date: arg };
    if (prefix === PREFIX.week) return { type: 'week', date: arg };
    if (prefix === PREFIX.album) return { type: 'album', date: arg };
    if (prefix === PREFIX.export) return { type: 'export', date: arg };
  }
  if (parts.length !== 3 || !last) return null;
  if (navigableDate(last)) {
    if (prefix === PREFIX.view && isView(arg)) return { type: 'view', view: arg, date: last };
    if (prefix === PREFIX.chart && isView(arg)) return { type: 'chart', view: arg, date: last };
    if (prefix === PREFIX.refresh && (isView(arg) || arg === 'pulse' || arg === 'week')) {
      return { type: 'refresh', view: arg, date: last };
    }
  }
  if (!navigableDate(arg) || !/^(0|[1-9]\d*)$/.test(last)) return null;
  const number = Number(last);
  if (prefix === PREFIX.workout && validActivityId(number)) return { type: 'workout', date: arg, id: number };
  if (prefix === PREFIX.workouts && Number.isSafeInteger(number)) return { type: 'workouts', date: arg, page: number };
  return null;
}
