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
import { createNPCs, updateNPC, type NPC } from '../lib/npcs';
import type { PlotData } from '../lib/types';

// ─── Sprite sheet frame constants ─────────────────────────────────────────────
// Character (192×192): 48×48 per frame, 4 frames × 4 rows.
// Row order verified by decoding the sheet pixel-by-pixel:
//   row 0 = down (face visible), row 1 = up (no face),
//   row 2 = right (hair trailing left), row 3 = left (hair trailing right).
const CHAR_FW = 48, CHAR_FH = 48;
const CHAR_DIR_ROW: Record<string, number> = { down: 0, up: 1, right: 2, left: 3 };

// Cow (96×64): 32×32 per frame, 3 frames in row 0 (right-facing); flip for left
const COW_FW = 32, COW_FH = 32, COW_FRAMES = 3;

// Chicken (64×32): 16×16 per frame. Row 0 only has 2 populated frames
// (the rest is empty), row 1 has the full 4-frame walk cycle — sample from
// row 1 so we never draw a blank frame.
const CHICK_FW = 16, CHICK_FH = 16, CHICK_FRAMES = 4;
const CHICK_WALK_SY = 16;

// Basic Plants (96×32): 6 columns × 2 rows of 16×16 sprites. We only use the
// bottom-right frame (the harvested tomato/beet) for the blooming stage. All
// other stages use the programmatic Art.drawFlower cartoon look.
const TOMATO_SX = 80, TOMATO_SY = 16, TOMATO_SW = 16, TOMATO_SH = 16;

// Grass.png (176×112): the inner solid-fill tile of the top-left bitmask block
// — used as the uniform ground background for the entire map.
const GRASS_TILE = { sx: 16, sy: 16, sw: 16, sh: 16 };

// Grass Biom (144×80): the plain pine tree occupies x=0..15, y=0..31 of the
// sheet. Anything at y >= 32 is unrelated decor (stumps / ground apples /
// mushrooms / sunflower / bushes) and must NOT be sampled.
const BIOM_TREE = { sx: 0, sy: 0, sw: 16, sh: 32 };

// ─── Fences.png tile coords ────────────────────────────────────────────────────
// Sheet is 64×64 = 4×4 grid of 16×16 tiles.
//   Col 0          → pure vertical run (top cap / middle / bottom cap).
//   Cols 1-3 row 3 → pure horizontal three-rod run (left cap / middle / right cap).
//   Cols 1-3 rows 0-2 → corner & T-junction pieces of the 3×3 grid.
const FENCE_V_MID     = { sx: 0,  sy: 16 };
const FENCE_H_MID     = { sx: 32, sy: 48 };
const FENCE_CORNER_TL = { sx: 16, sy: 0  };
const FENCE_CORNER_TR = { sx: 48, sy: 0  };
const FENCE_CORNER_BL = { sx: 16, sy: 32 };
const FENCE_CORNER_BR = { sx: 48, sy: 32 };

// ─── Sprite images ─────────────────────────────────────────────────────────────
interface Sprites {
  character:  HTMLImageElement | null;
  cow:        HTMLImageElement | null;
  chicken:    HTMLImageElement | null;
  plants:     HTMLImageElement | null;
  grass:      HTMLImageElement | null;
  grassbiom:  HTMLImageElement | null;
  fences:     HTMLImageElement | null;
  paths:      HTMLImageElement | null;
}

function loadSprites(): Sprites {
  const sprites: Sprites = {
    character: null, cow: null, chicken: null, plants: null, grass: null,
    grassbiom: null, fences: null, paths: null,
  };
  const defs: [keyof Sprites, string][] = [
    ['character',  '/sprites/character.png'],
    ['cow',        '/sprites/cow.png'],
    ['chicken',    '/sprites/chicken.png'],
    ['plants',     '/sprites/plants.png'],
    ['grass',      '/sprites/grass.png'],
    ['grassbiom',  '/sprites/grassbiom.png'],
    ['fences',     '/sprites/fences.png'],
    ['paths',      '/sprites/paths.png'],
  ];
  for (const [key, src] of defs) {
    const img = new Image();
    img.onload = () => { sprites[key] = img; };
    img.src = src;
  }
  return sprites;
}

// ─── Draw helpers ──────────────────────────────────────────────────────────────
function drawFlippedSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx: number, sy: number, sw: number, sh: number,
  dx: number, dy: number, dw: number, dh: number,
  flip: boolean
) {
  if (!flip) {
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    return;
  }
  ctx.save();
  ctx.translate(dx + dw, dy);
  ctx.scale(-1, 1);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  ctx.restore();
}

function drawNPC(ctx: CanvasRenderingContext2D, sprites: Sprites, npc: NPC) {
  const px = Math.round(npc.x);
  const py = Math.round(npc.y);

  if (npc.type === 'gardener') {
    const img = sprites.character;
    if (!img) return;
    const row = CHAR_DIR_ROW[npc.direction] ?? 0;
    const frame = npc.state === 'idle' ? 1 : npc.animFrame;
    ctx.drawImage(img,
      frame * CHAR_FW, row * CHAR_FH, CHAR_FW, CHAR_FH,
      px - CHAR_FW / 2, py - CHAR_FH + 8, CHAR_FW, CHAR_FH
    );
    return;
  }

  if (npc.type === 'cow') {
    const img = sprites.cow;
    if (!img) return;
    const frame = npc.state === 'idle' ? 0 : npc.animFrame % COW_FRAMES;
    const flip = npc.direction === 'left';
    drawFlippedSprite(ctx, img,
      frame * COW_FW, 0, COW_FW, COW_FH,
      px - COW_FW / 2, py - COW_FH + 4, COW_FW, COW_FH,
      flip
    );
    return;
  }

  if (npc.type === 'chicken') {
    const img = sprites.chicken;
    if (!img) return;
    const frame = npc.state === 'idle' ? 0 : npc.animFrame % CHICK_FRAMES;
    const flip = npc.direction === 'left';
    drawFlippedSprite(ctx, img,
      frame * CHICK_FW, CHICK_WALK_SY, CHICK_FW, CHICK_FH,
      px - CHICK_FW / 2, py - CHICK_FH + 4, CHICK_FW, CHICK_FH,
      flip
    );
  }
}

// ─── Border trees ──────────────────────────────────────────────────────────────
// Pine sprite is 16×32 (1 tile wide, 2 tiles tall) — drawn at native size, no
// scaling. Outside-fence band is 2 tiles thick on every side.
//   • Top / bottom: one row of pines per column → fills rows 0-1 / 15-16 exactly.
//   • Left / right: two columns of pines (cols 0,1 and 18,19) stride-2 in r so
//     each pine sits in its own row pair. r=14 pines extend into row 15 where
//     they're harmlessly re-covered by the bottom band — keeps the side strip
//     trees from leaving a grass gap at row 14.
function renderBorderTrees(ctx: CanvasRenderingContext2D, grassbiom: HTMLImageElement | null) {
  if (!grassbiom) {
    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const kind = (r <= 1 || r >= MAP_ROWS - 2 || c <= 1 || c >= MAP_COLS - 2);
        if (kind) Art.draw(ctx, 'tree', c * TILE, r * TILE);
      }
    }
    return;
  }

  const drawTree = (c: number, r: number) => {
    ctx.drawImage(
      grassbiom,
      BIOM_TREE.sx, BIOM_TREE.sy, BIOM_TREE.sw, BIOM_TREE.sh,
      c * TILE, r * TILE, BIOM_TREE.sw, BIOM_TREE.sh
    );
  };

  // Top + bottom bands — one pine per column
  for (let c = 0; c < MAP_COLS; c++) {
    drawTree(c, 0);
    drawTree(c, MAP_ROWS - 2);
  }
  // Side strips — cols 0,1 and (MAP_COLS-2, MAP_COLS-1) at rows 2,4,...,14
  for (let r = 2; r <= MAP_ROWS - 3; r += 2) {
    drawTree(0, r);
    drawTree(1, r);
    drawTree(MAP_COLS - 2, r);
    drawTree(MAP_COLS - 1, r);
  }
}

// ─── Fence rendering ───────────────────────────────────────────────────────────
function renderFences(ctx: CanvasRenderingContext2D, fencesImg: HTMLImageElement | null) {
  const left  = 2;
  const right = MAP_COLS - 3;
  const top   = 2;
  const bot   = MAP_ROWS - 3;

  const drawTile = (tile: { sx: number; sy: number }, c: number, r: number) => {
    ctx.drawImage(fencesImg!, tile.sx, tile.sy, 16, 16, c * TILE, r * TILE, 16, 16);
  };

  if (!fencesImg) {
    for (let c = left; c <= right; c++) {
      Art.draw(ctx, 'fenceH', c * TILE, top * TILE);
      Art.draw(ctx, 'fenceH', c * TILE, bot * TILE);
    }
    for (let r = top + 1; r <= bot - 1; r++) {
      Art.draw(ctx, 'fenceV', left  * TILE, r * TILE);
      Art.draw(ctx, 'fenceV', right * TILE, r * TILE);
    }
    return;
  }

  // Horizontal runs along top and bottom — pure three-rod tiles.
  for (let c = left + 1; c <= right - 1; c++) {
    drawTile(FENCE_H_MID, c, top);
    drawTile(FENCE_H_MID, c, bot);
  }

  // Four outer corners — use the actual corner tiles from the 3×3 grid.
  drawTile(FENCE_CORNER_TL, left,  top);
  drawTile(FENCE_CORNER_TR, right, top);
  drawTile(FENCE_CORNER_BL, left,  bot);
  drawTile(FENCE_CORNER_BR, right, bot);

  // Vertical runs along left and right — pure vertical column tiles.
  for (let r = top + 1; r <= bot - 1; r++) {
    drawTile(FENCE_V_MID, left,  r);
    drawTile(FENCE_V_MID, right, r);
  }
}

// ─── Path rendering (H-shaped network using Paths.png) ────────────────────────
// Paths.png bitmask tile coords — tuned after visual inspection
const PATH_TILE = { sx: 0, sy: 0, sw: 16, sh: 16 };

function renderPaths(ctx: CanvasRenderingContext2D, pathsImg: HTMLImageElement | null) {
  const drawPath = (c: number, r: number) => {
    if (pathsImg) {
      ctx.drawImage(pathsImg, PATH_TILE.sx, PATH_TILE.sy, 16, 16, c * TILE, r * TILE, 16, 16);
    } else {
      Art.draw(ctx, 'path', c * TILE, r * TILE);
    }
  };

  // Vertical center spine
  for (let r = 3; r <= MAP_ROWS - 4; r++) {
    drawPath(9, r);
    drawPath(10, r);
  }

  // Horizontal branch at row 6 — gap between top and middle plot rows
  for (let c = 3; c <= MAP_COLS - 4; c++) {
    drawPath(c, 6);
  }

  // Horizontal branch at row 9 — gap between middle and bottom plot rows
  for (let c = 3; c <= MAP_COLS - 4; c++) {
    drawPath(c, 9);
  }
}

// ─── Map rendering ─────────────────────────────────────────────────────────────
function renderMap(ctx: CanvasRenderingContext2D, sprites: Sprites) {
  // Grass base — uniform solid-fill tile from Grass.png; falls back to the
  // programmatic grass0 for the frame(s) before the sprite loads.
  const grassImg = sprites.grass;
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (grassImg) {
        ctx.drawImage(
          grassImg,
          GRASS_TILE.sx, GRASS_TILE.sy, GRASS_TILE.sw, GRASS_TILE.sh,
          c * TILE, r * TILE, TILE, TILE
        );
      } else {
        Art.draw(ctx, 'grass0', c * TILE, r * TILE);
      }
    }
  }

  // Border trees
  renderBorderTrees(ctx, sprites.grassbiom);

  // Paths (H-shaped network: vertical spine + two horizontal branches)
  renderPaths(ctx, sprites.paths);

  // Fences (Fences.png sprite — vertical tiles on sides, horizontal on top/bottom)
  renderFences(ctx, sprites.fences);
}

// ─── Plot / plant rendering ────────────────────────────────────────────────────
function renderPlots(
  ctx: CanvasRenderingContext2D,
  plots: PlotData[],
  plantsImg: HTMLImageElement | null
) {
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
        const tx = startX + dx * TILE;
        const ty = startY + dy * TILE;

        if (data.needsWeedClear) {
          Art.drawWeed(ctx, tx, ty);
          continue;
        }

        if (stage <= 0) continue;

        // Blooming uses the tomato sprite from plants.png; every other stage
        // (sprout, budding, wilts, dead) uses the cartoon Art.drawFlower.
        if (stage === 3 && plantsImg) {
          ctx.drawImage(
            plantsImg,
            TOMATO_SX, TOMATO_SY, TOMATO_SW, TOMATO_SH,
            tx, ty, TILE, TILE
          );
        } else {
          Art.drawFlower(ctx, tx, ty, stage, def.color);
        }
      }
    }
  }
}

// ─── NPC rendering & update ───────────────────────────────────────────────────
function renderNPCs(ctx: CanvasRenderingContext2D, sprites: Sprites, npcs: NPC[]) {
  npcs.sort((a, b) => a.y - b.y);
  for (const npc of npcs) {
    updateNPC(npc);
    drawNPC(ctx, sprites, npc);
  }
}

// ─── Component ────────────────────────────────────────────────────────────────
interface Props {
  plots: PlotData[];
  onPlotClick: (id: number) => void;
  scale: number;
  hovered: number | null;
  setHovered: (id: number | null) => void;
}

export default function GardenCanvas({ plots, onPlotClick, scale, hovered, setHovered }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const plotsRef  = useRef(plots);
  plotsRef.current = plots;

  const rafRef     = useRef<number | null>(null);
  const spritesRef = useRef<Sprites>({
    character: null, cow: null, chicken: null, plants: null, grass: null,
    grassbiom: null, fences: null, paths: null,
  });
  const npcsRef = useRef<NPC[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width  = MAP_W;
    canvas.height = MAP_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    spritesRef.current = loadSprites();
    npcsRef.current = createNPCs();

    const loop = () => {
      ctx.clearRect(0, 0, MAP_W, MAP_H);
      renderMap(ctx, spritesRef.current);
      renderPlots(ctx, plotsRef.current, spritesRef.current.plants);
      renderNPCs(ctx, spritesRef.current, npcsRef.current);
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
    const x = (clientX - rect.left)  * (MAP_W / rect.width);
    const y = (clientY - rect.top)   * (MAP_H / rect.height);
    for (const def of PLOTS) {
      const x0 = def.col * TILE, y0 = def.row * TILE;
      const x1 = x0 + PLOT_W * TILE, y1 = y0 + PLOT_H * TILE;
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
