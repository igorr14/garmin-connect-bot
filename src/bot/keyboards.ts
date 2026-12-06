import { InlineKeyboard, Keyboard } from 'grammy';
import type { Activity } from '../garmin/types.ts';
import { addDays, formatShortDate } from '../ui/dates.ts';
import { BUTTONS, MENU, TABS } from '../ui/strings.ts';
import { VIEWS } from '../views.ts';
import type { View } from '../views.ts';
import { EARLIEST_DATE, encodeCallback } from './callbackData.ts';
import type { CallbackAction } from './callbackData.ts';
import { WORKOUTS_PER_PAGE } from './screens/activities.ts';

const open = (view: View, date: string) => encodeCallback({ type: 'view', view, date });
const refresh = (view: View | 'pulse' | 'week', date: string) => encodeCallback({ type: 'refresh', view, date });
const pulse = (date: string) => encodeCallback({ type: 'pulse', date });

function tabs(keyboard: InlineKeyboard, selected: View | null, date: string): InlineKeyboard {
  for (const tab of VIEWS) keyboard.text(tab === selected ? `• ${TABS[tab]} •` : TABS[tab], open(tab, date));
  return keyboard.row();
}

function dateNav(keyboard: InlineKeyboard, date: string, latest: string, target: (date: string) => string, step = 1, latestLabel = BUTTONS.today): InlineKeyboard {
  const previous = addDays(date, -step);
  const next = addDays(date, step);
  if (previous >= EARLIEST_DATE) keyboard.text(`◀ ${formatShortDate(previous)}`, target(previous));
  keyboard.text(latestLabel, target(latest));
  if (date < latest) {
    const forward = next > latest ? latest : next;
    keyboard.text(`${formatShortDate(forward)} ▶`, target(forward));
  }
  return keyboard.row();
}

export function pulseKeyboard(date: string, today: string, recentWeek: string): InlineKeyboard {
  return dateNav(tabs(new InlineKeyboard(), null, date), date, today, pulse)
    .text('📈 Огляд тижня', encodeCallback({ type: 'week', date: date === today ? recentWeek : date }))
    .text(BUTTONS.refresh, refresh('pulse', date));
}

export function dashboardKeyboard(view: View, date: string, today: string): InlineKeyboard {
  return dateNav(tabs(new InlineKeyboard(), view, date), date, today, (day) => open(view, day), view === 'act' ? 7 : 1)
    .text('⚡ Пульс', pulse(date))
    .text(BUTTONS.chart, encodeCallback({ type: 'chart', view, date }))
    .text(BUTTONS.refresh, refresh(view, date));
}

export function weekKeyboard(date: string, recentWeek: string, today: string): InlineKeyboard {
  const week = (day: string) => encodeCallback({ type: 'week', date: day });
  const keyboard = dateNav(new InlineKeyboard(), date, recentWeek, week, 7, 'Останні 7 днів');
  const labels = { day: '👟 Кроки', sleep: '🌙 Сон', hrv: '💓 HRV', act: '🏃 Спорт' };
  for (const view of VIEWS) keyboard.text(labels[view], encodeCallback({ type: 'chart', view, date }));
  return keyboard.row()
    .text('🖼 Усі графіки', encodeCallback({ type: 'album', date }))
    .text('📥 CSV', encodeCallback({ type: 'export', date })).row()
    .text('⚡ Пульс', pulse(today)).text(BUTTONS.refresh, refresh('week', date));
}

export function workoutsKeyboard(date: string, today: string, activities: Activity[], page: number): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const start = page * WORKOUTS_PER_PAGE;
  activities.slice(start, start + WORKOUTS_PER_PAGE).forEach((activity, i) => {
    keyboard.text(`№${start + i + 1}`, encodeCallback({ type: 'workout', date, id: activity.activityId }));
  });
  if (activities.length) keyboard.row();
  const pageData = (index: number) => encodeCallback({ type: 'workouts', date, page: index });
  if (page > 0) keyboard.text('‹ Попередні', pageData(page - 1));
  if (start + WORKOUTS_PER_PAGE < activities.length) keyboard.text('Наступні ›', pageData(page + 1));
  if (page > 0 || start + WORKOUTS_PER_PAGE < activities.length) keyboard.row();
  return keyboard.append(dashboardKeyboard('act', date, today));
}

export function workoutKeyboard(date: string, page: number, id?: number): InlineKeyboard {
  const keyboard = new InlineKeyboard().text('‹ До тренувань', encodeCallback({ type: 'workouts', date, page }));
  if (id != null) keyboard.url('Garmin Connect ↗', `https://connect.garmin.com/modern/activity/${id}`);
  return keyboard;
}

/** Quick date jumps are callbacks, not conversational session state. */
export function dateKeyboard(today: string): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const button = (label: string, target: CallbackAction) => keyboard.text(label, encodeCallback(target));
  button('Сьогодні', { type: 'pulse', date: today });
  button('Вчора', { type: 'pulse', date: addDays(today, -1) }).row();
  for (const offset of [3, 7, 14]) {
    const date = addDays(today, -offset);
    button(formatShortDate(date), { type: 'pulse', date });
  }
  return keyboard;
}

export function menuKeyboard(): Keyboard {
  return new Keyboard().text(MENU.pulse).text(MENU.week).text(MENU.date).row()
    .text(MENU.today).text(MENU.sleep).text(MENU.hrv).text(MENU.activities).resized().persistent();
}
