import type { Context } from 'grammy';
import type { GarminApi } from '../garmin/api.ts';
import { available, loadExportPeriod, weekCsv } from '../insights/data.ts';
import { NO_CHART_DATA, PARTIAL_CHARTS } from '../ui/strings.ts';
import { VIEWS } from '../views.ts';
import type { BotDeps } from './deps.ts';
import { replyChart, replyCharts, replyCsv } from './send.ts';

export async function sendAlbum(ctx: Context, reports: BotDeps['reports'], date: string): Promise<void> {
  await ctx.replyWithChatAction('upload_photo');
  const results = await Promise.all(VIEWS.map((view) => available(() => reports[view](date))));
  const images = results.flatMap((result) => result.ok && result.value ? [result.value] : []);
  const failed = results.some((result) => !result.ok);
  if (images.length === 0) {
    if (failed) throw new Error('Chart feeds unavailable');
    await ctx.reply(NO_CHART_DATA);
    return;
  }
  const [first, ...rest] = images;
  if (first && rest.length === 0) await replyChart(ctx, first);
  else await replyCharts(ctx, images);
  if (failed) await ctx.reply(PARTIAL_CHARTS);
}

export async function exportWeek(ctx: Context, api: GarminApi, date: string): Promise<void> {
  await ctx.replyWithChatAction('upload_document');
  const { days, failed } = await loadExportPeriod(api, date);
  if (!days.some((day) => day.steps != null || day.sleepSeconds != null || day.sleepScore != null || day.hrv != null || day.workouts != null)) {
    if (Object.values(failed).some(Boolean)) throw new Error('Export feeds unavailable');
    await ctx.reply('Немає даних для експорту.');
    return;
  }
  await replyCsv(ctx, weekCsv(days), date);
}
