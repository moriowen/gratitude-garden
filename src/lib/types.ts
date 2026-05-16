export type PlotColor = 'pink' | 'orange' | 'blue' | 'white' | 'yellow' | 'purple';

export type PlotState =
  | 'empty'
  | 'sprout'
  | 'budding'
  | 'blooming'
  | 'wilt1'
  | 'wilt2'
  | 'dead';

export interface PlotDef {
  id: number;
  name: string;
  color: PlotColor;
  col: number;
  row: number;
}

export interface PlotData {
  id: number;
  state: PlotState;
  lastLoggedAt: number | null;
  streak: number;
  needsWeedClear: boolean;
}

export interface GardenState {
  plots: PlotData[];
  lastUpdated: number;
}

export interface JournalEntry {
  id: string;
  plotId: number;
  plotName: string;
  plotColor: PlotColor;
  text: string;
  loggedAt: number;
}

export interface Timings {
  wilt1: number;
  wilt2: number;
  dead: number;
}
