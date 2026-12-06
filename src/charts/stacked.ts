import { createPlot, createScale, plotSurface, slotCenters, xLabels, yAxis } from './plot.ts';
import type { XLabel } from './plot.ts';
import { barPath, card, legend, path, rect, text } from './svg.ts';
import { ACCENTS, COLORS } from './theme.ts';

export interface StackedSeries {
  name: string;
  color: string;
  /** null = no data for that slot */
  values: (number | null)[];
}

export interface StackedChartSpec {
  title: string;
  subtitle: string;
  labels: XLabel[];
  /** Listed bottom to top */
  series: StackedSeries[];
  highlightIndex: number;
  formatTotal(total: number): string;
  formatTick(value: number): string;
  /** Roughly how many gridlines to aim for */
  targetTicks?: number;
}

const MAX_BAR_WIDTH = 24;
/** Surface-colored gap between touching segments */
const SEGMENT_GAP = 2;

export function stackedChartSvg(spec: StackedChartSpec): string {
  const plot = createPlot(true);
  const slotCount = spec.labels.length;
  const totals = Array.from({ length: slotCount }, (_, i) =>
    spec.series.some((s) => s.values[i] != null)
      ? spec.series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0)
      : null,
  );
  const known = totals.filter((t): t is number => t != null);
  const scale = createScale(plot, 0, Math.max(0, ...known) * 1.1, spec.targetTicks);
  const centers = slotCenters(plot, slotCount);
  const barWidth = Math.min(MAX_BAR_WIDTH, (plot.width / slotCount) * 0.5);
  const labelled = new Set<number>([spec.highlightIndex, totals.indexOf(Math.max(...known))]);

  let body = legend(spec.series, 76) + plotSurface(plot, centers, spec.highlightIndex, ACCENTS.sleep) +
    yAxis(plot, scale, spec.formatTick);

  totals.forEach((total, i) => {
    const x = (centers[i] ?? 0) - barWidth / 2;
    if (total == null) {
      body += text(centers[i] ?? 0, plot.bottom - 6, '–', { anchor: 'middle' });
      return;
    }

    const segments = spec.series
      .map((s) => ({ color: s.color, value: s.values[i] ?? 0 }))
      .filter((s) => s.value > 0);
    let cumulative = 0;
    segments.forEach((segment, segmentIndex) => {
      const bottom = scale.y(cumulative);
      cumulative += segment.value;
      const top = scale.y(cumulative);
      const isTop = segmentIndex === segments.length - 1;
      // Leave a gap above every segment except the last, so neighbours read as separate
      const height = bottom - top - (isTop ? 0 : SEGMENT_GAP);
      if (height <= 0) return;
      body += isTop
        ? path(barPath(x, top, barWidth, height), segment.color)
        : rect(x, bottom - height, barWidth, height, segment.color);
    });

    if (labelled.has(i)) {
      body += text(centers[i] ?? 0, scale.y(total) - 8, spec.formatTotal(total), {
        size: 12,
        weight: 600,
        anchor: 'middle',
        fill: COLORS.ink,
      });
    }
  });

  body += xLabels(plot, centers, spec.labels, spec.highlightIndex);
  return card(spec.title, spec.subtitle, body, ACCENTS.sleep);
}
