const integer = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('uk-UA', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const twoDecimals = new Intl.NumberFormat('uk-UA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const NO_VALUE = '—';

/** "12 174" (non-breaking space as the thousands separator) */
export function formatInt(value: number | null | undefined): string {
  return value == null ? NO_VALUE : integer.format(value);
}

/** "5,8" */
export function formatDecimal(value: number | null | undefined, digits: 1 | 2 = 1): string {
  if (value == null) return NO_VALUE;
  return (digits === 1 ? oneDecimal : twoDecimals).format(value);
}

/** "5 год 50 хв", "17 хв", "2 год" */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return NO_VALUE;
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} хв`;
  return minutes === 0 ? `${hours} год` : `${hours} год ${minutes} хв`;
}

/** "9,8 км" from meters */
export function formatKm(meters: number | null | undefined, digits: 1 | 2 = 1): string {
  return meters == null ? NO_VALUE : `${formatDecimal(meters / 1000, digits)} км`;
}

/** "▰▰▰▰▱▱▱▱▱▱"; the fill is capped at 100% */
export function progressBar(ratio: number, width = 10): string {
  const filled = Math.round(Math.min(Math.max(ratio, 0), 1) * width);
  return '▰'.repeat(filled) + '▱'.repeat(width - filled);
}

export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}
