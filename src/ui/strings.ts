// Shared Ukrainian copy; screen-specific text lives with each screen.

export const BOT_COMMANDS = [
  { command: 'pulse', description: '⚡ Усі головні показники дня на одному екрані' },
  { command: 'today', description: '📊 Підсумок дня: кроки, пульс, стрес, Body Battery' },
  { command: 'sleep', description: '😴 Сон: оцінка, тривалість, фази' },
  { command: 'hrv', description: '💓 Варіабельність серцевого ритму' },
  { command: 'activities', description: '🏃 Журнал тренувань і деталі' },
  { command: 'week', description: '📈 Порівняння тижнів, графіки й CSV' },
  { command: 'charts', description: '🖼 Усі графіки за 7 днів' },
  { command: 'date', description: '📅 Відкрити іншу дату' },
  { command: 'help', description: 'ℹ️ Довідка' },
];

/** Labels of the persistent reply keyboard; pressing one sends the label as a message. */
export const MENU = {
  pulse: '⚡ Пульс',
  today: '📊 Сьогодні',
  sleep: '😴 Сон',
  hrv: '💓 HRV',
  activities: '🏃 Тренування',
  week: '📈 Тиждень',
  date: '📅 Дата',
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
  '⚡ <b>Garmin Pulse</b>',
  'Ваші дані з Garmin Connect у приватному чаті.',
  '',
  '⚡ /pulse — рух, сон, HRV і Body Battery за день',
  '📊 /today · 😴 /sleep · 💓 /hrv — докладні показники',
  '🏃 /activities — журнал за 7 днів; натисніть номер тренування',
  '📈 /week — 7 завершених днів проти попередніх 7',
  '🖼 /charts — усі графіки одним запитом',
  '📅 /date 2026-12-05 — перейти до дати',
  '',
  'Перемикайте розділи під повідомленням. «Оновити» повторно запитує Garmin.',
].join('\n');

export const DATE_HELP = '📅 <b>Оберіть дату</b>\nНатисніть кнопку або введіть <code>/date РРРР-ММ-ДД</code> — від 2000 року й не пізніше сьогодні за Києвом.';
export const UNKNOWN_MESSAGE = 'Не розумію 🤔 Скористайтеся кнопками меню або командою /help.';
export const UNAUTHORIZED = '⛔️ Доступ заборонено.';
export const NO_DATA_HINT = 'Даних ще немає. Синхронізуйте годинник із Garmin Connect і натисніть «Оновити».';
export const EXPIRED_BUTTON = 'Кнопка застаріла. Надішліть команду ще раз.';
export const NO_CHART_DATA = 'Немає даних для графіка за цей період.';
export const BUILDING_CHART = 'Будую графік…';
export const BUILDING_CSV = 'Готую CSV…';
export const PARTIAL_CHARTS = '⚠️ Не всі графіки вдалося завантажити. Спробуйте ще раз трохи згодом.';
export const GARMIN_FAILED = '⚠️ Не вдалося отримати дані з Garmin. Спробуйте ще раз трохи згодом.';
export const REQUEST_FAILED = '⚠️ Не вдалося виконати запит. Спробуйте ще раз.';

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
