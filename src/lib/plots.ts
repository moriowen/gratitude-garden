import type { PlotData, PlotDef, PlotState, Timings } from './types';

export const TILE = 16;
export const MAP_COLS = 20;
export const MAP_ROWS = 17;
export const MAP_W = MAP_COLS * TILE; // 320
export const MAP_H = MAP_ROWS * TILE; // 272

// 6 flower beds. Each bed is 4 cols × 2 rows of flowers (8 flowers per bed).
export const PLOTS: PlotDef[] = [
  { id: 0, name: 'Rose Bed',   color: 'pink',   col: 3,  row: 4  },
  { id: 1, name: 'Marigolds',  color: 'orange', col: 13, row: 4  },
  { id: 2, name: 'Bluebells',  color: 'blue',   col: 3,  row: 7  },
  { id: 3, name: 'Daisies',    color: 'white',  col: 13, row: 7  },
  { id: 4, name: 'Sunflowers', color: 'yellow', col: 3,  row: 10 },
  { id: 5, name: 'Lavender',   color: 'purple', col: 13, row: 10 },
];
export const PLOT_W = 4; // tiles wide
export const PLOT_H = 2; // tiles tall

// Maps PlotState → stage index used by Art.drawFlower.
export const STATE_TO_STAGE: Record<PlotState, number> = {
  empty:    0,
  sprout:   1,
  budding:  2,
  blooming: 3,
  wilt1:    4,
  wilt2:    5,
  dead:     6,
};

// Wilt timings (seconds since last gratitude entry). Matches the locked
// 3 min → wilt, 5 min → more wilted, 7 min → dead schedule.
export const DEFAULT_TIMINGS: Timings = {
  wilt1: 180,
  wilt2: 300,
  dead:  420,
};

// Compute the display state for a plot based on its persisted record + the
// current clock. Pure function — no IO.
export function computePlotState(
  plot: PlotData,
  nowMs: number,
  timings: Timings
): PlotData {
  if (!plot.lastLoggedAt) return { ...plot, state: 'empty' };
  if (plot.needsWeedClear) return { ...plot, state: 'dead' };

  const elapsedSec = (nowMs - plot.lastLoggedAt) / 1000;

  if (elapsedSec >= timings.dead) {
    return { ...plot, state: 'dead', needsWeedClear: true };
  }
  if (elapsedSec >= timings.wilt2) {
    return { ...plot, state: 'wilt2' };
  }
  if (elapsedSec >= timings.wilt1) {
    return { ...plot, state: 'wilt1' };
  }
  if (plot.streak >= 4) return { ...plot, state: 'blooming' };
  if (plot.streak >= 2) return { ...plot, state: 'budding' };
  return { ...plot, state: 'sprout' };
}

export function labelForState(p: PlotData): string {
  if (p.needsWeedClear) return 'overgrown · pull weeds';
  switch (p.state) {
    case 'empty':    return 'empty · ready to plant';
    case 'sprout':   return 'sprouting';
    case 'budding':  return 'budding';
    case 'blooming': return 'in bloom';
    case 'wilt1':    return 'wilting';
    case 'wilt2':    return 'badly wilting';
    case 'dead':     return 'dead';
  }
}
