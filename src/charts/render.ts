import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { FONT_FAMILY } from './theme.ts';

const FONT_FILES = ['Inter-Regular.ttf', 'Inter-SemiBold.ttf'].map((file) =>
  fileURLToPath(new URL(`../../assets/fonts/${file}`, import.meta.url)),
);
/** The SVG is drawn at 480px wide; render 3x so it stays sharp on phone screens */
const OUTPUT_WIDTH = 1440;

/** Rasterizes a chart SVG to PNG using the bundled font (the host may have none). */
export function renderPng(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: FONT_FAMILY },
    fitTo: { mode: 'width', value: OUTPUT_WIDTH },
  });
  return resvg.render().asPng();
}
