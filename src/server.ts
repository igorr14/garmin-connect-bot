import express from 'express';
import type { Express } from 'express';
import { webhookCallback } from 'grammy';
import type { Bot } from 'grammy';
import type { Config } from './config.ts';

/** If a handler is still running after this long, answer Telegram anyway so it doesn't retry */
const WEBHOOK_TIMEOUT_MS = 10_000;

export function createServer(bot: Bot, config: Config): Express {
  const app = express();
  app.use(express.json());

  // Health check route for hosting providers
  app.get('/health', (_req, res) => {
    res.status(200).send('OK');
  });

  // grammY rejects requests whose secret header doesn't match
  app.post(
    '/telegram/webhook',
    webhookCallback(bot, 'express', {
      secretToken: config.telegram.webhookSecret,
      timeoutMilliseconds: WEBHOOK_TIMEOUT_MS,
      onTimeout: 'return',
    }),
  );

  return app;
}
