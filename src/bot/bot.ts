import { Bot } from 'grammy';
import type { Config } from '../config.ts';
import { allowOnly } from './auth.ts';
import { registerCallbacks } from './callbacks.ts';
import { registerCommands } from './commands.ts';
import type { BotDeps } from './deps.ts';
import { reportErrors } from './errors.ts';

export function createBot(config: Config, deps: BotDeps): Bot {
  const bot = new Bot(config.telegram.botToken);

  bot.use(reportErrors());
  bot.use(allowOnly(config.telegram.allowedUserId));
  registerCommands(bot, deps);
  registerCallbacks(bot, deps);

  return bot;
}
