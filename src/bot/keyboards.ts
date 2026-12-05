import { InlineKeyboard, Keyboard } from 'grammy';
import { addDays, formatShortDate } from '../ui/dates.ts';
import { BUTTONS, MENU, TABS } from '../ui/strings.ts';
import { VIEWS } from '../views.ts';
import type { View } from '../views.ts';
import { encodeCallback } from './callbackData.ts';

/**
 * Buttons under a dashboard message:
 * tabs for the four views, day navigation, then chart and refresh.
 */
export function dashboardKeyboard(view: View, date: string, today: string): InlineKeyboard {
  const open = (target: View, targetDate: string) =>
    encodeCallback({ type: 'view', view: target, date: targetDate });
  const keyboard = new InlineKeyboard();

  for (const tab of VIEWS) {
    keyboard.text(tab === view ? `• ${TABS[tab]} •` : TABS[tab], open(tab, date));
  }
  keyboard.row();

  // The workouts list is rolling, so it has no days to flip through
  if (view !== 'act') {
    keyboard.text(`◀️ ${formatShortDate(addDays(date, -1))}`, open(view, addDays(date, -1)));
    keyboard.text(BUTTONS.today, open(view, today));
    if (date < today) {
      keyboard.text(`${formatShortDate(addDays(date, 1))} ▶️`, open(view, addDays(date, 1)));
    }
    keyboard.row();
  }

  keyboard
    .text(BUTTONS.chart, encodeCallback({ type: 'chart', view, date }))
    .text(BUTTONS.refresh, open(view, date));
  return keyboard;
}

/** The persistent keyboard that replaces the phone keyboard; each button sends its label. */
export function menuKeyboard(): Keyboard {
  return new Keyboard()
    .text(MENU.today)
    .text(MENU.sleep)
    .text(MENU.hrv)
    .row()
    .text(MENU.activities)
    .text(MENU.week)
    .resized()
    .persistent();
}
