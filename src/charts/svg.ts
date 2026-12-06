import { CHART_HEIGHT, CHART_WIDTH, COLORS, FONT_FAMILY } from './theme.ts';

/** Rough width of one character at 12px, for laying out text without measuring it */
const AVERAGE_CHAR_WIDTH = 6.6;
/** Header notes are set in the wider secondary style */
const NOTE_CHAR_WIDTH = 7.4;

/** Rounds to 2 decimals so the SVG stays compact and readable */
export const num = (value: number): number => Number(value.toFixed(2));

export function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

interface TextOptions {
  size?: number;
  weight?: 400 | 600;
  fill?: string;
  anchor?: 'start' | 'middle' | 'end';
}

export function text(x: number, y: number, content: string, options: TextOptions = {}): string {
  const { size = 12, weight = 400, fill = COLORS.inkMuted, anchor = 'start' } = options;
  return (
    `<text x="${num(x)}" y="${num(y)}" font-family="${FONT_FAMILY}" font-size="${size}" ` +
    `font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escapeXml(content)}</text>`
  );
}

export function line(x1: number, y1: number, x2: number, y2: number, stroke: string): string {
  return `<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="${stroke}" stroke-width="1"/>`;
}

/** A bar with a rounded data end (top) and a square baseline end (bottom). */
export function barPath(x: number, y: number, width: number, height: number, radius = 4): string {
  const r = Math.max(0, Math.min(radius, height, width / 2));
  const [x0, x1, bottom] = [num(x), num(x + width), num(y + height)];
  if (r === 0) return `M${x0},${bottom}V${num(y)}H${x1}V${bottom}Z`;
  const top = num(y);
  return (
    `M${x0},${bottom}V${num(y + r)}Q${x0},${top} ${num(x + r)},${top}` +
    `H${num(x + width - r)}Q${x1},${top} ${x1},${num(y + r)}V${bottom}Z`
  );
}

export function rect(
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  radius = 0,
  opacity = 1,
): string {
  return `<rect x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(height)}" rx="${radius}" fill="${fill}" fill-opacity="${opacity}"/>`;
}

export function path(d: string, fill: string): string {
  return `<path d="${d}" fill="${fill}"/>`;
}

/** The dark card every chart is drawn on, with the title block at the top. */
export function card(title: string, subtitle: string, body: string, accent = COLORS.accent): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}">` +
    rect(0, 0, CHART_WIDTH, CHART_HEIGHT, COLORS.surface, 16) +
    rect(0, 12, 4, 52, accent, 2) +
    rect(CHART_WIDTH - 116, 13, 96, 23, COLORS.baseline, 11, 0.33) +
    text(CHART_WIDTH - 68, 28, 'GARMIN PULSE', { anchor: 'middle', size: 9, weight: 600, fill: accent }) +
    text(20, 33, title, { size: 21, weight: 600, fill: COLORS.ink }) +
    text(20, 52, subtitle, { size: 12, fill: COLORS.inkMuted }) +
    body +
    '</svg>'
  );
}

/**
 * A small key on the right of the subtitle row naming a reference line or shaded band.
 * It lives in the header so it can never collide with the data.
 */
export function headerNote(label: string, sample: 'line' | 'band', accent = COLORS.accent): string {
  const right = CHART_WIDTH - 20;
  const sampleX = right - label.length * NOTE_CHAR_WIDTH - 10 - 14;
  const shape =
    sample === 'line'
      ? line(sampleX, 48, sampleX + 14, 48, COLORS.inkSecondary)
      : rect(sampleX, 43, 14, 10, accent, 3, 0.35);
  return shape + text(right, 52, label, { anchor: 'end', fill: COLORS.inkSecondary });
}

export interface LegendItem {
  name: string;
  color: string;
}

/** A row of color swatches with names, starting at the left edge of the title. */
export function legend(items: LegendItem[], baselineY: number): string {
  let x = 20;
  let out = '';
  for (const item of items) {
    out += rect(x, baselineY - 9, 10, 10, item.color, 3);
    out += text(x + 16, baselineY, item.name, { fill: COLORS.inkSecondary });
    x += 16 + item.name.length * AVERAGE_CHAR_WIDTH + 18;
  }
  return out;
}
