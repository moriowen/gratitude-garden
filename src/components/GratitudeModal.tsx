'use client';
import { useEffect, useState } from 'react';
import type { PlotData, PlotDef } from '../lib/types';

interface Props {
  plot: PlotData;
  plotDef: PlotDef;
  onSubmit: (text: string) => void;
  onClear: () => void;
  onClose: () => void;
}

export default function GratitudeModal({ plot, plotDef, onSubmit, onClear, onClose }: Props) {
  const [text, setText] = useState('');
  const isWeedMode = plot.needsWeedClear;

  useEffect(() => { setText(''); }, [plot.id]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    onSubmit(text.trim());
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal pixel-window" onClick={e => e.stopPropagation()}>
        <div className="modal-title-bar">
          <div className="modal-title">{plotDef.name}</div>
          <button className="pixel-btn-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="modal-body">
          {isWeedMode ? (
            <>
              <div className="modal-icon-row">
                <div className="modal-icon" />
              </div>
              <p className="modal-text">
                This bed has gone to weed. Pull them up to start again.
              </p>
              <div className="modal-actions">
                <button className="pixel-btn" onClick={onClear}>Pull Weeds</button>
              </div>
            </>
          ) : (
            <>
              <p className="modal-text">What&apos;s one thing you&apos;re grateful for today?</p>
              <form onSubmit={handleSubmit}>
                <textarea
                  className="pixel-textarea"
                  value={text}
                  onChange={e => setText(e.target.value)}
                  placeholder="I'm grateful for…"
                  autoFocus
                  rows={3}
                  maxLength={240}
                />
                <div className="modal-meta">
                  <span className="modal-streak">streak · {plot.streak}</span>
                  <span>{text.length}/240</span>
                </div>
                <div className="modal-actions">
                  <button type="button" className="pixel-btn pixel-btn-secondary" onClick={onClose}>Cancel</button>
                  <button type="submit" className="pixel-btn" disabled={!text.trim()}>Plant It</button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
