import { CHART_HEIGHT, CHART_WIDTH, COLORS } from './theme.ts';
import { line, num, rect, text } from './svg.ts';

export interface Plot {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ValueScale {
  min: number;
  max: number;
  ticks: number[];
  /** Maps a value to its y coordinate */
  y(value: number): number;
}

export interface XLabel {
  /** Weekday, e.g. "Сб" */
  top: string;
  /** Day of the month, e.g. "5" */
  bottom: string;
}

export function createPlot(hasLegend: boolean): Plot {
  const left = 56;
  const right = CHART_WIDTH - 16;
  const top = hasLegend ? 96 : 80;
  const bottom = CHART_HEIGHT - 44;
  return { left, right, top, bottom, width: right - left, height: bottom - top };
}

function niceStep(raw: number): number {
  const exponent = Math.floor(Math.log10(raw));
  const fraction = raw / 10 ** exponent;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * 10 ** exponent;
}

/** Axis range and ticks that land on round numbers. */
export function createScale(plot: Plot, min: number, max: number, targetTicks = 4, minStep = 0): ValueScale {
  const span = max > min ? max - min : Math.max(Math.abs(max), 1);
  const step = Math.max(niceStep(span / targetTicks), minStep);
  const lo = Math.floor(min / step) * step;
  const hi = Math.max(Math.ceil(max / step) * step, lo + step);

  const ticks: number[] = [];
  for (let tick = lo; tick <= hi + step / 1000; tick += step) ticks.push(Number(tick.toFixed(10)));

  return {
    min: lo,
    max: hi,
    ticks,
    y: (value) => plot.bottom - ((value - lo) / (hi - lo)) * plot.height,
  };
}

/** Hairline gridlines with tick labels; the zero/lowest line doubles as the baseline. */
export function yAxis(plot: Plot, scale: ValueScale, formatTick: (value: number) => string): string {
  return scale.ticks
    .map((tick, i) => {
      const y = scale.y(tick);
      const stroke = i === 0 ? COLORS.baseline : COLORS.grid;
      return (
        line(plot.left, y, plot.right, y, stroke) +
        text(plot.left - 8, y + 4, formatTick(tick), { size: 11, anchor: 'end' })
      );
    })
    .join('');
}

/** Center x of each of `count` equal slots across the plot. */
export function slotCenters(plot: Plot, count: number): number[] {
  const slot = plot.width / count;
  return Array.from({ length: count }, (_, i) => num(plot.left + slot * (i + 0.5)));
}

export function plotSurface(plot: Plot, centers: number[], selected: number, accent: string): string {
  const base = rect(plot.left, plot.top - 8, plot.width, plot.height + 14, COLORS.plot, 8);
  const center = centers[selected];
  if (center == null) return base;
  const width = plot.width / centers.length - 8;
  return base + rect(center - width / 2, plot.top - 8, width, plot.height + 48, accent, 8, 0.09);
}

/** Two-line x labels (weekday over day number); the selected slot is emphasized. */
export function xLabels(plot: Plot, centers: number[], labels: XLabel[], highlightIndex: number): string {
  return labels
    .map((label, i) => {
      const selected = i === highlightIndex;
      const options = {
        size: 11,
        anchor: 'middle' as const,
        weight: selected ? (600 as const) : (400 as const),
        fill: selected ? COLORS.ink : COLORS.inkMuted,
      };
      const x = centers[i] ?? 0;
      return text(x, plot.bottom + 18, label.top, options) + text(x, plot.bottom + 33, label.bottom, options);
    })
    .join('');
}
