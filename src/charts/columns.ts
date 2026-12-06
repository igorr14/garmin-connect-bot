import { createPlot, createScale, plotSurface, slotCenters, xLabels, yAxis } from './plot.ts';
import type { XLabel } from './plot.ts';
import { barPath, card, headerNote, line, path, rect, text } from './svg.ts';
import { COLORS } from './theme.ts';

export interface ColumnChartSpec {
  title: string;
  subtitle: string;
  labels: XLabel[];
  /** null = no data for that slot */
  values: (number | null)[];
  /** The slot the user is looking at; it gets an emphasized label */
  highlightIndex: number;
  formatValue(value: number): string;
  formatTick(value: number): string;
  /** A horizontal line such as a daily goal */
  reference?: { value: number; label: string };
  accent?: string;
}

const MAX_BAR_WIDTH = 24;

export function columnChartSvg(spec: ColumnChartSpec): string {
  const plot = createPlot(false);
  const known = spec.values.filter((v): v is number => v != null);
  const peak = Math.max(0, spec.reference?.value ?? 0, ...known);
  // 10% headroom keeps the value label above the tallest bar inside the card
  const scale = createScale(plot, 0, peak * 1.1, 4, 1);
  const centers = slotCenters(plot, spec.values.length);
  const barWidth = Math.min(MAX_BAR_WIDTH, (plot.width / spec.values.length) * 0.5);

  // Label the selected slot and the best one; labelling every bar would be noise
  const maxValue = Math.max(...known);
  const labelled = new Set<number>([spec.highlightIndex, spec.values.indexOf(maxValue)]);

  const accent = spec.accent ?? COLORS.accent;
  let body = plotSurface(plot, centers, spec.highlightIndex, accent) + yAxis(plot, scale, spec.formatTick);

  if (spec.reference) {
    const y = scale.y(spec.reference.value);
    body += line(plot.left, y, plot.right, y, COLORS.inkSecondary);
    body += headerNote(spec.reference.label, 'line');
  }

  spec.values.forEach((value, i) => {
    const x = centers[i] ?? 0;
    if (value == null) {
      body += text(x, plot.bottom - 6, '–', { anchor: 'middle' });
      return;
    }
    const top = scale.y(value);
    body += value === 0
      ? rect(x - barWidth / 2, top - 2, barWidth, 2, accent, 1, 0.55)
      : path(barPath(x - barWidth / 2, top, barWidth, plot.bottom - top), accent);
    if (labelled.has(i)) {
      body += text(x, top - 8, spec.formatValue(value), {
        size: 12,
        weight: 600,
        anchor: 'middle',
        fill: COLORS.ink,
      });
    }
  });

  body += xLabels(plot, centers, spec.labels, spec.highlightIndex);
  return card(spec.title, spec.subtitle, body, accent);
}
