import { timingSafeEqual } from 'node:crypto';
import express from 'express';
import type { ErrorRequestHandler, Express } from 'express';
import { webhookCallback } from 'grammy';
import type { Bot } from 'grammy';
import type { Config } from './config.ts';

/** If a handler is still running after this long, answer Telegram anyway so it doesn't retry */
const WEBHOOK_TIMEOUT_MS = 10_000;

export function createServer(bot: Bot, config: Config): Express {
  const app = express();
  app.disable('x-powered-by');
  const secret = Buffer.from(config.telegram.webhookSecret);

  // Health check route for hosting providers
  app.get('/health', (_req, res) => {
    res.status(200).send('OK');
  });

  // grammY rejects requests whose secret header doesn't match
  app.post(
    '/telegram/webhook',
    (req, res, next) => {
      const supplied = Buffer.from(req.get('X-Telegram-Bot-Api-Secret-Token') ?? '');
      if (supplied.length !== secret.length || !timingSafeEqual(supplied, secret)) {
        res.sendStatus(401);
        return;
      }
      next();
    },
    express.json(),
    (req, res, next) => {
      if (!Number.isSafeInteger(req.body?.update_id)) {
        res.sendStatus(400);
        return;
      }
      next();
    },
    webhookCallback(bot, 'express', {
      secretToken: config.telegram.webhookSecret,
      timeoutMilliseconds: WEBHOOK_TIMEOUT_MS,
      onTimeout: 'return',
    }),
  );

  const handleError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error?.status === 400 || error?.status === 413 ? error.status : 500;
    if (status === 500) console.error('Webhook failed');
    res.sendStatus(status);
  };
  app.use(handleError);

  return app;
}
