// All user-facing text of the bot lives here (Ukrainian).

export const BOT_COMMANDS = [
  { command: 'today', description: '📊 Підсумок дня: кроки, пульс, стрес, Body Battery' },
  { command: 'sleep', description: '😴 Сон: оцінка, тривалість, фази' },
  { command: 'hrv', description: '💓 Варіабельність серцевого ритму' },
  { command: 'activities', description: '🏃 Останні тренування' },
  { command: 'week', description: '📈 Графіки за тиждень' },
  { command: 'help', description: 'ℹ️ Довідка' },
];

/** Labels of the persistent reply keyboard; pressing one sends the label as a message. */
export const MENU = {
  today: '📊 Сьогодні',
  sleep: '😴 Сон',
  hrv: '💓 HRV',
  activities: '🏃 Тренування',
  week: '📈 Тиждень',
};

export const TABS = {
  day: 'День',
  sleep: 'Сон',
  hrv: 'HRV',
  act: 'Спорт',
};

export const BUTTONS = {
  today: '📅 Сьогодні',
  refresh: '🔄 Оновити',
  chart: '📈 Графік',
};

export const HELP = [
  '<b>Garmin Connect</b>',
  'Ваші дані з годинника просто в Telegram.',
  '',
  '📊 /today — підсумок дня',
  '😴 /sleep — сон',
  '💓 /hrv — варіабельність серцевого ритму',
  '🏃 /activities — останні тренування',
  '📈 /week — графіки за тиждень',
  '',
  'Під кожним повідомленням є кнопки: перемикайте розділи, гортайте дні й відкривайте графіки.',
].join('\n');

export const UNKNOWN_MESSAGE = 'Не розумію 🤔 Скористайтеся кнопками меню або командою /help.';
export const UNAUTHORIZED = '⛔️ Доступ заборонено.';
export const NO_DATA_HINT = 'Даних ще немає. Синхронізуйте годинник із Garmin Connect і натисніть «Оновити».';
export const EXPIRED_BUTTON = 'Кнопка застаріла. Надішліть команду ще раз.';
export const NO_CHART_DATA = 'Немає даних для графіка за цей період.';
export const BUILDING_CHART = 'Будую графік…';
export const GARMIN_FAILED = '⚠️ Не вдалося отримати дані з Garmin';

export const SLEEP_QUALIFIERS: Record<string, string> = {
  EXCELLENT: 'відмінно',
  GOOD: 'добре',
  FAIR: 'задовільно',
  POOR: 'погано',
};

export const HRV_STATUSES: Record<string, { emoji: string; label: string }> = {
  BALANCED: { emoji: '✅', label: 'Збалансований' },
  UNBALANCED: { emoji: '⚠️', label: 'Незбалансований' },
  LOW: { emoji: '🔻', label: 'Знижений' },
  POOR: { emoji: '🔴', label: 'Поганий' },
};

/** Garmin's stress bands: 0–25 rest, 26–50 low, 51–75 medium, 76–100 high. */
export function stressLabel(level: number): string {
  if (level <= 25) return 'спокій';
  if (level <= 50) return 'низький';
  if (level <= 75) return 'середній';
  return 'високий';
}
