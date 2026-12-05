// Chart colors, all from the validated dark palette: charts are drawn on their own
// dark card, so they look the same in light and dark Telegram themes.

export const COLORS = {
  surface: '#1a1a19',
  ink: '#ffffff',
  inkSecondary: '#c3c2b7',
  inkMuted: '#898781',
  grid: '#2c2c2a',
  baseline: '#383835',
  /** Categorical slot 1 (blue), the one series color of single-series charts */
  accent: '#3987e5',
};

/** Ordinal blue ramp, ordered by sleep depth: the deeper the stage, the darker the step. */
export const SLEEP_STAGE_COLORS = {
  deep: '#184f95',
  light: '#2a78d6',
  rem: '#6da7ec',
  awake: '#b7d3f6',
};

export const FONT_FAMILY = 'Inter';

export const CHART_WIDTH = 480;
export const CHART_HEIGHT = 300;
