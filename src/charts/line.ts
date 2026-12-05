import { createPlot, createScale, slotCenters, xLabels, yAxis } from './plot.ts';
import type { XLabel } from './plot.ts';
import { card, headerNote, num, text } from './svg.ts';
import { COLORS } from './theme.ts';

export interface LineChartSpec {
  title: string;
  subtitle: string;
  labels: XLabel[];
  /** null = no data for that slot; the line breaks there */
  values: (number | null)[];
  highlightIndex: number;
  /** A shaded "normal" range */
  band?: { low: number; high: number; label: string };
  formatValue(value: number): string;
  formatTick(value: number): string;
}

const MARKER_RADIUS = 4.5;

export function lineChartSvg(spec: LineChartSpec): string {
  const plot = createPlot(false);
  const known = spec.values.filter((v): v is number => v != null);
  const low = Math.min(...known, spec.band?.low ?? Infinity);
  const high = Math.max(...known, spec.band?.high ?? -Infinity);
  const pad = Math.max((high - low) * 0.1, 1);
  const scale = createScale(plot, low - pad, high + pad);
  const centers = slotCenters(plot, spec.values.length);

  let body = '';

  if (spec.band) {
    const top = scale.y(spec.band.high);
    const bottom = scale.y(spec.band.low);
    body += `<rect x="${plot.left}" y="${num(top)}" width="${plot.width}" height="${num(bottom - top)}" fill="${COLORS.accent}" fill-opacity="0.12"/>`;
    body += headerNote(spec.band.label, 'band');
  }

  body += yAxis(plot, scale, spec.formatTick);

  // Consecutive points form one path; a missing day starts a new one
  let segment: string[] = [];
  const paths: string[] = [];
  spec.values.forEach((value, i) => {
    if (value == null) {
      if (segment.length > 1) paths.push(segment.join(''));
      segment = [];
      return;
    }
    segment.push(`${segment.length === 0 ? 'M' : 'L'}${centers[i]},${num(scale.y(value))}`);
  });
  if (segment.length > 1) paths.push(segment.join(''));
  for (const d of paths) {
    body += `<path d="${d}" fill="none" stroke="${COLORS.accent}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }

  // Markers carry a 2px ring in the surface color so they stay legible over the line
  spec.values.forEach((value, i) => {
    if (value == null) return;
    const [cx, cy] = [centers[i] ?? 0, num(scale.y(value))];
    body += `<circle cx="${cx}" cy="${cy}" r="${MARKER_RADIUS}" fill="${COLORS.accent}" stroke="${COLORS.surface}" stroke-width="2"/>`;
    if (i === spec.highlightIndex) {
      body += text(cx, cy - 12, spec.formatValue(value), {
        size: 12,
        weight: 600,
        anchor: 'middle',
        fill: COLORS.ink,
      });
    }
  });

  body += xLabels(plot, centers, spec.labels, spec.highlightIndex);
  return card(spec.title, spec.subtitle, body);
}
