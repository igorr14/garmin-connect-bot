import { GrammyError, HttpError } from 'grammy';
import type { Context, MiddlewareFn } from 'grammy';
import { GarminError } from '../garmin/client.ts';
import { REQUEST_FAILED, GARMIN_FAILED } from '../ui/strings.ts';

const answered = new WeakSet<Context>();

export async function acknowledge(ctx: Context, options?: Parameters<Context['answerCallbackQuery']>[0]): Promise<void> {
  await ctx.answerCallbackQuery(options);
  answered.add(ctx);
}

/** Never log raw upstream payloads or Telegram request objects with private message text. */
export function errorKind(error: unknown): string {
  if (error instanceof GarminError) {
    return `Garmin ${error.status === 0 ? 'transport error' : error.status < 300 ? 'invalid response' : error.status}`;
  }
  if (error instanceof GrammyError) return `Telegram ${error.error_code}`;
  if (error instanceof HttpError) return 'Telegram transport error';
  return 'Unexpected error';
}

async function notifyUser(ctx: Context, error: unknown): Promise<void> {
  const text = error instanceof GarminError ? GARMIN_FAILED : REQUEST_FAILED;
  if (ctx.callbackQuery && !answered.has(ctx)) {
    try {
      await acknowledge(ctx, { text, show_alert: true });
      return;
    } catch {
      // A callback can expire while Garmin is loading.
    }
  }
  if (ctx.chat?.type === 'private') await ctx.reply(text);
}

/** Webhook updates bypass grammY's bot.catch; turn failures into safe user messages here. */
export function reportErrors(): MiddlewareFn<Context> {
  return async (ctx, next) => {
    try {
      await next();
    } catch (error) {
      console.error('Bot update failed:', errorKind(error));
      try {
        await notifyUser(ctx, error);
      } catch (notifyError) {
        console.error('Could not notify user:', errorKind(notifyError));
      }
    }
  };
}
