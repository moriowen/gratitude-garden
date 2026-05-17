import { TILE, MAP_COLS, MAP_ROWS, PLOTS, PLOT_W, PLOT_H } from './plots';

export type Direction = 'down' | 'left' | 'right' | 'up';
export type NPCType = 'gardener' | 'cow' | 'chicken';

export interface NPC {
  type: NPCType;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  direction: Direction;
  animFrame: number;
  animTimer: number;
  idleTimer: number;
  state: 'walking' | 'idle';
  speed: number;
  animSpeed: number;
}

function isWalkable(col: number, row: number): boolean {
  if (row < 3 || row > MAP_ROWS - 4) return false;
  if (col < 3 || col > MAP_COLS - 4) return false;
  // House area (top-right corner)
  if (col >= MAP_COLS - 6 && row <= 3) return false;
  // Flower beds
  for (const p of PLOTS) {
    if (col >= p.col && col < p.col + PLOT_W && row >= p.row && row < p.row + PLOT_H) {
      return false;
    }
  }
  return true;
}

const WALKABLE_TILES: { x: number; y: number }[] = (() => {
  const tiles: { x: number; y: number }[] = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (isWalkable(c, r)) {
        tiles.push({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 });
      }
    }
  }
  return tiles;
})();

function randomWalkable() {
  return WALKABLE_TILES[Math.floor(Math.random() * WALKABLE_TILES.length)];
}

function makeNPC(
  type: NPCType,
  speed: number,
  animSpeed: number,
  initialIdleMs = 60
): NPC {
  const pos = randomWalkable();
  return {
    type,
    x: pos.x,
    y: pos.y,
    targetX: pos.x,
    targetY: pos.y,
    direction: 'down',
    animFrame: 0,
    animTimer: 0,
    idleTimer: initialIdleMs + Math.floor(Math.random() * 60),
    state: 'idle',
    speed,
    animSpeed,
  };
}

export function createNPCs(): NPC[] {
  return [
    makeNPC('gardener', 0.6, 10, 30),
    makeNPC('cow',      0.3, 15, 120),
    makeNPC('chicken',  0.5, 8,  20),
    makeNPC('chicken',  0.45, 8, 60),
  ];
}

export function updateNPC(npc: NPC): void {
  if (npc.state === 'idle') {
    npc.idleTimer--;
    if (npc.idleTimer <= 0) {
      const target = randomWalkable();
      npc.targetX = target.x;
      npc.targetY = target.y;
      npc.state = 'walking';
      npc.animTimer = 0;
    }
    return;
  }

  const dx = npc.targetX - npc.x;
  const dy = npc.targetY - npc.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist <= npc.speed) {
    npc.x = npc.targetX;
    npc.y = npc.targetY;
    npc.state = 'idle';
    npc.idleTimer = 60 + Math.floor(Math.random() * 180);
    npc.animFrame = 0;
    npc.animTimer = 0;
    return;
  }

  npc.x += (dx / dist) * npc.speed;
  npc.y += (dy / dist) * npc.speed;

  npc.direction =
    Math.abs(dx) >= Math.abs(dy)
      ? dx > 0 ? 'right' : 'left'
      : dy > 0 ? 'down' : 'up';

  npc.animTimer++;
  npc.animFrame = Math.floor(npc.animTimer / npc.animSpeed) % 4;
}
