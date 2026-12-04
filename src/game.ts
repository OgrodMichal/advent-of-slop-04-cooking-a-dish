// The state of one round and everything that changes it. No drawing and no DOM here.

import {
  BURN_TIME,
  COLD_WORTH,
  COOK_TIME,
  DISHES,
  FULL_TABLE_BONUS,
  ITEM_NAME,
  PLATEABLE,
  STATION_NAME,
  WARM_TIME,
  WORK,
  WORK_TIME,
  canAdd,
  canPlate,
  combine,
  cookOutput,
  dishOnPlate,
} from './data';
import type { Dish, DishId, ItemId, WorkStation } from './data';

export const MAP = [
  'YFCBM!OO#A#VY',
  'o...........1',
  'o...........2',
  'K..DS#SD....3',
  'K...........4',
  '#...........T',
  'YPWH#GG#L###Y',
] as const;
export const COLS = 13;
export const ROWS = MAP.length;

export const ROUND_TIME = 300;
const SPEED = 4.6;
const RADIUS = 0.3;
/** How fast the cook gets up to speed, and how fast she stops, in tiles per second squared. */
const ACCEL = 38;
const BRAKE = 30;
const DASH_TIME = 0.1;
const DASH_SPEED = 13;
const DASH_BRAKE = 60;
export const DASH_COOLDOWN = 0.55;
const THROW_SPEED = 8.5;
const THROW_UP = 4.4;
const GRAVITY = 16;
/** How much speed is left after a bounce off the floor and off a wall. */
const BOUNCE_FLOOR = 0.45;
const BOUNCE_WALL = 0.5;
const SLIDE_BRAKE = 9;

export type TileKind = 'floor' | 'decor' | 'counter' | 'crate' | 'plates' | 'store' | 'trash' | 'stove' | 'oven' | WorkStation;

export interface Item {
  type: ItemId;
  /** What lies on a plate, or what is in a pot or a pan. Empty for everything else. */
  parts: ItemId[];
  /** A pot or a pan: seconds on the fire in this phase. */
  t: number;
  phase: 'raw' | 'done' | 'burnt';
}

export const mk = (type: ItemId, parts: ItemId[] = []): Item => ({ type, parts, t: 0, phase: 'raw' });

export const isVessel = (item: Item): item is Item & { type: 'pot' | 'pan' } => item.type === 'pot' || item.type === 'pan';

export interface Tile {
  kind: TileKind;
  crate: ItemId | null;
  /** A place where one kind of finished dish is kept. */
  store: DishId | null;
  item: Item | null;
  /** Seconds of work done on the item, or seconds the oven has had it in this phase. */
  t: number;
  /** The oven only. */
  phase: 'idle' | 'cooking' | 'done' | 'burnt';
}

export interface Float {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  /** A comic burst, a speech bubble, or a small label. */
  kind: 'pow' | 'say' | 'tag';
  tilt: number;
  /** 1 is full size. */
  size: number;
}

/** Something that is not in the hands and not on a tile: thrown, bouncing, sliding, or lying on the floor. */
export interface Loose {
  item: Item;
  x: number;
  y: number;
  /** Height above the floor, in tiles. */
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Thrown and not yet touched the floor: it can still land on a counter or in a pot. */
  air: boolean;
  spin: number;
}

export type GameEvent =
  | 'help'
  | 'pick'
  | 'put'
  | 'combine'
  | 'worked'
  | 'cooked'
  | 'burnt'
  | 'stored'
  | 'wrong'
  | 'full'
  | 'dash'
  | 'throw'
  | 'land'
  | 'end';

export interface Game {
  tiles: Tile[][];
  player: {
    x: number;
    y: number;
    fx: number;
    fy: number;
    held: Item | null;
    moving: boolean;
    working: boolean;
    walk: number;
    vx: number;
    vy: number;
    dash: number;
    dashWait: number;
  };
  target: { x: number; y: number } | null;
  /** The station where work is going on. It goes on by itself while the cook stays at it. */
  workAt: { x: number; y: number } | null;
  loose: Loose[];
  /** Speed lines left behind by a dash. */
  puffs: { x: number; y: number; fx: number; fy: number; age: number }[];
  /** Counts down to the next sound word while working. */
  nextWord: number;
  wordSide: number;
  /** For every dish, the moments its finished ones were put away. */
  stored: Record<DishId, number[]>;
  /** What is put away is worth this much right now. Hot dishes lose worth as they cool. */
  score: number;
  /** Points for the time left when the whole list was done, or null when it never was. */
  early: number | null;
  /** Seconds since the cook called for help, or null when she never did. */
  help: number | null;
  /** What the helpers still have to put away, and when. */
  helpPlan: { at: number; dish: DishId }[];
  /** How many of each dish the helpers made. Those are the last ones put away, and are worth nothing. */
  helped: Record<DishId, number>;
  time: number;
  timeLeft: number;
  over: boolean;
  floats: Float[];
  events: GameEvent[];
}

export interface Input {
  mx: number;
  my: number;
}

const CRATES: Record<string, ItemId> = {
  F: 'flour',
  C: 'cabbage',
  B: 'beet',
  M: 'mushroom',
  P: 'poppy',
  W: 'wheat',
  H: 'honey',
  K: 'carp',
};
const KINDS: Record<string, TileKind> = {
  '.': 'floor',
  '#': 'counter',
  o: 'counter',
  Y: 'decor',
  D: 'board',
  S: 'stolnica',
  G: 'grinder',
  O: 'stove',
  A: 'stove',
  V: 'oven',
  L: 'plates',
  T: 'trash',
};
const STORES: Record<string, DishId> = { '!': 'barszcz', '1': 'pierogi', '2': 'karp', '3': 'makowiec', '4': 'kutia' };

const isWork = (kind: TileKind): kind is WorkStation => kind === 'board' || kind === 'stolnica' || kind === 'grinder';
/** Tiles where anything can be put down. */
const isSurface = (kind: TileKind): boolean => kind === 'counter' || kind === 'stove' || isWork(kind);

export const newGame = (): Game => ({
  tiles: MAP.map((row) =>
    [...row].map((ch): Tile => {
      const crate = CRATES[ch] ?? null;
      const store = STORES[ch] ?? null;
      const item = ch === 'O' || ch === 'o' ? mk('pot') : ch === 'A' ? mk('pan') : null;
      const kind = crate !== null ? 'crate' : store !== null ? 'store' : (KINDS[ch] ?? 'counter');
      return { kind, crate, store, item, t: 0, phase: 'idle' };
    }),
  ),
  player: { x: 6.5, y: 4.5, fx: 0, fy: -1, held: null, moving: false, working: false, walk: 0, vx: 0, vy: 0, dash: 0, dashWait: 0 },
  target: null,
  workAt: null,
  loose: [],
  puffs: [],
  nextWord: 0,
  wordSide: 1,
  stored: { barszcz: [], makowiec: [], kutia: [], pierogi: [], karp: [] },
  score: 0,
  early: null,
  help: null,
  helpPlan: [],
  helped: { barszcz: 0, makowiec: 0, kutia: 0, pierogi: 0, karp: 0 },
  time: 0,
  timeLeft: ROUND_TIME,
  over: false,
  floats: [],
  events: [],
});

/** From 1, just made, to 0, cold. */
export const warmth = (g: Game, storedAt: number): number => Math.max(0, 1 - (g.time - storedAt) / WARM_TIME);

export const worth = (g: Game, dish: Dish, storedAt: number): number =>
  Math.round(dish.points * (dish.hot ? COLD_WORTH + (1 - COLD_WORTH) * warmth(g, storedAt) : 1));

export const fullTable = (g: Game): boolean => DISHES.every((d) => g.stored[d.id].length >= d.target);

const total = (g: Game): number =>
  DISHES.reduce(
    (sum, d) =>
      sum +
      g.stored[d.id]
        .slice(0, g.stored[d.id].length - g.helped[d.id])
        .reduce((s, at) => s + worth(g, d, at), 0),
    0,
  ) +
  (fullTable(g) && g.help === null ? FULL_TABLE_BONUS : 0) +
  (g.early ?? 0);

/** How long the helpers need for everything. */
export const HELP_TIME = 10;

/** "I won't make it!": four more cooks come in, make whatever is missing, and the family can come. */
export const callHelp = (g: Game): void => {
  if (g.over || g.help !== null || fullTable(g)) return;
  const missing = DISHES.flatMap((d) => Array.from({ length: Math.max(0, d.target - g.stored[d.id].length) }, () => d.id));
  g.helpPlan = missing.map((dish, k) => ({ at: 1.6 + (k * 7.6) / Math.max(1, missing.length - 1), dish }));
  g.help = 0;
  g.workAt = null;
  pow(g, COLS / 2, ROWS / 2 - 0.6, 'POMOC NADCHODZI!', '#7be04a');
  g.events.push('help');
};

export const tileAt = (g: Game, x: number, y: number): Tile | null => g.tiles[y]?.[x] ?? null;

const solid = (g: Game, x: number, y: number): boolean => {
  const tile = tileAt(g, x, y);
  return tile === null || tile.kind !== 'floor';
};

const say = (g: Game, x: number, y: number, text: string, color = '#fffbe8', kind: Float['kind'] = 'tag'): void => {
  g.floats.push({ x, y, text, color, age: 0, kind, tilt: kind === 'pow' ? (Math.random() - 0.5) * 0.4 : 0, size: 1 });
};
const sayAt = (g: Game, tx: number, ty: number, text: string, color?: string, kind?: Float['kind']): void =>
  say(g, tx + 0.5, ty + 0.2, text, color, kind);
const pow = (g: Game, x: number, y: number, text: string, color = '#ffd91a'): void => say(g, x, y, text, color, 'pow');
/** The cook says why not. */
const refuse = (g: Game, text: string): void => {
  g.floats = g.floats.filter((f) => f.kind !== 'say');
  say(g, g.player.x, g.player.y - 0.85, text, '#ffffff', 'say');
  g.events.push('wrong');
};

const empty = (vessel: Item): void => {
  vessel.parts = [];
  vessel.t = 0;
  vessel.phase = 'raw';
};

/**
 * `held` meets `lying`: into the pot, onto the plate, or two things that go together.
 * Returns what is left in the hand and on the surface, or null when they do not go together.
 */
const merge = (held: Item, lying: Item): { held: Item | null; lying: Item | null } | null => {
  if (isVessel(held) && isVessel(lying)) return null;
  for (const [vessel, other, vesselHeld] of [
    [lying, held, false],
    [held, lying, true],
  ] as const) {
    if (!isVessel(vessel)) continue;
    if (other.type === 'plate') {
      const [content] = vessel.parts;
      if (vessel.phase !== 'done' || content === undefined || !canPlate(other.parts, content)) return null;
      other.parts.push(content);
      empty(vessel);
      return { held, lying };
    }
    if (vessel.phase !== 'raw' || !canAdd(vessel.type, vessel.parts, other.type)) return null;
    vessel.parts.push(other.type);
    vessel.t = 0;
    return vesselHeld ? { held, lying: null } : { held: null, lying };
  }
  if (lying.type === 'plate' && held.type !== 'plate') {
    if (!canPlate(lying.parts, held.type)) return null;
    lying.parts.push(held.type);
    return { held: null, lying };
  }
  if (held.type === 'plate' && lying.type !== 'plate') {
    if (!canPlate(held.parts, lying.type)) return null;
    held.parts.push(lying.type);
    return { held, lying: null };
  }
  const result = combine(held.type, lying.type);
  return result === null ? null : { held: null, lying: mk(result) };
};

const findTarget = (g: Game): { x: number; y: number } | null => {
  const p = g.player;
  const reach = 0.75;
  const probes: [number, number][] = [[p.x + p.fx * reach, p.y + p.fy * reach]];
  const alongX: [number, number] = [p.x + Math.sign(p.fx) * reach, p.y];
  const alongY: [number, number] = [p.x, p.y + Math.sign(p.fy) * reach];
  if (Math.abs(p.fx) >= Math.abs(p.fy)) probes.push(alongX, alongY);
  else probes.push(alongY, alongX);
  for (const [px, py] of probes) {
    const x = Math.floor(px);
    const y = Math.floor(py);
    const tile = tileAt(g, x, y);
    if (tile !== null && tile.kind !== 'floor' && tile.kind !== 'decor') return { x, y };
  }
  return null;
};

/** Move the cook by (dx, dy), out of anything solid, and take away the speed that went into it. */
const step = (g: Game, dx: number, dy: number): void => {
  const p = g.player;
  const fromX = p.x;
  const fromY = p.y;
  p.x += dx;
  p.y += dy;
  for (let ty = Math.floor(p.y) - 1; ty <= Math.floor(p.y) + 1; ty++) {
    for (let tx = Math.floor(p.x) - 1; tx <= Math.floor(p.x) + 1; tx++) {
      if (!solid(g, tx, ty)) continue;
      const nearX = Math.max(tx, Math.min(p.x, tx + 1));
      const nearY = Math.max(ty, Math.min(p.y, ty + 1));
      const ox = p.x - nearX;
      const oy = p.y - nearY;
      const d = Math.hypot(ox, oy);
      if (d >= RADIUS) continue;
      if (d === 0) {
        p.x = fromX;
        p.y = fromY;
        p.vx = 0;
        p.vy = 0;
        continue;
      }
      const nx = ox / d;
      const ny = oy / d;
      p.x = nearX + nx * RADIUS;
      p.y = nearY + ny * RADIUS;
      const into = p.vx * nx + p.vy * ny;
      if (into < 0) {
        p.vx -= into * nx;
        p.vy -= into * ny;
        if (into < -8) {
          pow(g, nearX, nearY - 0.3, 'BUM!', '#ff5a3c');
          g.events.push('land');
          p.dash = 0;
        }
      }
    }
  }
};

const move = (g: Game, dt: number, input: Input): void => {
  const p = g.player;
  let { mx, my } = input;
  const length = Math.hypot(mx, my);
  const steering = length > 0.15;
  if (steering) {
    p.fx = mx / length;
    p.fy = my / length;
    if (length > 1) {
      mx /= length;
      my /= length;
    }
  }
  p.dashWait = Math.max(0, p.dashWait - dt);
  if (p.dash > 0) {
    // No steering in the middle of a dash.
    p.dash -= dt;
    g.puffs.push({ x: p.x, y: p.y, fx: p.vx, fy: p.vy, age: 0 });
  } else {
    const wantX = steering ? mx * SPEED : 0;
    const wantY = steering ? my * SPEED : 0;
    const diffX = wantX - p.vx;
    const diffY = wantY - p.vy;
    const diff = Math.hypot(diffX, diffY);
    const rate = Math.hypot(p.vx, p.vy) > SPEED * 1.05 ? DASH_BRAKE : steering ? ACCEL : BRAKE;
    if (diff <= rate * dt) {
      p.vx = wantX;
      p.vy = wantY;
    } else {
      p.vx += (diffX / diff) * rate * dt;
      p.vy += (diffY / diff) * rate * dt;
    }
  }
  const speed = Math.hypot(p.vx, p.vy);
  p.moving = speed > 0.4;
  if (p.moving) p.walk += (dt * speed) / SPEED;
  const parts = Math.max(1, Math.ceil((speed * dt) / 0.2));
  for (let i = 0; i < parts; i++) step(g, (p.vx * dt) / parts, (p.vy * dt) / parts);
};

/** The work key: start chopping, kneading or grinding what lies in front, putting it down first if need be. */
export const startWork = (g: Game): void => {
  if (g.over || g.help !== null) return;
  const p = g.player;
  g.target = findTarget(g);
  const tile = g.target === null ? null : tileAt(g, g.target.x, g.target.y);
  const where = (type: ItemId): string | null => {
    for (const station of ['board', 'stolnica', 'grinder'] as const) {
      if (WORK[station][type] !== undefined) return `${ITEM_NAME[type]}: ${STATION_NAME[station]}`;
    }
    return null;
  };
  const no = (text: string): void => refuse(g, text);
  if (g.target === null || tile === null || !isWork(tile.kind)) {
    const hint = p.held === null ? null : where(p.held.type);
    return no(hint ?? 'Podejdź do deski, stolnicy albo maszynki');
  }
  const rules = WORK[tile.kind];
  if (tile.item === null && p.held !== null) {
    if (rules[p.held.type] === undefined) return no(where(p.held.type) ?? 'Z tym nic się tu nie zrobi');
    tile.item = p.held;
    tile.t = 0;
    p.held = null;
    g.events.push('put');
  }
  if (tile.item === null) return no('Najpierw coś tu połóż');
  if (rules[tile.item.type] === undefined) return no(where(tile.item.type) ?? 'To już gotowe');
  g.workAt = g.target;
};

/** A short burst of speed in the direction the cook faces. She slides a little after it. */
export const dash = (g: Game): void => {
  const p = g.player;
  if (g.over || g.help !== null || p.dashWait > 0) return;
  p.dash = DASH_TIME;
  p.dashWait = DASH_COOLDOWN;
  p.vx = p.fx * DASH_SPEED;
  p.vy = p.fy * DASH_SPEED;
  g.events.push('dash');
};

/** Throw what is in the hands, in an arc. It lands on the first thing it reaches, if it fits there, or bounces. */
export const throwItem = (g: Game): void => {
  const p = g.player;
  if (g.over || g.help !== null || p.held === null) return;
  if (p.held.type === 'plate' || isVessel(p.held)) return refuse(g, 'Tym się nie rzuca!');
  g.loose.push({
    item: p.held,
    x: p.x + p.fx * 0.3,
    y: p.y + p.fy * 0.3,
    z: 0.45,
    vx: p.fx * THROW_SPEED + p.vx * 0.4,
    vy: p.fy * THROW_SPEED + p.vy * 0.4,
    vz: THROW_UP,
    air: true,
    spin: 0,
  });
  p.held = null;
  g.events.push('throw');
};

/** The dish that this is, finished: on its own, in a bowl, or still in the pot it was cooked in. */
const dishOf = (item: Item): Dish | null => {
  if (item.type === 'plate') return dishOnPlate(item.parts);
  if (isVessel(item)) return item.phase === 'done' ? dishOnPlate(item.parts) : null;
  return dishOnPlate([item.type]);
};

/**
 * A finished dish goes to its place. Soup stays in its pot and the pot goes with it; a pan, or a pot of
 * anything else, is emptied and stays in the hands. True when the item itself is gone.
 */
const putAway = (g: Game, item: Item, tx: number, ty: number): boolean => {
  const dish = dishOf(item);
  if (dish === null) return false;
  const keeps = isVessel(item) && dish.id !== 'barszcz';
  const before = fullTable(g);
  g.stored[dish.id].push(g.time);
  if (keeps) empty(item);
  g.events.push('stored');
  sayAt(g, tx - 0.3, ty, `+${dish.points}`, '#ffd91a', 'pow');
  if (!before && fullTable(g)) {
    // Everything is ready: the family is at the door. The time left is worth a point for every two seconds.
    g.early = Math.floor(g.timeLeft / 2);
    g.timeLeft = Math.min(g.timeLeft, 1.4);
    pow(g, COLS / 2, ROWS / 2, `KOMPLET NA STOLE! +${FULL_TABLE_BONUS + g.early}`, '#7be04a');
    g.events.push('full');
  }
  return !keeps;
};

/** A thrown item reaches a tile that is not floor. True when the tile took it. */
const land = (g: Game, item: Item, tx: number, ty: number): boolean => {
  const tile = tileAt(g, tx, ty);
  if (tile === null) return false;
  if (tile.kind === 'trash') return true;
  if (tile.kind === 'store') {
    if (dishOf(item)?.id !== tile.store) return false;
    putAway(g, item, tx, ty);
    return true;
  }
  if (tile.kind === 'oven') {
    if (tile.item !== null || cookOutput('oven', [item.type]) === null) return false;
    tile.item = item;
    tile.phase = 'cooking';
    tile.t = 0;
    return true;
  }
  if (!isSurface(tile.kind)) return false;
  if (tile.item === null) {
    tile.item = item;
    tile.t = 0;
    return true;
  }
  const merged = merge(item, tile.item);
  if (merged === null || merged.held !== null) return false;
  if (merged.lying !== tile.item) {
    tile.t = 0;
    if (merged.lying !== null) sayAt(g, tx, ty, ITEM_NAME[merged.lying.type]);
  }
  tile.item = merged.lying;
  return true;
};

/** Everything loose: gravity, bounces off the floor and the furniture, sliding to a stop, and the cook's feet. */
const tumble = (g: Game, dt: number): void => {
  const p = g.player;
  g.loose = g.loose.filter((o) => {
    // Kicked along by the cook.
    const px = o.x - p.x;
    const py = o.y - p.y;
    const gap = Math.hypot(px, py);
    const pace = Math.hypot(p.vx, p.vy);
    if (o.z < 0.15 && !o.air && gap < RADIUS + 0.18 && gap > 0 && pace > 1 && p.vx * px + p.vy * py > 0) {
      o.vx = p.vx * 1.2 + (px / gap) * 1.5;
      o.vy = p.vy * 1.2 + (py / gap) * 1.5;
      o.vz = 1.2 + pace * 0.12;
    }

    const resting = o.z === 0 && o.vz === 0;
    if (resting && o.vx === 0 && o.vy === 0) return true;
    if (!resting) {
      o.vz -= GRAVITY * dt;
      o.z += o.vz * dt;
      if (o.z <= 0) {
        o.z = 0;
        o.air = false;
        if (o.vz < -1.5) {
          o.vz *= -BOUNCE_FLOOR;
          o.vx *= 0.7;
          o.vy *= 0.7;
          g.events.push('land');
        } else o.vz = 0;
      }
    } else {
      const speed = Math.hypot(o.vx, o.vy);
      const left = Math.max(0, speed - SLIDE_BRAKE * dt);
      o.vx = speed === 0 ? 0 : (o.vx / speed) * left;
      o.vy = speed === 0 ? 0 : (o.vy / speed) * left;
    }
    o.spin += Math.hypot(o.vx, o.vy) * dt * 2.2;

    const parts = Math.max(1, Math.ceil((Math.hypot(o.vx, o.vy) * dt) / 0.2));
    for (let i = 0; i < parts; i++) {
      const nx = o.x + (o.vx * dt) / parts;
      const ny = o.y + (o.vy * dt) / parts;
      if (!solid(g, Math.floor(nx), Math.floor(ny))) {
        o.x = nx;
        o.y = ny;
        continue;
      }
      if ((o.air || o.z > 0.25) && land(g, o.item, Math.floor(nx), Math.floor(ny))) {
        g.events.push('land');
        pow(g, nx, ny - 0.2, 'PAC!', '#ffffff');
        return false;
      }
      const hitX = solid(g, Math.floor(nx), Math.floor(o.y));
      const hitY = solid(g, Math.floor(o.x), Math.floor(ny));
      if (hitX || !hitY) o.vx *= -BOUNCE_WALL;
      if (hitY || !hitX) o.vy *= -BOUNCE_WALL;
      o.air = false;
      if (Math.hypot(o.vx, o.vy) > 2) g.events.push('land');
      break;
    }
    return true;
  });
};

export const update = (g: Game, dt: number, input: Input): void => {
  if (g.over) return;
  g.time += dt;
  if (g.help !== null) {
    // The helpers are at it: the cook stands back, the clock waits, and the dishes arrive one after another.
    g.help += dt;
    input = { mx: 0, my: 0 };
    while (g.helpPlan[0] !== undefined && g.helpPlan[0].at <= g.help) {
      const dish = g.helpPlan.shift()?.dish;
      if (dish === undefined) break;
      g.stored[dish].push(g.time);
      g.helped[dish] += 1;
      g.events.push('stored');
      g.tiles.forEach((row, ty) =>
        row.forEach((tile, tx) => {
          if (tile.kind === 'store' && tile.store === dish) sayAt(g, tx - 0.3, ty, 'GOTOWE!', '#7be04a', 'pow');
        }),
      );
    }
    if (g.help >= HELP_TIME) {
      g.over = true;
      g.events.push('end');
      return;
    }
  } else g.timeLeft -= dt;
  if (g.timeLeft <= 0) {
    g.timeLeft = 0;
    g.over = true;
    g.events.push('end');
    return;
  }

  move(g, dt, input);
  tumble(g, dt);
  g.target = findTarget(g);

  // Work, once started, goes on while the cook stays at the station.
  const p = g.player;
  p.working = false;
  if (g.workAt !== null) {
    const { x, y } = g.workAt;
    const tile = tileAt(g, x, y);
    const output = tile !== null && isWork(tile.kind) && tile.item !== null ? WORK[tile.kind][tile.item.type] : undefined;
    if (tile === null || !isWork(tile.kind) || tile.item === null || output === undefined || g.target?.x !== x || g.target.y !== y) {
      g.workAt = null;
    } else {
      p.working = true;
      tile.t += dt;
      g.nextWord -= dt;
      if (g.nextWord <= 0) {
        g.nextWord = 0.55;
        const word = tile.kind === 'board' ? 'CIACH!' : tile.kind === 'stolnica' ? 'PAC!' : 'TRRR!';
        // Small and beside the station, by turns left and right, so the progress bar above it stays in view.
        g.wordSide = -g.wordSide;
        pow(g, x + 0.5 + g.wordSide * 0.95, y + 0.75 + Math.random() * 0.2, word, '#ffffff');
        const made = g.floats.at(-1);
        if (made !== undefined) made.size = 0.7;
      }
      if (tile.t >= WORK_TIME[tile.kind]) {
        tile.item.type = output;
        tile.t = 0;
        g.workAt = null;
        g.events.push('worked');
        sayAt(g, x, y, ITEM_NAME[output]);
      }
    }
  }

  // Heat: a pot or a pan on a burner with everything for something in it, and the oven. Then it burns.
  g.tiles.forEach((row, y) =>
    row.forEach((tile, x) => {
      const it = tile.item;
      if (it === null) return;
      if (tile.kind === 'stove' && isVessel(it)) {
        if (it.phase === 'raw') {
          const output = cookOutput(it.type, it.parts);
          if (output === null) return;
          it.t += dt;
          if (it.t >= COOK_TIME[it.type]) {
            it.parts = [output];
            it.phase = 'done';
            it.t = 0;
            g.events.push('cooked');
            sayAt(g, x, y, 'GOTOWE!', '#7be04a', 'pow');
          }
        } else if (it.phase === 'done') {
          it.t += dt;
          if (it.t >= BURN_TIME) {
            it.parts = ['burnt'];
            it.phase = 'burnt';
            g.events.push('burnt');
            sayAt(g, x, y, 'SPALONE!', '#ff5a3c', 'pow');
          }
        }
      } else if (tile.kind === 'oven') {
        tile.t += dt;
        const output = cookOutput('oven', [it.type]);
        if (tile.phase === 'cooking' && tile.t >= COOK_TIME.oven && output !== null) {
          it.type = output;
          tile.phase = 'done';
          tile.t = 0;
          g.events.push('cooked');
          sayAt(g, x, y, 'GOTOWE!', '#7be04a', 'pow');
        } else if (tile.phase === 'done' && tile.t >= BURN_TIME) {
          it.type = 'burnt';
          tile.phase = 'burnt';
          g.events.push('burnt');
          sayAt(g, x, y, 'SPALONE!', '#ff5a3c', 'pow');
        }
      }
    }),
  );

  g.score = total(g);

  for (const float of g.floats) float.age += dt;
  g.floats = g.floats.filter((f) => f.age < (f.kind === 'pow' ? 1 : 1.6));
  for (const puff of g.puffs) puff.age += dt;
  g.puffs = g.puffs.filter((f) => f.age < 0.3);
};

/** The grab key: take, put down, combine, fill a bowl or put a dish away, depending on what is in front. */
export const interact = (g: Game): void => {
  if (g.over || g.help !== null) return;
  const p = g.player;
  const held = p.held;

  // With empty hands, what lies on the floor at the feet, or flies past, comes first.
  if (held === null) {
    const near = g.loose
      .map((o) => ({ o, d: Math.hypot(o.x - (p.x + p.fx * 0.3), o.y - (p.y + p.fy * 0.3)) }))
      .filter((c) => c.d < 0.8 && c.o.z < 0.7)
      .sort((a, b) => a.d - b.d)[0];
    if (near !== undefined) {
      g.loose = g.loose.filter((o) => o !== near.o);
      p.held = near.o.item;
      g.events.push('pick');
      return;
    }
  }

  if (g.target === null) return;
  const { x, y } = g.target;
  const tile = tileAt(g, x, y);
  if (tile === null) return;
  const no = (text: string): void => refuse(g, text);

  if (tile.kind === 'crate' && tile.crate !== null) {
    if (held === null) {
      p.held = mk(tile.crate);
      g.events.push('pick');
    } else if (held.type === 'plate' && canPlate(held.parts, tile.crate)) {
      held.parts.push(tile.crate);
      g.events.push('combine');
    } else if (isVessel(held) && held.phase === 'raw' && canAdd(held.type, held.parts, tile.crate)) {
      held.parts.push(tile.crate);
      held.t = 0;
      g.events.push('combine');
    } else no('Ręce zajęte');
    return;
  }
  if (tile.kind === 'plates') {
    if (held === null) {
      p.held = mk('plate');
      g.events.push('pick');
    } else if (held.type === 'plate' && held.parts.length === 0) {
      p.held = null;
      g.events.push('put');
    } else if (PLATEABLE.has(held.type)) {
      p.held = mk('plate', [held.type]);
      g.events.push('combine');
    } else no(isVessel(held) ? 'Najpierw weź talerz' : 'Tego nie podajemy');
    return;
  }
  if (tile.kind === 'trash') {
    if (held === null) return;
    if (isVessel(held)) {
      if (held.parts.length === 0) return;
      empty(held);
    } else p.held = null;
    g.events.push('put');
    sayAt(g, x, y, 'Do kosza');
    return;
  }
  if (tile.kind === 'store') {
    if (held === null) return;
    const dish = dishOf(held);
    if (dish === null) {
      const raw = isVessel(held) && held.phase === 'raw' && held.parts.length > 0;
      return no(raw ? 'Jeszcze surowe!' : held.type === 'burnt' || held.phase === 'burnt' ? 'Spalonego nie podam!' : 'To jeszcze nie danie!');
    }
    if (dish.id !== tile.store) return no(`${dish.name}: ${dish.store}!`);
    if (putAway(g, held, x, y)) p.held = null;
    return;
  }

  if (tile.kind === 'oven') {
    if (tile.item === null) {
      if (held === null) return;
      if (cookOutput('oven', [held.type]) === null) return no('To nie do pieca');
      tile.item = held;
      tile.phase = 'cooking';
      tile.t = 0;
      p.held = null;
      g.events.push('put');
      return;
    }
    if (held === null) {
      p.held = tile.item;
      g.events.push('pick');
    } else if (held.type === 'plate' && tile.phase === 'done' && canPlate(held.parts, tile.item.type)) {
      held.parts.push(tile.item.type);
      g.events.push('combine');
    } else return no(tile.phase === 'cooking' ? 'Jeszcze chwila' : 'Ręce zajęte');
    tile.item = null;
    tile.phase = 'idle';
    tile.t = 0;
    return;
  }

  // A counter, a burner, or a work station used as a counter.
  if (tile.item === null) {
    if (held === null) return;
    tile.item = held;
    tile.t = 0;
    p.held = null;
    g.events.push('put');
    return;
  }
  if (held === null) {
    p.held = tile.item;
    tile.item = null;
    tile.t = 0;
    g.events.push('pick');
    return;
  }
  const before = tile.item;
  const merged = merge(held, before);
  if (merged === null) {
    const vessel = isVessel(before) ? before : isVessel(held) ? held : null;
    return no(vessel !== null && vessel.phase === 'raw' && cookOutput(vessel.type, vessel.parts) !== null ? 'Jeszcze surowe' : 'To nie pasuje');
  }
  p.held = merged.held;
  tile.item = merged.lying;
  if (merged.lying !== before) {
    tile.t = 0;
    if (merged.lying !== null) sayAt(g, x, y, ITEM_NAME[merged.lying.type]);
  }
  g.events.push('combine');
};
