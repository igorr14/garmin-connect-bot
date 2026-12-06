import { formatInt } from '../../ui/format.ts';
import { escapeHtml } from '../../ui/html.ts';
import { HRV_STATUSES } from '../../ui/strings.ts';
import { emptyScreen, header, quote } from './shared.ts';
import type { Screen } from './types.ts';

const TITLE = 'HRV';

export const renderHrv: Screen = async (api, date) => {
  const hrv = await api.hrv(date);
  if (!hrv) return emptyScreen('💓', TITLE, date);

  const known = hrv.status && Object.hasOwn(HRV_STATUSES, hrv.status) ? HRV_STATUSES[hrv.status] : undefined;
  const status = known
    ? `${known.emoji} Статус — <b>${known.label}</b>`
    : `❔ Статус — <b>${hrv.status ? escapeHtml(hrv.status) : '—'}</b>`;

  const { balancedLow: low, balancedUpper: high } = hrv.baseline ?? {};
  const lines = [
    `🌙 Минула ніч — <b>${formatInt(hrv.lastNightAvg)}</b> мс`,
    `📈 Середнє за 7 днів — <b>${formatInt(hrv.weeklyAvg)}</b> мс`,
    status,
  ];
  const details = [];
  if (low != null && high != null) details.push(`🎯 Ваш діапазон Garmin — ${low}–${high} мс`);
  if (hrv.lastNight5MinHigh != null) details.push(`⚡ Пік за 5 хвилин — ${hrv.lastNight5MinHigh} мс`);

  return [
    header('💓', 'Варіабельність серцевого ритму', date),
    '',
    quote(lines),
    ...(details.length > 0 ? [quote(details)] : []),
  ].join('\n');
};
