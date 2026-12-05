import 'dotenv/config';
import express from 'express';
import { garminGet, getLocalDateString } from './garmin.js';

const app = express();
app.use(express.json());

const TELEGRAM_API = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`;
const ALLOWED_USER = Number(process.env.ALLOWED_TELEGRAM_USER_ID);

async function sendTelegramMessage(chatId, text) {
  await fetch(`${TELEGRAM_API}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
    }),
  });
}

// Health check route for hosting providers
app.get('/health', (_req, res) => res.status(200).send('OK'));

// Telegram webhook endpoint
app.post('/telegram/webhook', async (req, res) => {
  // 1. Verify secret token header from Telegram
  const secretHeader = req.headers['x-telegram-bot-api-secret-token'];
  if (secretHeader !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return res.sendStatus(401);
  }

  // Acknowledge Telegram immediately so it doesn't retry
  res.sendStatus(200);

  const message = req.body?.message;
  if (!message?.text) return;

  const chatId = message.chat.id;
  const userId = message.from?.id;

  // 2. Lock bot strictly to your own Telegram account
  if (userId !== ALLOWED_USER) {
    await sendTelegramMessage(chatId, 'Unauthorized user.');
    return;
  }

  const command = message.text.trim().split(' ')[0].toLowerCase();
  const today = getLocalDateString(0);

  try {
    if (command === '/start' || command === '/help') {
      await sendTelegramMessage(
        chatId,
        [
          '<b>Garmin Personal Bot</b>',
          '/today — Steps, resting HR, stress & Body Battery',
          '/sleep — Last night’s sleep score & duration',
          '/hrv — Overnight HRV status & average',
          '/activities — Last 5 recorded workouts',
        ].join('\n')
      );
    } else if (command === '/today') {
      const summaries = await garminGet(
        `/usersummary-service/v2/dailysummaries?startDate=${today}&endDate=${today}`
      );
      // Response is { data: [summary, ...] }, one entry per day in the range
      const s = summaries?.data?.[0];
      if (!s) {
        await sendTelegramMessage(chatId, `No summary synced yet for ${today}.`);
        return;
      }
      await sendTelegramMessage(
        chatId,
        [
          `<b>Daily Summary (${today})</b>`,
          `• Steps: <b>${s.movement?.steps?.value ?? 'N/A'}</b> / ${s.movement?.steps?.goal ?? '-'}`,
          `• Resting HR: <b>${s.heartRate?.restingValue ?? 'N/A'} bpm</b>`,
          `• Avg Stress: <b>${s.stress?.avgLevel ?? 'N/A'}</b>`,
          `• Body Battery: <b>${s.bodyBattery?.minValue ?? '-'} – ${s.bodyBattery?.maxValue ?? '-'}</b>`,
        ].join('\n')
      );
    } else if (command === '/sleep') {
      const sleep = await garminGet(`/sleep-service/sleep/dailySleep?date=${today}`);
      // Days without sleep data come back with every field set to null
      if (!sleep?.calendarDate) {
        await sendTelegramMessage(chatId, `No sleep data found for ${today}.`);
        return;
      }
      const hours = sleep.sleepTimeSeconds ? (sleep.sleepTimeSeconds / 3600).toFixed(1) : 'N/A';
      const score = sleep.sleepScores?.overall?.value ?? 'N/A';
      await sendTelegramMessage(
        chatId,
        [
          `<b>Sleep (${today})</b>`,
          `• Score: <b>${score}</b>`,
          `• Duration: <b>${hours} hrs</b>`,
        ].join('\n')
      );
    } else if (command === '/hrv') {
      const hrv = await garminGet(`/hrv-service/hrv/${today}`);
      const sum = hrv?.hrvSummary;
      if (!sum) {
        await sendTelegramMessage(chatId, `No HRV data found for ${today}.`);
        return;
      }
      await sendTelegramMessage(
        chatId,
        [
          `<b>HRV (${today})</b>`,
          `• Last Night Avg: <b>${sum.lastNightAvg ?? 'N/A'} ms</b>`,
          `• Weekly Avg: <b>${sum.weeklyAvg ?? 'N/A'} ms</b>`,
          `• Status: <b>${sum.status ?? 'N/A'}</b>`,
        ].join('\n')
      );
    } else if (command === '/activities') {
      const list = await garminGet(
        `/activitylist-service/activities/search/activities?start=0&limit=5`
      );
      if (!Array.isArray(list) || list.length === 0) {
        await sendTelegramMessage(chatId, 'No recent activities found.');
        return;
      }
      const lines = list.map((a) => {
        const mins = a.duration ? Math.round(a.duration / 60) : 0;
        const km = a.distance ? ` • ${(a.distance / 1000).toFixed(2)} km` : '';
        return `• <b>${a.activityName}</b> (${mins} min${km}) — ${a.startTimeLocal?.slice(0, 10)}`;
      });
      await sendTelegramMessage(chatId, `<b>Recent Activities</b>\n${lines.join('\n')}`);
    } else {
      await sendTelegramMessage(chatId, 'Unknown command. Send /help to see options.');
    }
  } catch (err) {
    console.error(err);
    await sendTelegramMessage(chatId, `⚠️ Error fetching Garmin data: ${err.message}`);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  // Automatically register webhook on startup if PUBLIC_URL is set
  if (process.env.PUBLIC_URL) {
    try {
      const webhookUrl = `${process.env.PUBLIC_URL}/telegram/webhook`;
      const res = await fetch(`${TELEGRAM_API}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: webhookUrl,
          secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
        }),
      });
      console.log('Telegram setWebhook:', await res.json());
    } catch (err) {
      console.error('Failed to register Telegram webhook:', err.message);
    }
  }
});
