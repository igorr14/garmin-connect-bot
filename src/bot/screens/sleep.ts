import { formatGarminLocalClock } from '../../ui/dates.ts';
import { formatDuration, formatInt, formatPercent, progressBar } from '../../ui/format.ts';
import { SLEEP_QUALIFIERS } from '../../ui/strings.ts';
import { emptyScreen, header, quote } from './shared.ts';
import type { Screen } from './types.ts';

const TITLE = 'Сон';

export const renderSleep: Screen = async (api, date) => {
  const sleep = await api.sleep(date);
  if (!sleep) return emptyScreen('😴', TITLE, date);

  const score = sleep.sleepScores?.overall;
  const qualifier = score?.qualifierKey ? SLEEP_QUALIFIERS[score.qualifierKey] : undefined;
  const summary = [
    `⭐ Оцінка — <b>${formatInt(score?.value)}</b>${qualifier ? ` · ${qualifier}` : ''}`,
    `⏱ Тривалість — <b>${formatDuration(sleep.sleepTimeSeconds)}</b>`,
  ];
  if (sleep.sleepStartTimestampLocal != null && sleep.sleepEndTimestampLocal != null) {
    summary.push(
      `🛏 ${formatGarminLocalClock(sleep.sleepStartTimestampLocal)} → ${formatGarminLocalClock(sleep.sleepEndTimestampLocal)}`,
    );
  }

  const total = sleep.sleepTimeSeconds ?? 0;
  const stage = (emoji: string, name: string, seconds: number | null) => {
    const share = total > 0 && seconds != null ? seconds / total : null;
    const bar = share == null ? '' : `${progressBar(share)} ${formatPercent(share)} · `;
    return `${emoji} ${name}\n${bar}<b>${formatDuration(seconds)}</b>`;
  };
  const stages = [
    stage('🌑', 'Глибокий', sleep.deepSleepSeconds),
    stage('🌓', 'Легкий', sleep.lightSleepSeconds),
    stage('💭', 'REM', sleep.remSleepSeconds),
    `☀️ Неспання — <b>${formatDuration(sleep.awakeSleepSeconds)}</b>`,
  ];

  const vitals = [
    sleep.avgHeartRate != null && `❤️ ${Math.round(sleep.avgHeartRate)} уд/хв`,
    sleep.averageRespirationValue != null && `🫁 ${Math.round(sleep.averageRespirationValue)} вд/хв`,
    sleep.avgSleepStress != null && `😌 стрес ${Math.round(sleep.avgSleepStress)}`,
  ].filter(Boolean);

  return [
    header('😴', TITLE, date),
    '',
    quote(summary),
    quote(stages),
    ...(vitals.length > 0 ? [`<i>Уві сні:</i> ${vitals.join(' · ')}`] : []),
  ].join('\n');
};
