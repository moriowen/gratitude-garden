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

const WALKABLE_TILES: { col: number; row: number }[] = (() => {
  const tiles: { col: number; row: number }[] = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      if (isWalkable(c, r)) tiles.push({ col: c, row: r });
    }
  }
  return tiles;
})();

function tileCenter(col: number, row: number) {
  return { x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 };
}

function randomWalkableTile() {
  return WALKABLE_TILES[Math.floor(Math.random() * WALKABLE_TILES.length)];
}

// Pick a new axis-aligned target by walking up to 5 tiles in a random
// direction, stopping before any non-walkable tile (plots, fences, house).
// Cows are restricted to horizontal moves so their side-view sprite reads
// correctly. Returns null if no move is possible from the current tile.
function pickAxisTarget(npc: NPC):
  | { x: number; y: number; direction: Direction }
  | null {
  const col0 = Math.round((npc.x - TILE / 2) / TILE);
  const row0 = Math.round((npc.y - TILE / 2) / TILE);

  type Step = { dx: number; dy: number; direction: Direction };
  const horizontal: Step[] = [
    { dx: 1,  dy: 0, direction: 'right' },
    { dx: -1, dy: 0, direction: 'left'  },
  ];
  const vertical: Step[] = [
    { dx: 0, dy: 1,  direction: 'down' },
    { dx: 0, dy: -1, direction: 'up'   },
  ];
  const choices: Step[] = npc.type === 'cow'
    ? horizontal
    : [...horizontal, ...vertical];

  // Shuffle order so we don't bias toward any one direction.
  const order = choices.slice().sort(() => Math.random() - 0.5);

  for (const step of order) {
    const maxSteps = 1 + Math.floor(Math.random() * 5);
    let steps = 0;
    for (let s = 1; s <= maxSteps; s++) {
      if (!isWalkable(col0 + step.dx * s, row0 + step.dy * s)) break;
      steps = s;
    }
    if (steps > 0) {
      const target = tileCenter(col0 + step.dx * steps, row0 + step.dy * steps);
      return { ...target, direction: step.direction };
    }
  }
  return null;
}

function makeNPC(
  type: NPCType,
  speed: number,
  animSpeed: number,
  initialIdleMs = 60
): NPC {
  const tile = randomWalkableTile();
  const pos = tileCenter(tile.col, tile.row);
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
      const target = pickAxisTarget(npc);
      if (!target) {
        npc.idleTimer = 60 + Math.floor(Math.random() * 120);
        return;
      }
      npc.targetX = target.x;
      npc.targetY = target.y;
      npc.direction = target.direction;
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

  npc.animTimer++;
  npc.animFrame = Math.floor(npc.animTimer / npc.animSpeed);
}
