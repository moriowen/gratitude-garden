'use client';

interface Props {
  journalCount: number;
  totalStreak: number;
  onOpenJournal: () => void;
}

export default function HUD({ journalCount, totalStreak, onOpenJournal }: Props) {
  return (
    <div className="hud">
      <div className="hud-left pixel-window hud-pill">
        <span className="hud-icon">✿</span>
        <span className="hud-label">Streak</span>
        <span className="hud-value">{totalStreak}</span>
      </div>
      <div
        className="hud-right pixel-window hud-pill"
        onClick={onOpenJournal}
        role="button"
        tabIndex={0}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') onOpenJournal();
        }}
      >
        <span className="hud-icon">✎</span>
        <span className="hud-label">Journal</span>
        <span className="hud-value">{journalCount}</span>
      </div>
    </div>
  );
}
