import type { Bot, Context } from 'grammy';
import { todayKyiv } from '../ui/dates.ts';
import { HELP, MENU, UNKNOWN_MESSAGE, NO_CHART_DATA } from '../ui/strings.ts';
import { VIEWS } from '../views.ts';
import type { View } from '../views.ts';
import type { BotDeps } from './deps.ts';
import { dashboardKeyboard, menuKeyboard } from './keyboards.ts';
import { renderView } from './screens/index.ts';
import { replyCharts, replyHtml } from './send.ts';

/** Sends a dashboard for today with its inline keyboard. */
function dashboard(view: View, { api }: BotDeps) {
  return async (ctx: Context) => {
    await ctx.replyWithChatAction('typing');
    const today = todayKyiv();
    const text = await renderView(view, api, today);
    await replyHtml(ctx, text, dashboardKeyboard(view, today, today));
  };
}

/** Sends all four charts of the week as one album. */
function week({ reports }: BotDeps) {
  return async (ctx: Context) => {
    await ctx.replyWithChatAction('upload_photo');
    const today = todayKyiv();
    const images = (await Promise.all(VIEWS.map((view) => reports[view](today)))).filter(
      (image) => image != null,
    );
    if (images.length === 0) {
      await ctx.reply(NO_CHART_DATA);
      return;
    }
    await replyCharts(ctx, images);
  };
}

/** Slash commands and the matching buttons of the persistent menu keyboard. */
export function registerCommands(bot: Bot, deps: BotDeps): void {
  const help = (ctx: Context) => replyHtml(ctx, HELP, menuKeyboard());

  bot.command(['start', 'help'], help);

  const routes: [command: string, label: string, handler: (ctx: Context) => Promise<unknown>][] = [
    ['today', MENU.today, dashboard('day', deps)],
    ['sleep', MENU.sleep, dashboard('sleep', deps)],
    ['hrv', MENU.hrv, dashboard('hrv', deps)],
    ['activities', MENU.activities, dashboard('act', deps)],
    ['week', MENU.week, week(deps)],
  ];
  for (const [command, label, handler] of routes) {
    bot.command(command, handler);
    bot.hears(label, handler);
  }

  bot.on('message:text', (ctx) => ctx.reply(UNKNOWN_MESSAGE));
}
