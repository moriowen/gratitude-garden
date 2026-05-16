import type { GardenState, JournalEntry, PlotData } from './types';
import { PLOTS } from './plots';

const STORAGE_KEY = 'gratitude_garden_v1';
const JOURNAL_KEY = 'gratitude_journal_v1';

export function freshGarden(): GardenState {
  return {
    plots: PLOTS.map<PlotData>(p => ({
      id: p.id,
      state: 'empty',
      lastLoggedAt: null,
      streak: 0,
      needsWeedClear: false,
    })),
    lastUpdated: Date.now(),
  };
}

export function loadGarden(): GardenState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GardenState;
  } catch {
    return null;
  }
}

export function saveGarden(state: GardenState) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function loadJournal(): JournalEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(JOURNAL_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as JournalEntry[];
  } catch {
    return [];
  }
}

export function saveJournal(entries: JournalEntry[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries));
}
