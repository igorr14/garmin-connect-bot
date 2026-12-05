import type { Bot } from 'grammy';
import { BUILDING_CHART, EXPIRED_BUTTON, NO_CHART_DATA } from '../ui/strings.ts';
import { todayKyiv } from '../ui/dates.ts';
import { decodeCallback } from './callbackData.ts';
import type { BotDeps } from './deps.ts';
import { dashboardKeyboard } from './keyboards.ts';
import { renderView } from './screens/index.ts';
import { editHtml, replyChart } from './send.ts';

/** Handles the inline buttons: switching views and days, refreshing, and sending charts. */
export function registerCallbacks(bot: Bot, { api, reports }: BotDeps): void {
  bot.on('callback_query:data', async (ctx) => {
    const action = decodeCallback(ctx.callbackQuery.data);
    if (!action) {
      await ctx.answerCallbackQuery({ text: EXPIRED_BUTTON, show_alert: true });
      return;
    }

    if (action.type === 'view') {
      const text = await renderView(action.view, api, action.date);
      const today = todayKyiv();
      await editHtml(ctx, text, dashboardKeyboard(action.view, action.date, today));
      await ctx.answerCallbackQuery();
      return;
    }

    // Charts take a few seconds: acknowledge the tap right away
    await ctx.answerCallbackQuery({ text: BUILDING_CHART });
    await ctx.replyWithChatAction('upload_photo');
    const image = await reports[action.view](action.date);
    if (!image) {
      await ctx.reply(NO_CHART_DATA);
      return;
    }
    await replyChart(ctx, image);
  });
}
