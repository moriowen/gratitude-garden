'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import GratitudeModal from './GratitudeModal';
import JournalSheet from './JournalSheet';
import HUD from './HUD';
import {
  computePlotState,
  DEFAULT_TIMINGS,
  MAP_H,
  MAP_W,
  PLOTS,
} from '../lib/plots';
import {
  freshGarden,
  loadGarden,
  loadJournal,
  saveGarden,
  saveJournal,
} from '../lib/storage';
import type { GardenState, JournalEntry } from '../lib/types';

// Canvas uses `document` — must be client-only.
const GardenCanvas = dynamic(() => import('./GardenCanvas'), { ssr: false });

export default function GardenPage() {
  const [garden, setGarden] = useState<GardenState>(freshGarden);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [modalPlotId, setModalPlotId] = useState<number | null>(null);
  const [journalOpen, setJournalOpen] = useState(false);
  const [scale, setScale] = useState(2);
  const [tick, setTick] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage on mount.
  useEffect(() => {
    const g = loadGarden();
    if (g) setGarden(g);
    setJournal(loadJournal());
    setHydrated(true);
  }, []);

  // Persist garden + journal whenever they change (post-hydration).
  useEffect(() => {
    if (hydrated) saveGarden(garden);
  }, [garden, hydrated]);
  useEffect(() => {
    if (hydrated) saveJournal(journal);
  }, [journal, hydrated]);

  // Tick once per second so wilt state reflects elapsed time.
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const livePlots = useMemo(() => {
    const now = Date.now();
    return garden.plots.map(p => computePlotState(p, now, DEFAULT_TIMINGS));
    // tick included so this recomputes each second
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [garden, tick]);

  // Persist the needsWeedClear flag once a plot crosses the dead threshold.
  useEffect(() => {
    const now = Date.now();
    let changed = false;
    const newPlots = garden.plots.map(p => {
      const live = computePlotState(p, now, DEFAULT_TIMINGS);
      if (live.needsWeedClear && !p.needsWeedClear) {
        changed = true;
        return { ...p, needsWeedClear: true };
      }
      return p;
    });
    if (changed) {
      setGarden(g => ({ ...g, plots: newPlots, lastUpdated: now }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  // Fit-to-viewport (non-integer scale fine — image-rendering pixelated keeps art crisp).
  useEffect(() => {
    function fit() {
      const sx = window.innerWidth / MAP_W;
      const sy = window.innerHeight / MAP_H;
      const s = Math.max(1, Math.min(sx, sy) * 0.88);
      setScale(s);
    }
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const handlePlotClick = useCallback((id: number) => {
    setModalPlotId(id);
  }, []);

  const handleSubmit = useCallback(
    (text: string) => {
      if (modalPlotId === null) return;
      const now = Date.now();
      const plotDef = PLOTS.find(p => p.id === modalPlotId)!;
      setGarden(g => ({
        ...g,
        plots: g.plots.map(p => {
          if (p.id !== modalPlotId) return p;
          const elapsedSec = p.lastLoggedAt ? (now - p.lastLoggedAt) / 1000 : Infinity;
          const continued = elapsedSec <= DEFAULT_TIMINGS.wilt1 && !p.needsWeedClear;
          const newStreak = continued ? p.streak + 1 : 1;
          return {
            ...p,
            state:
              newStreak >= 4 ? 'blooming' : newStreak >= 2 ? 'budding' : 'sprout',
            streak: newStreak,
            lastLoggedAt: now,
            needsWeedClear: false,
          };
        }),
        lastUpdated: now,
      }));
      setJournal(j => [
        {
          id: 'e_' + now + '_' + Math.random().toString(36).slice(2, 8),
          plotId: modalPlotId,
          plotName: plotDef.name,
          plotColor: plotDef.color,
          text,
          loggedAt: now,
        },
        ...j,
      ]);
      setModalPlotId(null);
    },
    [modalPlotId]
  );

  const handleClearWeeds = useCallback(() => {
    if (modalPlotId === null) return;
    setGarden(g => ({
      ...g,
      plots: g.plots.map(p =>
        p.id !== modalPlotId
          ? p
          : { ...p, state: 'empty', streak: 0, lastLoggedAt: null, needsWeedClear: false }
      ),
      lastUpdated: Date.now(),
    }));
    setModalPlotId(null);
  }, [modalPlotId]);

  const totalStreak = useMemo(
    () => garden.plots.reduce((sum, p) => sum + p.streak, 0),
    [garden]
  );

  const modalPlot = modalPlotId !== null ? livePlots.find(p => p.id === modalPlotId) : null;
  const modalDef = modalPlotId !== null ? PLOTS.find(p => p.id === modalPlotId) : null;

  return (
    <div className="app">
      <HUD
        journalCount={journal.length}
        totalStreak={totalStreak}
        onOpenJournal={() => setJournalOpen(true)}
      />

      <GardenCanvas
        plots={livePlots}
        onPlotClick={handlePlotClick}
        scale={scale}
        hovered={hovered}
        setHovered={setHovered}
      />

      {modalPlot && modalDef && (
        <GratitudeModal
          plot={modalPlot}
          plotDef={modalDef}
          onSubmit={handleSubmit}
          onClear={handleClearWeeds}
          onClose={() => setModalPlotId(null)}
        />
      )}

      <JournalSheet open={journalOpen} onClose={() => setJournalOpen(false)} entries={journal} />

      {!modalPlot && !journalOpen && (
        <div className="first-time-hint">click a flower bed to plant a gratitude</div>
      )}
    </div>
  );
}
