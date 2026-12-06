import type { Context, MiddlewareFn } from 'grammy';
import { UNAUTHORIZED } from '../ui/strings.ts';

/** Health data may only be shown in the owner's private chat with this bot. */
export function allowOnly(userId: number): MiddlewareFn<Context> {
  return async (ctx, next) => {
    if (ctx.from?.id === userId && ctx.chat?.type === 'private' && ctx.chat.id === userId) return next();

    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery({ text: UNAUTHORIZED, show_alert: true });
    } else if (ctx.chat?.type === 'private') {
      await ctx.reply(UNAUTHORIZED);
    }
  };
}
