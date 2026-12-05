import type { Context, MiddlewareFn } from 'grammy';
import { UNAUTHORIZED } from '../ui/strings.ts';

/** Lets only one Telegram account through; everyone else gets a refusal. */
export function allowOnly(userId: number): MiddlewareFn<Context> {
  return async (ctx, next) => {
    if (ctx.from?.id === userId) return next();

    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery({ text: UNAUTHORIZED, show_alert: true });
    } else if (ctx.chat?.type === 'private') {
      await ctx.reply(UNAUTHORIZED);
    }
  };
}
