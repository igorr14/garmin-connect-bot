import type { Bot } from 'grammy';
import { createBot } from './bot/bot.ts';
import { loadConfig } from './config.ts';
import type { Config } from './config.ts';
import { createGarminApi } from './garmin/api.ts';
import { createGarminClient } from './garmin/client.ts';
import { createReports } from './reports/index.ts';
import { createServer } from './server.ts';
import { BOT_COMMANDS } from './ui/strings.ts';

/** Publishes the command menu and, if PUBLIC_URL is set, points Telegram's webhook at this server. */
async function registerWithTelegram(bot: Bot, config: Config): Promise<void> {
  await bot.api.setMyCommands(BOT_COMMANDS);
  console.log('Telegram command menu registered');

  if (config.publicUrl) {
    const url = `${config.publicUrl}/telegram/webhook`;
    await bot.api.setWebhook(url, {
      secret_token: config.telegram.webhookSecret,
      allowed_updates: ['message', 'callback_query'],
    });
    console.log(`Telegram webhook set to ${url}`);
  }
}

const config = loadConfig();
const api = createGarminApi(createGarminClient(config.garmin));
const bot = createBot(config, { api, reports: createReports(api) });
await bot.init();

createServer(bot, config).listen(config.port, () => {
  console.log(`Server running on port ${config.port}`);
  registerWithTelegram(bot, config).catch((err) => {
    console.error('Failed to register with Telegram:', err.message);
  });
});
