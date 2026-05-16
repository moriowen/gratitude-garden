'use client';
import { useEffect, useRef } from 'react';
import { Art, TILE } from '../lib/art';
import {
  MAP_COLS,
  MAP_ROWS,
  MAP_W,
  MAP_H,
  PLOTS,
  PLOT_W,
  PLOT_H,
  STATE_TO_STAGE,
  labelForState,
} from '../lib/plots';
import type { PlotData } from '../lib/types';

interface Props {
  plots: PlotData[];
  onPlotClick: (id: number) => void;
  scale: number;
  hovered: number | null;
  setHovered: (id: number | null) => void;
}

function tileKind(col: number, row: number): string | null {
  if (row <= 1 || row >= MAP_ROWS - 2) return 'tree';
  if (col <= 1 || col >= MAP_COLS - 2) return 'tree';

  if (row === 2 || row === MAP_ROWS - 3) return 'fenceH';
  if (col === 2 || col === MAP_COLS - 3) return 'fenceV';

  if (col === 9 || col === 10) {
    if (row >= 6 && row <= 9) return null; // fountain
    return 'path';
  }
  if ((col === 8 || col === 11) && row >= 6 && row <= 9) return null;

  return 'grass';
}

function renderMap(ctx: CanvasRenderingContext2D, frameCount: number) {
  // Grass everywhere first
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      const variant = (c * 7 + r * 13) % 5 === 0 ? 'grass1' : 'grass0';
      Art.draw(ctx, variant, c * TILE, r * TILE);
    }
  }

  // Trees border
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (tileKind(c, r) === 'tree') {
        Art.draw(ctx, 'tree', c * TILE, r * TILE);
      }
    }
  }

  // Fence border
  for (let c = 2; c <= MAP_COLS - 3; c++) {
    Art.draw(ctx, 'fenceH', c * TILE, 2 * TILE);
    Art.draw(ctx, 'fenceH', c * TILE, (MAP_ROWS - 3) * TILE);
  }
  for (let r = 3; r <= MAP_ROWS - 4; r++) {
    Art.draw(ctx, 'fenceV', 2 * TILE, r * TILE);
    Art.draw(ctx, 'fenceV', (MAP_COLS - 3) * TILE, r * TILE);
  }

  // Vertical path
  for (let r = 3; r <= MAP_ROWS - 4; r++) {
    if (r >= 6 && r <= 9) continue;
    Art.draw(ctx, 'path', 9 * TILE, r * TILE);
    Art.draw(ctx, 'path', 10 * TILE, r * TILE);
  }

  // Stone surround for fountain
  for (let r = 6; r <= 9; r++) {
    for (let c = 8; c <= 11; c++) {
      if (r >= 7 && r <= 8 && c >= 9 && c <= 10) continue;
      if ((r === 6 || r === 9) && (c === 8 || c === 11)) continue;
      Art.draw(ctx, 'stone', c * TILE, r * TILE);
    }
  }
  // Fountain water (animated)
  const waterFrame = Math.floor(frameCount / 30) % 2 === 0 ? 'water0' : 'water1';
  Art.draw(ctx, waterFrame, 9 * TILE,  7 * TILE);
  Art.draw(ctx, waterFrame, 10 * TILE, 7 * TILE);
  Art.draw(ctx, waterFrame, 9 * TILE,  8 * TILE);
  Art.draw(ctx, waterFrame, 10 * TILE, 8 * TILE);
  Art.drawSpray(ctx, 9 * TILE, 7 * TILE, Math.floor(frameCount / 12));

  // Bushes at fountain corners
  Art.draw(ctx, 'bush', 8 * TILE,  6 * TILE);
  Art.draw(ctx, 'bush', 11 * TILE, 6 * TILE);
  Art.draw(ctx, 'bush', 8 * TILE,  9 * TILE);
  Art.draw(ctx, 'bush', 11 * TILE, 9 * TILE);

  // Arch at top entrance
  Art.draw(ctx, 'archL', 9 * TILE,  0);
  Art.draw(ctx, 'archR', 10 * TILE, 0);
  Art.draw(ctx, 'archL', 9 * TILE,  1 * TILE);
  Art.draw(ctx, 'archR', 10 * TILE, 1 * TILE);

  // House
  Art.drawHouse(ctx, (MAP_COLS - 6) * TILE, 0);

  // Sign in top-left
  Art.draw(ctx, 'sign', 4 * TILE, 3 * TILE);
}

function renderPlots(ctx: CanvasRenderingContext2D, plots: PlotData[]) {
  for (const def of PLOTS) {
    const data = plots.find(p => p.id === def.id);
    if (!data) continue;
    const startX = def.col * TILE;
    const startY = def.row * TILE;
    for (let dy = 0; dy < PLOT_H; dy++) {
      for (let dx = 0; dx < PLOT_W; dx++) {
        Art.draw(ctx, 'soil', startX + dx * TILE, startY + dy * TILE);
      }
    }
    const stage = STATE_TO_STAGE[data.state];
    for (let dy = 0; dy < PLOT_H; dy++) {
      for (let dx = 0; dx < PLOT_W; dx++) {
        if (data.needsWeedClear) {
          Art.drawWeed(ctx, startX + dx * TILE, startY + dy * TILE);
        } else if (stage > 0) {
          Art.drawFlower(ctx, startX + dx * TILE, startY + dy * TILE, stage, def.color);
        }
      }
    }
  }
}

function renderCharacter(ctx: CanvasRenderingContext2D, frameCount: number) {
  const bob = Math.floor(frameCount / 30) % 2 === 0 ? 0 : -1;
  Art.draw(ctx, 'char', 7 * TILE, 5 * TILE + bob);
}

export default function GardenCanvas({ plots, onPlotClick, scale, hovered, setHovered }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const plotsRef = useRef(plots);
  plotsRef.current = plots;
  const frameRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = MAP_W;
    canvas.height = MAP_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const loop = () => {
      frameRef.current++;
      ctx.clearRect(0, 0, MAP_W, MAP_H);
      renderMap(ctx, frameRef.current);
      renderPlots(ctx, plotsRef.current);
      renderCharacter(ctx, frameRef.current);
      rafRef.current = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const pointToPlot = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (MAP_W / rect.width);
    const y = (clientY - rect.top) * (MAP_H / rect.height);
    for (const def of PLOTS) {
      const x0 = def.col * TILE;
      const y0 = def.row * TILE;
      const x1 = x0 + PLOT_W * TILE;
      const y1 = y0 + PLOT_H * TILE;
      if (x >= x0 && x < x1 && y >= y0 && y < y1) return def.id;
    }
    return null;
  };

  return (
    <div
      className="garden-canvas-wrap"
      style={{ width: MAP_W * scale, height: MAP_H * scale }}
    >
      <canvas
        ref={canvasRef}
        onClick={e => {
          const id = pointToPlot(e.clientX, e.clientY);
          if (id !== null) onPlotClick(id);
        }}
        onMouseMove={e => setHovered(pointToPlot(e.clientX, e.clientY))}
        onMouseLeave={() => setHovered(null)}
        style={{
          width: MAP_W * scale,
          height: MAP_H * scale,
          imageRendering: 'pixelated',
          cursor: hovered !== null ? 'pointer' : 'default',
          display: 'block',
        }}
      />
      {PLOTS.map(def => {
        const plot = plots.find(p => p.id === def.id);
        if (!plot) return null;
        const needsAttention =
          plot.state === 'wilt1' || plot.state === 'wilt2' || plot.needsWeedClear;
        const isHovered = hovered === def.id;
        return (
          <div
            key={def.id}
            className={`plot-overlay ${needsAttention ? 'attention' : ''} ${isHovered ? 'hovered' : ''}`}
            style={{
              position: 'absolute',
              left: def.col * TILE * scale,
              top: def.row * TILE * scale,
              width: PLOT_W * TILE * scale,
              height: PLOT_H * TILE * scale,
              pointerEvents: 'none',
            }}
          >
            {isHovered && (
              <div className="plot-tooltip pixel-window">
                <div className="plot-tooltip-name">{def.name}</div>
                <div className="plot-tooltip-state">
                  {labelForState(plot)}
                  {plot.streak > 0 && !plot.needsWeedClear ? ` · streak ${plot.streak}` : ''}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
