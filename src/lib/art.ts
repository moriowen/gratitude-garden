// Pixel-art renderer ported from the Claude Design HTML prototype (art.js).
// Terrain tiles are ASCII grids blitted from an offscreen atlas; flowers and
// detail sprites are drawn programmatically with canvas primitives.

export const TILE = 16;

type Palette = Record<string, string | null>;

const P: Palette = {
  '.': null,
  k: '#1b1b1f',
  K: '#2c2c33',
  g: '#5fb83a',
  G: '#3d8a22',
  h: '#8de069',
  T: '#0d4a17',
  t: '#1a6b22',
  l: '#2a8c2d',
  y: '#56b842',
  n: '#dcb073',
  N: '#a8804a',
  m: '#7a5a32',
  p: '#d0d0d4',
  P: '#7d7d86',
  q: '#48484f',
  w: '#ffffff',
  W: '#cbcbd6',
  s: '#7a4a22',
  S: '#4f2d14',
  r: '#9a6235',
  b: '#3aa0ff',
  B: '#1660c8',
  c: '#9fd8ff',
  F: '#f3c89a',
  H: '#3c2410',
  J: '#2a4eaa',
  j: '#1a3580',
  R: '#c24b3a',
  M: '#7a4015',
  d: '#8a4a2a',
  D: '#5a2e16',
  A: '#9a6c3a',
  a: '#6b4720',
  V: '#3d6a1f',
  v: '#6a9a32',
  O: '#ffb84a',
  o: '#c87a18',
  u: '#e0d2a8',
  U: '#8a7050',
};

function drawAscii(ctx: CanvasRenderingContext2D, lines: string[], ox: number, oy: number) {
  for (let y = 0; y < lines.length; y++) {
    const row = lines[y];
    for (let x = 0; x < row.length; x++) {
      const col = P[row[x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

// ── 16×16 TERRAIN TILES ────────────────────────────────────────────────────
const T16: Record<string, string[]> = {
  grass0: [
    'gggggggggggggggg',
    'gggGgggggggggggg',
    'ggggggggghgggggg',
    'ggggggggggggGggg',
    'gGgggggggggggggg',
    'ggggggggggghgggg',
    'gggggGgggggggggg',
    'ggggggggggggggGg',
    'gggggggggggggggg',
    'ggGgggghggggggGg',
    'gggggggggggggggg',
    'ggggggGggggggggg',
    'ghggggggggggGggg',
    'gggggggggggggggg',
    'gggGggggggggghgg',
    'gggggggggggggggg',
  ],
  grass1: [
    'gggggggggggggggg',
    'gggggghgggggggGg',
    'gggGgggggggggggg',
    'ggggggggggggGggg',
    'gggggggGgggggggg',
    'gggghgggggggGggg',
    'gggggggggggGgggg',
    'gGggggggggggghgg',
    'gggggGgggggggggg',
    'gggggggggggggggg',
    'gggggggggGgggggg',
    'ghgggggggggggggg',
    'gggggggggggggGgg',
    'ggggggGgggggghgg',
    'gggggggggggggggg',
    'gggghgggGggggggg',
  ],
  path: [
    'nnnnnnnnnnnnnnnn',
    'nnnNnnnnnnnnnnnn',
    'nnnnnnnnnNnnnnnn',
    'nnnnnnnnnnnnnnnn',
    'nNnnnnnnnnnnnnnN',
    'nnnnnnnnNnnnnnnn',
    'nnnnNnnnnnnnnnnn',
    'nnnnnnnnnnnnnNnn',
    'nnnnnnnnnnnnnnnn',
    'nnNnnnnNnnnnnnnn',
    'nnnnnnnnnnnnnNnn',
    'nnnnnNnnnnnnnnnn',
    'nNnnnnnnnNnnnnnn',
    'nnnnnnnnnnnnnnnn',
    'nnnnnnNnnnnNnnnn',
    'nnnnnnnnnnnnnnnn',
  ],
  tree: [
    'ggTTTTTTTTTTTTgg',
    'gTtttttttttttttg',
    'TtlllllllllllltT',
    'Tlyhlylyhylyhylt',
    'Tllllllllllllllt',
    'TtlhyllllllllyhT',
    'Tllllllllllllllt',
    'TlllllllllllllyT',
    'Tlylllllyllllllt',
    'TllllllyllllllyT',
    'Tllllllllllllllt',
    'TtllyhyllyhyllltT'.slice(0, 16),
    'gTtttttttttttttg',
    'ggTTTTTTTTTTTTgg',
    'gggTtttttttttTgg',
    'ggggTTTTTTTTTggg',
  ],
  fenceH: [
    'gggggggggggggggg',
    'gggggggggggggggg',
    'wwwwwwwwwwwwwwww',
    'WkkkkkkkkkkkkkkW',
    'wwwwwwwwwwwwwwww',
    'WkkkkkkkkkkkkkkW',
    'wwwwwwwwwwwwwwww',
    'gWggggwggggggwgg',
    'ggwgggwgggggwggg',
    'ggwggwgWggggwggg',
    'ggwggwgggggwgggg',
    'ggwggwgggggwgggg',
    'ggwggwgggggwgggg',
    'ggwggwgggggwgggg',
    'ggwggwgggggwgggg',
    'gKkggKkgggggKkgg',
  ],
  fenceV: [
    'gwwwwgggggggggwg',
    'gwWWwgggggggggwg',
    'gwwwwgggggggggwg',
    'gwggwgggwwwwggwg',
    'WWWWWWWWWWWWWWWW',
    'gwggwgggwggwggwg',
    'gwggwgggwggwggwg',
    'gwggwgggwggwggwg',
    'gwggwgggwggwggwg',
    'gwggwgggwggwggwg',
    'gwggwgggwggwggwg',
    'gwggwgggwggwggwg',
    'gwggwgggwggwggwg',
    'gwggwgggwggwggwg',
    'gwggwgggwggwggwg',
    'gKggKgggKggKggKg',
  ],
  soil: [
    'SssssSsssssSsssS',
    'ssrrrssssrrrssss',
    'srrrrssSsrrrrsss',
    'sssssssssssssSss',
    'SssssSsssSsssSss',
    'ssrrrsssrrrrssss',
    'srrrrSssrrrrsSss',
    'ssssssssssssssss',
    'SsssSsssssSsssSs',
    'sSrrrsssrrrrssss',
    'srrrrSssrrrrsSss',
    'ssssssssssssssss',
    'SssssssSsssssSss',
    'srrrrsssrrrrssss',
    'sSrrrSsssrrrsSss',
    'sSsssssSsssssSss',
  ],
  stone: [
    'pppPppppPpppppPP',
    'pPpppPppppPpppPp',
    'PppPPpPpppPPpppp',
    'ppPpppppPpppPppP',
    'PpppPpppppPppppP',
    'ppPpPppPPpppPppp',
    'PppppPppppPPpppp',
    'pPpppPppPppppPpp',
    'ppPPpppPPpppppPp',
    'pPpppPppppPpppPp',
    'PpppppPpppPppppp',
    'pPpppPppPpppPPpp',
    'ppPppPPpppppPppP',
    'PppPppppPPpppPpp',
    'pPpppPppppPpppPp',
    'PPpppPPppPpppppP',
  ],
  water0: [
    'BBBBBBBBBBBBBBBB',
    'BbbbbbbbbbbbbbbB',
    'BbbcbbbbbbcbbbbB',
    'BbbbbbcbbbbbbbbB',
    'BbcbbbbbbbbbcbbB',
    'BbbbbbbbcbbbbbbB',
    'BbbbbcbbbbbbbcbB',
    'BcbbbbbbbbbbbbbB',
    'BbbbbbbbbbcbbbbB',
    'BbbbcbbbbbbbbbbB',
    'BbbbbbbbcbbbbcbB',
    'BcbbbbbbbbbbbbbB',
    'BbbbbcbbbbbbbbbB',
    'BbbbbbbbbbbcbbbB',
    'BbbbbbbbbbbbbbbB',
    'BBBBBBBBBBBBBBBB',
  ],
  water1: [
    'BBBBBBBBBBBBBBBB',
    'BbbbcbbbbbbbcbbB',
    'BbbbbbbbcbbbbbbB',
    'BbcbbbbbbbbbcbbB',
    'BbbbbcbbbbbbbbbB',
    'BcbbbbbbbbbbbbbB',
    'BbbbbbbbcbbbbcbB',
    'BbbcbbbbbbbbbbbB',
    'BbbbbbcbbbbbbbbB',
    'BcbbbbbbbcbbbbbB',
    'BbbbbbbbbbbbbcbB',
    'BbcbbbbbbbcbbbbB',
    'BbbbbbcbbbbbbbbB',
    'BbbbcbbbbbbbbbbB',
    'BbbbbbbbbbcbbbbB',
    'BBBBBBBBBBBBBBBB',
  ],
  bush: [
    'gggTTTTTTTTTTggg',
    'ggTtllllllllltTg',
    'gTllyhyhllyhyhlT',
    'TllllllllllllllT',
    'Tlyhllllyhllllyl',
    'Tllllllllllllllt',
    'TlhylllllllyhllT',
    'Tllllllllllllllt',
    'TlllylllllllyllT',
    'Tllllllllllllllt',
    'Tlhyhylllhyhyllt',
    'TllllllllllllllT',
    'gTlllyhlllyhllTg',
    'ggTtllllllllltTg',
    'gggTTTTTTTTTTTgg',
    'ggggKKKKKKKKKggg',
  ],
  char: [
    '................',
    '......kkkk......',
    '.....kHHHHk.....',
    '....kHHHHHHk....',
    '....kHFFFFHk....',
    '....kFkFFkFk....',
    '....kFFFFFFk....',
    '....kFkkkkFk....',
    '....kkJJJJkk....',
    '...kJJJJJJJJk...',
    '...kJjjjjjjJk...',
    '...kJJJJJJJJk...',
    '....kkJJJJkk....',
    '.....kFkFk......',
    '.....kFkFk......',
    '.....kkkkk......',
  ],
  sign: [
    '................',
    '....kkkkkkkk....',
    '...kMMMMMMMMk...',
    '...kMRRRRRRMk...',
    '...kMRMRMMRMk...',
    '...kMRMMRMRMk...',
    '...kMRRRMMRMk...',
    '...kMRMMRMRMk...',
    '...kMMMMMMMMk...',
    '...kMMMMMMMMk...',
    '...kkkMMMMkkk...',
    '.....kMMMMk.....',
    '.....kMMMMk.....',
    '.....kMMMMk.....',
    '......kMMk......',
    '......kkkk......',
  ],
  archL: [
    'gggggggggggAAAAA',
    'ggggggggggAaaaaa',
    'gggggggggAaAAAAA',
    'ggggggggAaAggggg',
    'gggggggAaAggggvy',
    'ggggggAaAggggvVy',
    'gggggAaAgggggvVy',
    'ggggAaAggggggvVy',
    'gggAaAggggggggvy',
    'gggAaAgggggggggg',
    'gggAaAgggggggggg',
    'gggAaAgggggggggg',
    'gggAaAgggggggggg',
    'gggAaAgggggggggg',
    'gggAaAgggggggggg',
    'gggAaAgggggggggg',
  ],
  archR: [
    'AAAAAggggggggggg',
    'aaaaaAggggggggGg',
    'AAAAAaAgggggggGg',
    'gggggAaAgggggggg',
    'yvggggAaAggggggg',
    'yVvggggAaAgggggg',
    'yVvgggggAaAggggg',
    'yVvggggggAaAgggg',
    'yvgggggggAaAgggg',
    'ggggggggAaAggggg',
    'ggggggggAaAggggg',
    'ggggggggAaAggggg',
    'ggggggggAaAggggg',
    'ggggggggAaAggggg',
    'ggggggggAaAggggg',
    'ggggggggAaAggggg',
  ],
};

// ── House (3×3 = 48×48), drawn programmatically ────────────────────────────
function drawHouse(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
  ctx.fillStyle = P.k!;
  ctx.fillRect(ox + 4, oy + 2, 40, 18);
  ctx.fillStyle = '#3a86c9';
  ctx.fillRect(ox + 5, oy + 3, 38, 16);
  ctx.fillStyle = '#5fa8e6';
  for (let r = 0; r < 4; r++) {
    const y = oy + 4 + r * 4;
    const offset = r % 2 === 0 ? 0 : 2;
    for (let x = 0; x < 18; x++) {
      ctx.fillRect(ox + 6 + x * 2 + offset, y, 1, 2);
    }
  }
  ctx.fillStyle = '#1f5a93';
  ctx.fillRect(ox + 5, oy + 17, 38, 2);
  ctx.fillStyle = P.k!;
  ctx.fillRect(ox + 4, oy + 18, 40, 28);
  ctx.fillStyle = '#dcc89a';
  ctx.fillRect(ox + 5, oy + 19, 38, 26);
  ctx.fillStyle = '#b89868';
  for (let r = 0; r < 7; r++) {
    const y = oy + 20 + r * 4;
    const offset = r % 2 === 0 ? 0 : 3;
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(ox + 6 + i * 6 + offset, y, 5, 1);
    }
    ctx.fillRect(ox + 6 + offset, y - 1, 1, 3);
    ctx.fillRect(ox + 12 + offset, y - 1, 1, 3);
  }
  ctx.fillStyle = P.k!;
  ctx.fillRect(ox + 13, oy + 28, 10, 18);
  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(ox + 14, oy + 29, 8, 16);
  ctx.fillStyle = '#7a4015';
  ctx.fillRect(ox + 15, oy + 30, 6, 14);
  ctx.fillStyle = '#ffd23a';
  ctx.fillRect(ox + 19, oy + 37, 1, 1);
  ctx.fillStyle = P.k!;
  ctx.fillRect(ox + 28, oy + 26, 12, 12);
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(ox + 29, oy + 27, 10, 10);
  ctx.fillStyle = '#5fb8ea';
  ctx.fillRect(ox + 29, oy + 33, 10, 4);
  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(ox + 33, oy + 27, 2, 10);
  ctx.fillRect(ox + 29, oy + 31, 10, 2);
  ctx.fillStyle = P.k!;
  ctx.fillRect(ox + 13, oy + 28, 10, 1);
}

// ── Fountain spray (animated) ──────────────────────────────────────────────
function drawSpray(ctx: CanvasRenderingContext2D, ox: number, oy: number, frame: number) {
  const baseY = oy;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + 14, baseY + 2, 4, 2);
  ctx.fillRect(ox + 15, baseY, 2, 4);
  ctx.fillStyle = '#cfeaff';
  if (frame % 2 === 0) {
    ctx.fillRect(ox + 10, baseY + 5, 2, 1);
    ctx.fillRect(ox + 20, baseY + 5, 2, 1);
    ctx.fillRect(ox + 8, baseY + 7, 1, 1);
    ctx.fillRect(ox + 23, baseY + 7, 1, 1);
  } else {
    ctx.fillRect(ox + 11, baseY + 4, 2, 1);
    ctx.fillRect(ox + 19, baseY + 4, 2, 1);
    ctx.fillRect(ox + 9, baseY + 6, 1, 1);
    ctx.fillRect(ox + 22, baseY + 6, 1, 1);
  }
}

// ── Flower colors (hero / shadow / highlight) ──────────────────────────────
type FlowerColor = { Z: string; z: string; x: string };
export const FLOWER_COLORS: Record<string, FlowerColor> = {
  pink:   { Z: '#ff5fa2', z: '#c93a78', x: '#ffd0e0' },
  orange: { Z: '#ff8a3a', z: '#c95a16', x: '#ffd2a0' },
  blue:   { Z: '#4a8aff', z: '#1f4fc0', x: '#bcd6ff' },
  white:  { Z: '#ffffff', z: '#a0a0b0', x: '#fafafa' },
  yellow: { Z: '#ffd23a', z: '#c89614', x: '#fff0a0' },
  purple: { Z: '#9a4ad4', z: '#5d2a8a', x: '#dab8f0' },
};

function shade(hex: string, amt: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const m = (v: number) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)));
  return '#' + [m(r), m(g), m(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}

function drawFlower(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  stage: number,
  colorName: string
) {
  const color = FLOWER_COLORS[colorName] || FLOWER_COLORS.pink;
  const leafColor = '#2a8c2d';
  const leafDark = '#1a6b22';
  const stemColor = '#226b1d';

  if (stage === 0) return;

  if (stage === 1) {
    // sprout
    ctx.fillStyle = stemColor;
    ctx.fillRect(ox + 7, oy + 10, 2, 4);
    ctx.fillStyle = leafDark;
    ctx.fillRect(ox + 5, oy + 9, 1, 1);
    ctx.fillRect(ox + 10, oy + 9, 1, 1);
    ctx.fillStyle = leafColor;
    ctx.fillRect(ox + 4, oy + 10, 3, 1);
    ctx.fillRect(ox + 9, oy + 10, 3, 1);
    ctx.fillRect(ox + 5, oy + 11, 2, 1);
    ctx.fillRect(ox + 9, oy + 11, 2, 1);
    ctx.fillStyle = '#7fd24e';
    ctx.fillRect(ox + 5, oy + 10, 1, 1);
    ctx.fillRect(ox + 10, oy + 10, 1, 1);
    ctx.fillRect(ox + 7, oy + 9, 2, 1);
    return;
  }

  if (stage === 2) {
    // bud
    ctx.fillStyle = stemColor;
    ctx.fillRect(ox + 8, oy + 8, 1, 6);
    ctx.fillStyle = leafColor;
    ctx.fillRect(ox + 5, oy + 11, 3, 1);
    ctx.fillRect(ox + 4, oy + 12, 3, 1);
    ctx.fillRect(ox + 9, oy + 11, 3, 1);
    ctx.fillRect(ox + 10, oy + 12, 3, 1);
    ctx.fillStyle = leafDark;
    ctx.fillRect(ox + 3, oy + 13, 1, 1);
    ctx.fillRect(ox + 12, oy + 13, 1, 1);
    ctx.fillRect(ox + 7, oy + 12, 1, 1);
    ctx.fillRect(ox + 9, oy + 12, 1, 1);
    ctx.fillStyle = color.z;
    ctx.fillRect(ox + 6, oy + 4, 4, 4);
    ctx.fillStyle = color.Z;
    ctx.fillRect(ox + 6, oy + 5, 3, 2);
    ctx.fillRect(ox + 7, oy + 4, 2, 1);
    ctx.fillStyle = color.x;
    ctx.fillRect(ox + 6, oy + 5, 1, 1);
    ctx.fillStyle = leafDark;
    ctx.fillRect(ox + 6, oy + 8, 1, 1);
    ctx.fillRect(ox + 9, oy + 8, 1, 1);
    return;
  }

  if (stage === 3) {
    // bloom
    ctx.fillStyle = stemColor;
    ctx.fillRect(ox + 8, oy + 8, 1, 6);
    ctx.fillStyle = leafColor;
    ctx.fillRect(ox + 5, oy + 11, 3, 1);
    ctx.fillRect(ox + 4, oy + 12, 3, 1);
    ctx.fillRect(ox + 9, oy + 11, 3, 1);
    ctx.fillRect(ox + 10, oy + 12, 3, 1);
    ctx.fillStyle = leafDark;
    ctx.fillRect(ox + 3, oy + 13, 1, 1);
    ctx.fillRect(ox + 12, oy + 13, 1, 1);
    const cx = 8, cy = 5;
    ctx.fillStyle = color.z;
    ctx.fillRect(ox + cx - 1, oy + cy - 3, 3, 1);
    ctx.fillRect(ox + cx - 3, oy + cy - 2, 7, 1);
    ctx.fillRect(ox + cx - 4, oy + cy - 1, 1, 3);
    ctx.fillRect(ox + cx + 4, oy + cy - 1, 1, 3);
    ctx.fillRect(ox + cx - 3, oy + cy + 2, 7, 1);
    ctx.fillRect(ox + cx - 1, oy + cy + 3, 3, 1);
    ctx.fillStyle = color.Z;
    ctx.fillRect(ox + cx - 3, oy + cy - 1, 7, 3);
    ctx.fillStyle = color.x;
    ctx.fillRect(ox + cx - 3, oy + cy - 1, 1, 1);
    ctx.fillRect(ox + cx - 2, oy + cy - 2, 1, 1);
    ctx.fillRect(ox + cx + 2, oy + cy - 2, 1, 1);
    ctx.fillRect(ox + cx + 3, oy + cy + 1, 1, 1);
    ctx.fillStyle = '#ffe97a';
    ctx.fillRect(ox + cx, oy + cy, 1, 1);
    ctx.fillRect(ox + cx - 1, oy + cy, 1, 1);
    ctx.fillStyle = '#c89614';
    ctx.fillRect(ox + cx + 1, oy + cy + 1, 1, 1);
    ctx.fillRect(ox + cx, oy + cy + 1, 1, 1);
    return;
  }

  if (stage === 4) {
    // wilt 1
    const wcolor = { Z: shade(color.Z, -0.12), z: shade(color.z, -0.12), x: shade(color.x, -0.06) };
    ctx.fillStyle = '#5a8836';
    ctx.fillRect(ox + 8, oy + 11, 1, 3);
    ctx.fillRect(ox + 8, oy + 10, 1, 1);
    ctx.fillRect(ox + 9, oy + 9, 1, 1);
    ctx.fillRect(ox + 10, oy + 8, 1, 1);
    ctx.fillRect(ox + 11, oy + 7, 1, 1);
    ctx.fillStyle = '#5a8836';
    ctx.fillRect(ox + 5, oy + 12, 3, 1);
    ctx.fillRect(ox + 4, oy + 13, 3, 1);
    ctx.fillRect(ox + 10, oy + 13, 3, 1);
    ctx.fillRect(ox + 12, oy + 14, 1, 1);
    const cx = 12, cy = 6;
    ctx.fillStyle = wcolor.z;
    ctx.fillRect(ox + cx - 1, oy + cy - 2, 3, 1);
    ctx.fillRect(ox + cx - 2, oy + cy - 1, 5, 1);
    ctx.fillRect(ox + cx - 2, oy + cy + 2, 5, 1);
    ctx.fillRect(ox + cx - 1, oy + cy + 3, 3, 1);
    ctx.fillStyle = wcolor.Z;
    ctx.fillRect(ox + cx - 2, oy + cy, 5, 2);
    ctx.fillStyle = '#7a5028';
    ctx.fillRect(ox + cx, oy + cy + 1, 1, 1);
    ctx.fillStyle = wcolor.z;
    ctx.fillRect(ox + 4, oy + 14, 1, 1);
    return;
  }

  if (stage === 5) {
    // wilt 2
    const wcolor = { Z: shade(color.Z, -0.35), z: shade(color.z, -0.35) };
    ctx.fillStyle = '#6a5028';
    ctx.fillRect(ox + 8, oy + 14, 1, 1);
    ctx.fillRect(ox + 8, oy + 13, 1, 1);
    ctx.fillRect(ox + 9, oy + 12, 1, 1);
    ctx.fillRect(ox + 9, oy + 11, 1, 1);
    ctx.fillRect(ox + 10, oy + 10, 1, 1);
    ctx.fillRect(ox + 11, oy + 9, 1, 1);
    ctx.fillRect(ox + 12, oy + 9, 1, 1);
    ctx.fillStyle = '#7a6532';
    ctx.fillRect(ox + 6, oy + 13, 2, 1);
    ctx.fillRect(ox + 5, oy + 14, 3, 1);
    ctx.fillRect(ox + 10, oy + 13, 2, 1);
    ctx.fillStyle = '#5a4322';
    ctx.fillRect(ox + 4, oy + 14, 1, 1);
    ctx.fillRect(ox + 12, oy + 14, 1, 1);
    ctx.fillStyle = '#5d2e16';
    ctx.fillRect(ox + 11, oy + 10, 3, 3);
    ctx.fillStyle = wcolor.Z;
    ctx.fillRect(ox + 12, oy + 10, 1, 1);
    ctx.fillRect(ox + 11, oy + 11, 1, 1);
    ctx.fillStyle = wcolor.z;
    ctx.fillRect(ox + 13, oy + 11, 1, 1);
    ctx.fillRect(ox + 12, oy + 12, 1, 1);
    return;
  }

  if (stage === 6) {
    // dead
    ctx.fillStyle = '#5a3015';
    ctx.fillRect(ox + 8, oy + 13, 1, 1);
    ctx.fillRect(ox + 8, oy + 12, 1, 1);
    ctx.fillRect(ox + 7, oy + 11, 1, 1);
    ctx.fillRect(ox + 8, oy + 10, 1, 1);
    ctx.fillRect(ox + 9, oy + 9, 1, 1);
    ctx.fillRect(ox + 8, oy + 8, 1, 1);
    ctx.fillStyle = '#8a4a2a';
    ctx.fillRect(ox + 10, oy + 10, 1, 1);
    ctx.fillRect(ox + 6, oy + 11, 1, 1);
  }
}

function drawWeed(ctx: CanvasRenderingContext2D, ox: number, oy: number) {
  ctx.fillStyle = '#3d6a1f';
  ctx.fillRect(ox + 3, oy + 11, 1, 4);
  ctx.fillRect(ox + 4, oy + 10, 1, 5);
  ctx.fillRect(ox + 5, oy + 11, 1, 4);
  ctx.fillRect(ox + 6, oy + 12, 1, 3);
  ctx.fillStyle = '#6a9a32';
  ctx.fillRect(ox + 4, oy + 9, 1, 1);
  ctx.fillRect(ox + 3, oy + 10, 1, 1);
  ctx.fillRect(ox + 5, oy + 10, 1, 1);
  ctx.fillStyle = '#1a4a12';
  ctx.fillRect(ox + 8, oy + 11, 1, 4);
  ctx.fillRect(ox + 7, oy + 12, 1, 3);
  ctx.fillRect(ox + 9, oy + 12, 1, 3);
  ctx.fillStyle = '#3d6a1f';
  ctx.fillRect(ox + 7, oy + 10, 3, 1);
  ctx.fillStyle = '#9a4ad4';
  ctx.fillRect(ox + 8, oy + 8, 1, 2);
  ctx.fillStyle = '#dab8f0';
  ctx.fillRect(ox + 8, oy + 8, 1, 1);
  ctx.fillStyle = '#3d6a1f';
  ctx.fillRect(ox + 11, oy + 11, 1, 4);
  ctx.fillRect(ox + 12, oy + 10, 1, 5);
  ctx.fillRect(ox + 13, oy + 12, 1, 3);
  ctx.fillStyle = '#6a9a32';
  ctx.fillRect(ox + 11, oy + 10, 1, 1);
  ctx.fillRect(ox + 12, oy + 9, 1, 1);
  ctx.fillStyle = '#6a4a22';
  ctx.fillRect(ox + 1, oy + 14, 1, 1);
  ctx.fillRect(ox + 14, oy + 13, 1, 1);
}

// ── Build sprite atlas ─────────────────────────────────────────────────────
type Sprite = { sx: number; sy: number; sw: number; sh: number };
let SPRITES: Record<string, Sprite> = {};
let atlas: HTMLCanvasElement | null = null;

function buildAtlas() {
  if (atlas) return;
  atlas = document.createElement('canvas');
  atlas.width = 512;
  atlas.height = 256;
  const aCtx = atlas.getContext('2d')!;
  aCtx.imageSmoothingEnabled = false;

  let cx = 0, cy = 0, rowH = 0;
  for (const [name, lines] of Object.entries(T16)) {
    const h = lines.length;
    const w = lines[0].length;
    if (cx + w > atlas.width) { cx = 0; cy += rowH; rowH = 0; }
    drawAscii(aCtx, lines, cx, cy);
    SPRITES[name] = { sx: cx, sy: cy, sw: w, sh: h };
    cx += w;
    if (h > rowH) rowH = h;
  }
}

export function ensureAtlas() {
  buildAtlas();
}

function draw(ctx: CanvasRenderingContext2D, name: string, dx: number, dy: number) {
  buildAtlas();
  const s = SPRITES[name];
  if (!s || !atlas) return;
  ctx.drawImage(atlas, s.sx, s.sy, s.sw, s.sh, dx, dy, s.sw, s.sh);
}

export const Art = {
  TILE,
  draw,
  drawHouse,
  drawSpray,
  drawFlower,
  drawWeed,
  shade,
  FLOWER_COLORS,
};
