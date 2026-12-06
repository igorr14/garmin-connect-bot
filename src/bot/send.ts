import { GrammyError, InputFile, InputMediaBuilder } from 'grammy';
import type { Context, InlineKeyboard, Keyboard } from 'grammy';
import type { ChartImage } from '../reports/index.ts';

const HTML = { parse_mode: 'HTML' } as const;
const NO_PREVIEW = { link_preview_options: { is_disabled: true } } as const;
const PRIVATE = { protect_content: true } as const;

export function replyHtml(ctx: Context, text: string, keyboard?: InlineKeyboard | Keyboard) {
  return ctx.reply(text, { ...HTML, ...NO_PREVIEW, ...PRIVATE, reply_markup: keyboard });
}

/** Edits the message the pressed button belongs to; a refresh with nothing new is not an error. */
export async function editHtml(ctx: Context, text: string, keyboard: InlineKeyboard): Promise<void> {
  try {
    await ctx.editMessageText(text, { ...HTML, ...NO_PREVIEW, reply_markup: keyboard });
  } catch (err) {
    const unchanged = err instanceof GrammyError && err.description.includes('message is not modified');
    if (!unchanged) throw err;
  }
}

export function replyChart(ctx: Context, image: ChartImage) {
  return ctx.replyWithPhoto(new InputFile(image.png, 'chart.png'), { caption: image.caption, ...HTML, ...PRIVATE });
}

export function replyCharts(ctx: Context, images: ChartImage[]) {
  return ctx.replyWithMediaGroup(
    images.map((image, i) =>
      InputMediaBuilder.photo(new InputFile(image.png, `chart-${i + 1}.png`), {
        caption: image.caption,
        ...HTML,
      }),
    ), PRIVATE,
  );
}

/** Explicit download by the owner; unlike dashboards this document is intended to be saved. */
export function replyCsv(ctx: Context, csv: string, date: string) {
  return ctx.replyWithDocument(new InputFile(Buffer.from(csv), `garmin-pulse-${date}.csv`), {
    caption: '📥 Дані за 7 днів. Порожня клітинка — немає виміру або дані недоступні.',
  });
}
