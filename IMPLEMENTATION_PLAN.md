# Gratitude Garden — Implementation Plan

## Context

A mobile-first PWA habit game. The player maintains a pixel art top-down garden (Harvest Moon / Pokémon style) by logging one gratitude entry per day. The garden visually reflects streak health — plants grow when you're consistent and wilt/die when you miss days.

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js 14 (App Router) + TypeScript |
| Game engine | Phaser.js 3.80 |
| Styling | Tailwind CSS (outside canvas) |
| Storage | localStorage only |
| PWA | `@ducanh2912/next-pwa` |

---

## Project Structure

```
gratitude-garden/
├── public/
│   ├── assets/
│   │   ├── tilesets/garden_tileset.png
│   │   ├── tilesets/flowers_tileset.png
│   │   ├── sprites/character.png
│   │   ├── sprites/fountain.png
│   │   └── tilemaps/garden.json
│   ├── icons/                          # 192x192, 512x512, apple-touch-icon
│   └── manifest.json
└── src/
    ├── app/
    │   ├── layout.tsx                  # PWA meta tags, viewport
    │   ├── page.tsx
    │   └── globals.css                 # Tailwind base + html/body height:100% overflow:hidden
    ├── components/
    │   ├── GardenPage.tsx              # Orchestrator: owns modal/journal state, EventBus subscriptions
    │   ├── PhaserGame.tsx              # dynamic(ssr:false) React wrapper that mounts/destroys Phaser
    │   ├── GratitudeModal.tsx
    │   ├── JournalSheet.tsx
    │   ├── JournalEntry.tsx
    │   └── JournalButton.tsx
    ├── game/
    │   ├── PhaserConfig.ts
    │   ├── scenes/
    │   │   ├── BootScene.ts            # Loads all assets → starts GardenScene
    │   │   └── GardenScene.ts
    │   ├── objects/
    │   │   ├── Plot.ts
    │   │   ├── Fountain.ts
    │   │   └── WanderingCharacter.ts
    │   ├── systems/
    │   │   └── PlotStateSystem.ts
    │   ├── events/
    │   │   └── GameEvents.ts           # GameEventBus singleton + event constants
    │   └── constants/
    │       ├── PlotConfig.ts           # Timer thresholds
    │       └── MapConfig.ts            # Tile dimensions, 5 plot positions
    ├── storage/
    │   ├── GardenStore.ts
    │   └── types.ts
    └── hooks/
        └── useGardenData.ts
```

---

## Packages

```json
{
  "dependencies": {
    "next": "14.2.x",
    "react": "18.3.x",
    "react-dom": "18.3.x",
    "phaser": "3.80.x",
    "@ducanh2912/next-pwa": "^10"
  },
  "devDependencies": {
    "typescript": "5.4.x",
    "tailwindcss": "3.4.x",
    "autoprefixer": "10.4.x",
    "postcss": "8.4.x"
  }
}
```

> **Note:** Phaser 3.60+ ships its own TypeScript definitions — no `@types/phaser` needed. Do NOT use Phaser 4 (API unstable).

---

## localStorage Schema

### `gg_garden_state`
```typescript
type PlotState = 'empty' | 'sprout' | 'budding' | 'blooming' | 'wilting' | 'dead';

interface PlotData {
  id: number;                  // 0–4
  state: PlotState;
  lastLoggedAt: number | null; // Unix ms
  streak: number;
  wiltLevel: 0 | 1 | 2;       // 0=healthy, 1=wilting, 2=severely wilted
  needsWeedClear: boolean;     // true when dead; cleared on first tap
}

interface GardenState {
  plots: PlotData[];           // always length 5
  lastUpdated: number;
}
```

### `gg_journal`
```typescript
interface JournalEntry {
  id: string;        // crypto.randomUUID()
  plotId: number;
  text: string;
  loggedAt: number;  // Unix ms
}
type Journal = JournalEntry[];
```

### `gg_settings` *(written at init — enables v1→v2 timing swap with no code change)*
```typescript
interface Settings {
  timingMode: 'minutes' | 'days';  // 'minutes' for v1 testing
  wiltAfterMinutes: number;        // default 3
  moreWiltAfterMinutes: number;    // default 5
  deadAfterMinutes: number;        // default 7
}
```

---

## Plot State Machine

```
EMPTY ──(submit entry)──► SPROUT (streak=1) / BUDDING (streak 2–3) / BLOOMING (streak ≥4)
  ▲                              │
  │                   t ≥ 3 min → WILTING (wiltLevel=1)
  │                   t ≥ 5 min → WILTING (wiltLevel=2)
  │                   t ≥ 7 min → DEAD (needsWeedClear=true, weed overlay appears)
  │                              │
  └──(tap → clear weeds → tap again → log entry)──┘
```

**State → sprite frame mapping:**
| State | Frame | Notes |
|-------|-------|-------|
| `empty` | 0 | Bare soil |
| `sprout` | 1 | Small green shoot |
| `budding` | 2 | Closed bud |
| `blooming` | 3–5 | Looping animation |
| `wilting` wiltLevel=1 | 4 | Drooping |
| `wilting` wiltLevel=2 | 5 | Severely drooping |
| `dead` | 6 | Brown stem + weed overlay sprite |

---

## React ↔ Phaser Bridge

**Rule: React and Phaser never share object references. All cross-boundary communication goes through `GameEventBus`.**

```typescript
// src/game/events/GameEvents.ts
export const GameEvents = {
  PLOT_TAPPED:        'plot_tapped',       // Phaser → React
  SUBMIT_GRATITUDE:   'submit_gratitude',  // React → Phaser
  PLOT_STATE_CHANGED: 'plot_state_changed',
} as const;

export const GameEventBus = new Phaser.Events.EventEmitter();
```

**Communication flow:**
```
[User taps plot]
  → GardenScene detects tap → emits PLOT_TAPPED { plotId, state }
  → GardenPage opens GratitudeModal

[User submits gratitude]
  → GardenPage writes to localStorage
  → emits SUBMIT_GRATITUDE { plotId, text }
  → GardenScene updates plot sprite
```

> `PhaserGame.tsx` must be loaded with `dynamic(() => import('./PhaserGame'), { ssr: false })` — Phaser accesses `window` on import and will crash during SSR.

---

## Phaser Config

```typescript
{
  type: Phaser.AUTO,
  pixelArt: true,                    // disables anti-aliasing
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 320,                      // 20 tiles × 16px
    height: 320,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 0 }, debug: false }
  }
}
```

---

## Wandering Character (v1 / v2 Interface)

```typescript
// ICharacterController — the v2 hook
interface ICharacterController {
  getNextVelocity(
    x: number, y: number,
    bounds: Phaser.Geom.Rectangle,
    delta: number
  ): { vx: number; vy: number };
}

// v1: WanderController — picks a random direction every 2–4s
// v2: PlayerController — reads keyboard/touch input
// Swap requires zero changes to WanderingCharacter:
//   character.setController(new PlayerController())
```

Walk animations: `char_walk_down`, `char_walk_up`, `char_walk_left`, `char_walk_right` (4 frames each direction).

---

## Plot Positions (MapConfig.ts)

```typescript
// World pixel coordinates (20×20 tile map, 16px tiles)
export const PLOT_POSITIONS = [
  { x: 48,  y: 48  },  // top-left
  { x: 224, y: 48  },  // top-right
  { x: 48,  y: 224 },  // bottom-left
  { x: 224, y: 224 },  // bottom-right
  { x: 136, y: 32  },  // center-top
];
export const FOUNTAIN_POSITION = { x: 160, y: 160 };
export const WALKABLE_BOUNDS = new Phaser.Geom.Rectangle(16, 16, 288, 288);
```

---

## Assets

| Asset | Source | License |
|-------|--------|---------|
| Plant growth sprites | LimeZu "Sprout Lands" (itch.io) | Free tier |
| Environment tileset | LimeZu "Modern Exteriors" (itch.io) | Free tier |
| Fallback tileset | Kenney "Tiny Town" (kenney.nl) | CC0 |

**Map editor:** Tiled (tiled.io, free, MIT) — build `garden.json` and export to `public/assets/tilemaps/`.

**Tilemap layers (bottom → top):** `Ground` → `Paths` → `PlotBeds` → `Fence` → `Decorations`

> Plot sprites are Phaser `Sprite` objects placed **on top of** the tilemap soil patches — independent of the tilemap. This keeps plot visuals updatable without touching the map.

---

## Dead Plot Two-Step Flow

1. User taps dead plot → `PLOT_TAPPED` fires with `state: 'dead'`
2. `GardenPage` sees `needsWeedClear === true` → opens modal in **"clear weeds"** mode (just a "Clear Weeds" button, no text field)
3. User taps "Clear Weeds" → `GardenStore.clearWeeds(plotId)` → plot resets to `EMPTY`
4. Modal closes. User taps again → normal gratitude flow → plot becomes `SPROUT`

---

## Implementation Phases

| Phase | Goal | How to verify |
|-------|------|---------------|
| 0 | Next.js scaffold + PWA manifest | `npm run dev` serves `/manifest.json`, no errors |
| 1 | Phaser canvas mounts in browser | Canvas fills screen, green placeholder rect, no `window` SSR error |
| 2 | Tilemap + static garden renders | Pixel art garden, fountain animates, 5 dirt patches visible |
| 3 | Storage layer + state machine | `gg_garden_state` key in localStorage; manual timestamp edit triggers wilting after 3 min |
| 4 | Plot sprites per state | Edit localStorage → correct sprite frame; blooming loops |
| 5 | Wandering character | Sprite wanders inside fence, plays directional walk anims |
| 6 | Tap → modal → submit | Plot updates visually + `gg_journal` entry written; dead plot two-step works |
| 7 | Journal slide-up sheet | All entries listed by date, smooth slide animation |
| 8 | PWA polish + iPhone test | Installs to home screen, works offline, state persists across app kills |

---

## Key Architectural Rules

1. **No SSR for Phaser.** Always load `PhaserGame` with `dynamic(..., { ssr: false })`.
2. **EventBus is the only bridge.** React and Phaser are decoupled — no shared refs.
3. **Storage is the source of truth.** React writes to localStorage first, then notifies Phaser.
4. **Timing lives in `gg_settings`.** Switching from minutes (v1 testing) to days (v2 production) is a data change only — no code deployment needed.
5. **`ICharacterController` enables v2 player control.** Swapping from wandering to player-controlled movement requires zero changes to `WanderingCharacter` or any scene code.
6. **Tilemap is pure decoration.** Plot game objects sit on top of tilemap soil patches but are independent sprites.

---

## Critical Files

| File | Purpose |
|------|---------|
| `src/game/scenes/GardenScene.ts` | Main scene: tilemap, plots, character, input |
| `src/game/events/GameEvents.ts` | EventBus — the only React↔Phaser bridge |
| `src/storage/GardenStore.ts` | All localStorage read/write |
| `src/components/GardenPage.tsx` | Top-level React orchestrator |
| `src/game/systems/PlotStateSystem.ts` | Timer-driven state transitions |
| `src/game/objects/WanderingCharacter.ts` | ICharacterController interface (v2 hook) |
| `public/assets/tilemaps/garden.json` | Built in Tiled — defines the visual map |
