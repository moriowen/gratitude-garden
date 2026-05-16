'use client';
import { useMemo } from 'react';
import { PLOTS } from '../lib/plots';
import type { JournalEntry } from '../lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  entries: JournalEntry[];
}

export default function JournalSheet({ open, onClose, entries }: Props) {
  const grouped = useMemo(() => {
    const byDate = new Map<string, JournalEntry[]>();
    for (const e of entries) {
      const d = new Date(e.loggedAt);
      const key = d.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      });
      if (!byDate.has(key)) byDate.set(key, []);
      byDate.get(key)!.push(e);
    }
    return [...byDate.entries()];
  }, [entries]);

  return (
    <div className={`journal-sheet pixel-window ${open ? 'open' : ''}`}>
      <div className="modal-title-bar">
        <div className="modal-title">Gratitude Journal</div>
        <button className="pixel-btn-close" onClick={onClose} aria-label="Close">×</button>
      </div>
      <div className="journal-body">
        {entries.length === 0 ? (
          <div className="journal-empty">
            <div className="journal-empty-icon">✿</div>
            <div>No entries yet — plant your first gratitude.</div>
          </div>
        ) : (
          grouped.map(([date, list]) => (
            <div key={date} className="journal-day">
              <div className="journal-date">{date}</div>
              {list.map(e => {
                const def = PLOTS.find(p => p.id === e.plotId);
                return (
                  <div key={e.id} className="journal-entry">
                    <div className={`journal-swatch swatch-${def?.color || 'pink'}`} />
                    <div className="journal-entry-body">
                      <div className="journal-entry-meta">
                        <span>{def?.name || 'Plot'}</span>
                        <span>
                          {new Date(e.loggedAt).toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="journal-entry-text">{e.text}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
