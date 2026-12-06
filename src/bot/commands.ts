import type { Bot, Context } from 'grammy';
import { addDays, todayKyiv } from '../ui/dates.ts';
import { DATE_HELP, HELP, MENU, UNKNOWN_MESSAGE } from '../ui/strings.ts';
import { navigableDate } from './callbackData.ts';
import type { ScreenAction } from './callbackData.ts';
import type { BotDeps } from './deps.ts';
import { dateKeyboard, menuKeyboard } from './keyboards.ts';
import { sendAlbum } from './deliverReports.ts';
import { buildDashboard } from './screens/router.ts';
import { replyHtml } from './send.ts';

export function registerCommands(bot: Bot, deps: BotDeps): void {
  const now = deps.now ?? (() => new Date());
  const help = (ctx: Context) => replyHtml(ctx, HELP, menuKeyboard());
  const screen = (action: (date: string) => ScreenAction, endOffset = 0) => async (ctx: Context) => {
    const time = now();
    const date = addDays(todayKyiv(time), endOffset);
    await ctx.replyWithChatAction('typing');
    const { text, keyboard } = await buildDashboard(action(date), deps.api, time);
    await replyHtml(ctx, text, keyboard);
  };

  const pulse = screen((date) => ({ type: 'pulse', date }));
  bot.command('start', pulse);
  bot.command('help', help);
  bot.command('charts', (ctx) => sendAlbum(ctx, deps.reports, todayKyiv(now())));

  bot.command('date', async (ctx) => {
    const time = now();
    const today = todayKyiv(time);
    const date = ctx.match.trim();
    if (!date || !navigableDate(date) || date > today) {
      await replyHtml(ctx, DATE_HELP, dateKeyboard(today));
      return;
    }
    await ctx.replyWithChatAction('typing');
    const dashboard = await buildDashboard({ type: 'pulse', date }, deps.api, time);
    await replyHtml(ctx, dashboard.text, dashboard.keyboard);
  });
  bot.hears(MENU.date, (ctx) => replyHtml(ctx, DATE_HELP, dateKeyboard(todayKyiv(now()))));

  const routes: [string, string, (ctx: Context) => Promise<unknown>][] = [
    ['pulse', MENU.pulse, pulse],
    ['today', MENU.today, screen((date) => ({ type: 'view', view: 'day', date }))],
    ['sleep', MENU.sleep, screen((date) => ({ type: 'view', view: 'sleep', date }))],
    ['hrv', MENU.hrv, screen((date) => ({ type: 'view', view: 'hrv', date }))],
    ['activities', MENU.activities, screen((date) => ({ type: 'view', view: 'act', date }))],
    ['week', MENU.week, screen((date) => ({ type: 'week', date }), -1)],
  ];
  for (const [command, label, handler] of routes) {
    bot.command(command, handler);
    bot.hears(label, handler);
  }

  bot.on('message:text', (ctx) => ctx.reply(UNKNOWN_MESSAGE));
}
