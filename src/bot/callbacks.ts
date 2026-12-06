import type { Bot } from 'grammy';
import { BUILDING_CHART, BUILDING_CSV, EXPIRED_BUTTON, NO_CHART_DATA } from '../ui/strings.ts';
import { addDays, todayKyiv } from '../ui/dates.ts';
import { decodeCallback } from './callbackData.ts';
import type { ScreenAction } from './callbackData.ts';
import { exportWeek, sendAlbum } from './deliverReports.ts';
import type { BotDeps } from './deps.ts';
import { acknowledge } from './errors.ts';
import { buildDashboard } from './screens/router.ts';
import { editHtml, replyChart } from './send.ts';

interface Edits {
  latest: symbol;
  active: number;
  pending: Promise<void>;
}

export function registerCallbacks(bot: Bot, deps: BotDeps): void {
  const edits = new Map<string, Edits>();
  bot.on('callback_query:data', async (ctx) => {
    const action = decodeCallback(ctx.callbackQuery.data);
    const now = deps.now?.() ?? new Date();
    const today = todayKyiv(now);
    const closedWeek = action?.type === 'week' || action?.type === 'export' || action?.type === 'album'
      || (action?.type === 'refresh' && action.view === 'week');
    if (!action || action.date > (closedWeek ? addDays(today, -1) : today) || !ctx.chat || !ctx.msgId) {
      await acknowledge(ctx, { text: EXPIRED_BUTTON, show_alert: true });
      return;
    }

    if (action.type === 'chart' || action.type === 'album' || action.type === 'export') {
      await acknowledge(ctx, { text: action.type === 'export' ? BUILDING_CSV : BUILDING_CHART });
      if (action.type === 'album') return sendAlbum(ctx, deps.reports, action.date);
      if (action.type === 'export') return exportWeek(ctx, deps.api, action.date);
      if (action.type === 'chart') {
        await ctx.replyWithChatAction('upload_photo');
        const image = await deps.reports[action.view](action.date);
        if (image) await replyChart(ctx, image);
        else await ctx.reply(NO_CHART_DATA);
      }
      return;
    }

    const key = `${ctx.chat.id}:${ctx.msgId}`;
    const intent = Symbol();
    const state = edits.get(key) ?? { latest: intent, active: 0, pending: Promise.resolve() };
    state.latest = intent;
    state.active++;
    edits.set(key, state);
    try {
      await acknowledge(ctx);
      const refreshing = action.type === 'refresh';
      const target: ScreenAction = refreshing
        ? action.view === 'pulse' || action.view === 'week'
          ? { type: action.view, date: action.date }
          : { type: 'view', view: action.view, date: action.date }
        : action;
      const api = refreshing ? deps.freshApi ?? deps.api : deps.api;
      const { text, keyboard } = await buildDashboard(target, api, now);
      // A slower, older tap must not undo the owner's newer choice.
      const edit = state.pending.then(async () => {
        if (state.latest === intent) await editHtml(ctx, text, keyboard);
      });
      state.pending = edit.catch(() => {});
      await edit;
    } catch (error) {
      if (state.latest === intent) throw error;
    } finally {
      state.active--;
      if (!state.active) edits.delete(key);
    }
  });
}
