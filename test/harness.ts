import { Bot } from 'grammy';
import type { Update } from 'grammy/types';
import { createBot } from '../src/bot/bot.ts';
import type { BotDeps } from '../src/bot/deps.ts';
import { createReports } from '../src/reports/index.ts';
import { stubApi } from './fixtures.ts';

export const ALLOWED = 42;
export const NOW = '2026-12-06T06:00:00Z';

export interface ApiCall {
  method: string;
  payload: Record<string, unknown>;
}

/** The real bot with its handlers, but Telegram's HTTP API replaced by a recorder. */
export async function setup(api = stubApi(), overrides: Partial<BotDeps> = {}) {
  const bot: Bot = createBot(
    {
      port: 0,
      publicUrl: undefined,
      telegram: { botToken: '1:test', webhookSecret: 's', allowedUserId: ALLOWED },
      garmin: { kind: 'direct', apiKey: 'k' },
    },
    { api, reports: createReports(api), now: () => new Date(NOW), ...overrides },
  );
  const calls: ApiCall[] = [];
  bot.api.config.use(async (_prev, method, payload) => {
    calls.push({ method, payload: payload as Record<string, unknown> });
    const result =
      method === 'getMe'
        ? { id: 1, is_bot: true, first_name: 'T', username: 't' }
        : { message_id: 1, chat: { id: ALLOWED }, date: 0 };
    return { ok: true, result } as never;
  });

  const from = (id: number) => ({ id, is_bot: false, first_name: 'U' });
  const chat = (group: boolean) => group
    ? { id: -100, type: 'group' as const, title: 'Training group' }
    : { id: ALLOWED, type: 'private' as const, first_name: 'U' };
  const message = (text: string, userId = ALLOWED, group = false): Update => ({
    update_id: 1,
    message: {
      message_id: 1,
      date: 0,
      chat: chat(group),
      from: from(userId),
      text,
      ...(text.startsWith('/') ? { entities: [{ type: 'bot_command' as const, offset: 0, length: text.split(' ')[0]?.length ?? 0 }] } : {}),
    },
  });
  const press = (data: string, userId = ALLOWED, group = false): Update => ({
    update_id: 2,
    callback_query: {
      id: 'cb',
      from: from(userId),
      chat_instance: 'x',
      data,
      message: { message_id: 7, date: 0, chat: chat(group) },
    },
  });
  const sent = (method: string) => calls.filter((c) => c.method === method);
  await bot.init();
  return { bot, calls, message, press, sent };
}
