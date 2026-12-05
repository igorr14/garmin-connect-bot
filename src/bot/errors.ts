import type { Context, MiddlewareFn } from 'grammy';
import { escapeHtml } from '../ui/html.ts';
import { GARMIN_FAILED } from '../ui/strings.ts';

/** Telegram limits the text of a callback alert to 200 characters */
const ALERT_LIMIT = 190;

/** Tells the user what went wrong; as a pop-up if they pressed a button, else as a message. */
async function notifyUser(ctx: Context, error: unknown): Promise<void> {
  const reason = error instanceof Error ? error.message : String(error);

  if (ctx.callbackQuery) {
    try {
      await ctx.answerCallbackQuery({
        text: `${GARMIN_FAILED}: ${reason}`.slice(0, ALERT_LIMIT),
        show_alert: true,
      });
      return;
    } catch {
      // Already answered (e.g. the chart toast): fall back to a normal message
    }
  }
  await ctx.reply(`${GARMIN_FAILED}\n<code>${escapeHtml(reason)}</code>`, { parse_mode: 'HTML' });
}

/**
 * Outermost middleware: turns any handler failure into a message for the user.
 * grammY's `bot.catch` is not used because webhook updates bypass it: the error
 * would reach Express as a 500 and Telegram would retry the same update forever.
 */
export function reportErrors(): MiddlewareFn<Context> {
  return async (ctx, next) => {
    try {
      await next();
    } catch (error) {
      console.error(error);
      try {
        await notifyUser(ctx, error);
      } catch (notifyError) {
        console.error('Could not report the error to the user:', notifyError);
      }
    }
  };
}
