import type { Bot } from 'grammy';
import { createBot } from './bot/bot.ts';
import { errorKind } from './bot/errors.ts';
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
    console.log('Telegram webhook registered');
  }
}

const config = loadConfig();
const client = createGarminClient(config.garmin);
const api = createGarminApi(client);
const bot = createBot(config, { api, freshApi: createGarminApi(client, true), reports: createReports(api) });
try {
  await bot.init();
} catch (error) {
  console.error('Could not initialize Telegram:', errorKind(error));
  process.exit(1);
}

createServer(bot, config).listen(config.port, () => {
  console.log(`Server running on port ${config.port}`);
  registerWithTelegram(bot, config).catch((error) => {
    console.error('Failed to register with Telegram:', errorKind(error));
  });
});
