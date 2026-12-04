// What happens when the cooking is over: the family of ten arrives, moves the tables together, brings a big tree
// and the presents, lays the table with what was cooked, sits down, and starts to argue.

import { DISHES } from './data';
import type { DishId } from './data';
import { INK, LIFT, LIGHTS, T, WALL, box, circ, drawDish, drawItem, drawPerson, drawStore, ell, line } from './draw';
import type { Extra, Look } from './draw';
import { mk } from './game';
import type { Game } from './game';

type C = CanvasRenderingContext2D;

const FAMILY: readonly Look[] = [
  { dress: '#7a4a1c', head: 'bald', hair: '#d9d9d9', apron: false, mustache: true, scale: 1 },
  { dress: '#1f9d4d', head: 'hair', hair: '#3a2a1e', apron: false, mustache: true, scale: 1.05 },
  { dress: '#c2408f', head: 'hair', hair: '#8a4a1c', apron: false, mustache: false, scale: 0.98 },
  { dress: '#4a5568', head: 'hair', hair: '#1a1210', apron: false, mustache: true, scale: 1.08 },
  { dress: '#7b3fb5', head: 'hair', hair: '#f2b632', apron: false, mustache: false, scale: 0.98 },
  { dress: '#2d9fb5', head: 'hair', hair: '#e0661e', apron: false, mustache: false, scale: 1 },
  { dress: '#ff8a1f', head: 'hair', hair: '#1a1210', apron: false, mustache: false, scale: 0.95 },
  { dress: '#e0162b', head: 'hair', hair: '#f2b632', apron: false, mustache: false, scale: 0.72 },
  { dress: '#3f77b5', head: 'hair', hair: '#5e2f10', apron: false, mustache: false, scale: 0.72 },
  { dress: '#0f7a3d', head: 'hair', hair: '#c9c9c9', apron: false, mustache: false, scale: 0.95 },
];

/** When the argument starts, and how long one line stays. */
const ARGUE = 9.8;
const LINE_TIME = 1.7;
/** After this the result can be shown. */
export const FINALE_LENGTH = 19;

const LINES = [
  'Paliwo znowu po osiem złotych!',
  'A za moich czasów było po trzy!',
  'To wszystko przez Trybunał!',
  'Jaki Trybunał?! Przez akcyzę!',
  'Trybunał to nie jest żaden Trybunał!',
  'Jest! Czytałem wyrok!',
  'Którego nie opublikowali!',
  'Diesel droższy od benzyny, skandal!',
  'To kup sobie elektryka!',
  'A prąd to niby za darmo?!',
  'Ty się na konstytucji nie znasz!',
  'A ty na cenach ropy!',
  'Mamo, on znowu zaczyna!',
  'Podaj barszcz i nie zmieniaj tematu!',
];
const COOK_LINES = ['Przy stole nie ma polityki!', 'Kto chce jeszcze pierogów?', 'Karp stygnie!', 'Zaśpiewajmy lepiej kolędę!'];
/** Who speaks, in turn: never the same side of the table twice in a row. */
const SPEAKERS = [1, 0, 3, 4, 9, 2, 5, 6, 0, 7, 3, 8];

type Key = readonly [t: number, x: number, y: number];

const seat = (i: number): readonly [number, number] => [3.9 + Math.floor(i / 2) * 1.3, i % 2 === 0 ? 3.0 : 4.62];

/** Where the two halves of the table are, by their middles. They meet at 6.5. */
const halves = (t: number): readonly [number, number] => {
  const k = Math.max(0, Math.min(1, (t - 1.6) / 1.8));
  const ease = k * k * (3 - 2 * k);
  return [2.8 + (4.75 - 2.8) * ease, 10.2 + (8.25 - 10.2) * ease];
};

const TREE: readonly [number, number] = [10.85, 5.38];

const KEYS: readonly (readonly Key[])[] = FAMILY.map((_, i) => {
  const popAt = 0.4 + i * 0.1;
  const keys: Key[] = [[popAt, 2.4 + i * 0.82, 5.25 + (i % 2) * 0.22]];
  if (i < 4) {
    // Two for each half of the table: one in front of it, one behind.
    const left = i < 2;
    const side = i % 2 === 0 ? 1 : -1;
    const y = i % 2 === 0 ? 4.62 : 3.02;
    keys.push([1.6, (left ? 2.8 : 10.2) + side * (left ? -1 : 1) * 1.1, y], [3.4, (left ? 4.75 : 8.25) + side * (left ? -1 : 1) * 1.1, y]);
  } else if (i < 6) {
    // The tree, carried between two.
    const off = i === 4 ? -0.75 : 0.75;
    keys.push([2.6, 6.6 + off, 5.3], [4.6, TREE[0] - 0.4 + off * 0.9, 5.2 + (i === 4 ? 0.3 : -0.25)], [5.3, TREE[0] - 0.4 + off * 0.9, 5.2 + (i === 4 ? 0.3 : -0.25)]);
  } else if (i < 8) {
    keys.push([4.6, 9.3 + (i - 6) * 0.7, 5.55], [6.6, 9.3 + (i - 6) * 0.7, 5.55]);
  } else {
    // To where the dishes are kept, and back to the table.
    keys.push([4.0, 11.3, 1.5 + (i - 8) * 1.1], [5.6, 11.3, 1.5 + (i - 8) * 1.1], [7.0, 9.6, i === 8 ? 4.65 : 3.0]);
  }
  const last = keys.at(-1);
  if (last !== undefined) keys.push([Math.max(7.4, last[0]), last[1], last[2]]);
  const [sx, sy] = seat(i);
  keys.push([9.4, sx, sy]);
  return keys;
});

const where = (i: number, t: number): { x: number; y: number; fx: number; fy: number; moving: boolean; shown: number } => {
  const keys = KEYS[i] ?? [];
  const first = keys[0];
  if (first === undefined) return { x: 0, y: 0, fx: 0, fy: 1, moving: false, shown: 0 };
  const shown = Math.max(0, Math.min(1, (t - first[0]) / 0.18));
  let from = first;
  for (const to of keys.slice(1)) {
    if (t < to[0]) {
      const k = (t - from[0]) / Math.max(0.001, to[0] - from[0]);
      const dx = to[1] - from[1];
      const dy = to[2] - from[2];
      const d = Math.hypot(dx, dy);
      const moving = d > 0.05 && t >= from[0];
      const kk = Math.max(0, k);
      return { x: from[1] + dx * kk, y: from[2] + dy * kk, fx: moving ? dx / d : 0, fy: moving ? dy / d : 1, moving, shown };
    }
    from = to;
  }
  // Seated: those behind the table look at us, those in front of it show their backs.
  return { x: from[1], y: from[2], fx: 0, fy: i % 2 === 0 ? 1 : -1, moving: false, shown };
};

/** A table with a white cloth and a red runner, its middle at `cx` tiles and `w` tiles wide. */
const drawTable = (c: C, cx: number, w: number): void => {
  const x = (cx - w / 2) * T;
  const top = WALL + 3.25 * T - LIFT;
  const width = w * T;
  c.lineWidth = 3;
  for (const leg of [x + 10, x + width - 18]) box(c, leg, top + T, 8, LIFT + 16, 2, '#7a4a1c');
  box(c, x, top + T - 10, width, LIFT + 4, 4, '#e9e4d6');
  // The hem of the cloth.
  c.fillStyle = '#e0162b';
  c.fillRect(x + 2, top + T + LIFT - 12, width - 4, 4);
  box(c, x, top, width, T, 8, '#ffffff');
  c.fillStyle = '#e0162b';
  c.fillRect(x + 6, top + T / 2 - 9, width - 12, 18);
  c.fillStyle = '#ffd91a';
  c.fillRect(x + 6, top + T / 2 - 9, width - 12, 3);
  c.fillRect(x + 6, top + T / 2 + 6, width - 12, 3);
};

const drawTree = (c: C, x: number, baseY: number, tilt: number, now: number): void => {
  c.save();
  c.translate(x, baseY);
  c.rotate(tilt);
  c.lineWidth = 3;
  box(c, -9, -16, 18, 18, 3, '#8a4a1c');
  for (const [top, half] of [
    [-50, 46],
    [-84, 37],
    [-116, 27],
  ] as const) {
    c.beginPath();
    c.moveTo(0, top - 44);
    c.lineTo(half, top + 38);
    c.lineTo(-half, top + 38);
    c.closePath();
    c.fillStyle = '#1f9d4d';
    c.fill();
    c.strokeStyle = INK;
    c.stroke();
  }
  for (const [i, [dx, dy]] of (
    [
      [-26, -22],
      [0, -30],
      [27, -20],
      [-16, -52],
      [14, -58],
      [-20, -84],
      [0, -76],
      [19, -88],
      [-9, -112],
      [9, -118],
      [0, -140],
      [-34, -16],
      [36, -16],
    ] as const
  ).entries()) {
    const on = Math.floor(now * 2.5 + i) % 3 !== 0;
    c.lineWidth = 2;
    circ(c, dx, dy, 5, on ? (LIGHTS[i % LIGHTS.length] ?? '#fff') : '#0f5a2c', on ? INK : null);
  }
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 15 : 6.5;
    c.lineTo(Math.cos(a) * r, -166 + Math.sin(a) * r);
  }
  c.closePath();
  c.fillStyle = '#ffd91a';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.5;
  c.stroke();
  c.restore();
};

const PRESENTS = [
  [-62, -4, 30, 28, '#e0162b', '#ffd91a'],
  [-32, 6, 24, 22, '#2d7fd6', '#ffffff'],
  [22, 8, 28, 22, '#ffd91a', '#e0162b'],
  [-88, 8, 22, 20, '#7b3fb5', '#ffd91a'],
] as const;

const pop = (t: number, at: number): number => {
  const k = Math.max(0, Math.min(1, (t - at) / 0.2));
  return k === 0 ? 0 : k + Math.sin(k * Math.PI) * 0.25;
};

/** What to add to the kitchen `t` seconds after the cooking stopped. It also walks the cook to the table. */
export const finale = (g: Game, t: number, now: number): Extra => {
  const actors: Extra['actors'] = [];
  const bubbles: Extra['bubbles'] = [];
  const places = FAMILY.map((_, i) => where(i, t));

  // Who is speaking now. Every fifth line is the cook's.
  const turn = t < ARGUE ? -1 : Math.floor((t - ARGUE) / LINE_TIME);
  const cookSpeaks = turn >= 0 && turn % 5 === 4;
  const speaker = turn < 0 || cookSpeaks ? -1 : (SPEAKERS[turn % SPEAKERS.length] ?? 0);
  const answering = turn < 1 ? -1 : (SPEAKERS[(turn - 1) % SPEAKERS.length] ?? 0);

  const burst = (x: number, y: number, text: string, from: number, color: string): void => {
    if (t >= from && t < from + 1) bubbles.push({ x, y, text, color, age: t - from, kind: 'pow', tilt: -0.08, size: 1.2 });
  };
  burst(6.5, 5.6, 'DING DONG!', 0, '#ffd91a');
  burst(6.5, 3.4, 'SZUR!', 1.0, '#ffffff');
  burst(4.6, 3.5, 'SZUR!', 2.2, '#ffffff');
  burst(9.4, 4.6, 'WESOŁYCH ŚWIĄT!', 5.3, '#7be04a');

  // The table: two halves pushed together.
  if (t > 1.4) {
    const [left, right] = halves(t);
    const joined = t >= 3.4;
    actors.push({
      y: 4.2,
      draw: ((c: C) => {
        if (joined) drawTable(c, 6.5, 7);
        else {
          drawTable(c, left, 3.5);
          drawTable(c, right, 3.5);
        }
        if (!joined) return;
        // What was cooked, set out along the table, and two candles.
        const set: DishId[] = DISHES.flatMap((d) => Array.from({ length: Math.min(3, g.stored[d.id].length) }, () => d.id));
        const top = WALL + 3.25 * T - LIFT + T / 2;
        set.forEach((id, k) => {
          const scale = pop(t, 6 + k * 0.25);
          if (scale === 0) return;
          const x = (3.45 + (set.length === 1 ? 3.05 : (k * 6.1) / (set.length - 1))) * T;
          c.save();
          c.translate(x, top - 2);
          c.scale(scale, scale);
          if (id === 'barszcz') drawItem(c, { ...mk('pot', ['barszcz']), phase: 'done' }, 0, 0, 46);
          else if (id === 'kutia') drawDish(c, 'kutia', 0, 0, 38);
          else drawStore(c, id, 1, 0, 0, 44);
          c.restore();
        });
        if (set.length === 0 && t > 6.5) {
          c.font = "20px 'Bangers', Impact, sans-serif";
          c.textAlign = 'center';
          c.fillStyle = INK;
          c.fillText('PUSTO...', 6.5 * T, top + 2);
        }
      }),
    });
  }

  // The tree: carried in lying down, then stood up in the corner.
  if (t > 2.6) {
    const a = places[4];
    const b = places[5];
    const standing = Math.max(0, Math.min(1, (t - 4.6) / 0.5));
    const carriedX = a !== undefined && b !== undefined ? ((a.x + b.x) / 2) * T : 0;
    const carriedY = a !== undefined && b !== undefined ? WALL + ((a.y + b.y) / 2) * T - 16 : 0;
    const x = carriedX + (TREE[0] * T - carriedX) * standing;
    const y = carriedY + (WALL + TREE[1] * T + 6 - carriedY) * standing;
    actors.push({ y: t < 4.6 ? 5.45 : TREE[1], draw: ((c: C) => drawTree(c, x + (1 - standing) * 60, y, -1.35 * (1 - standing), now)) });
    actors.push({
      y: TREE[1] + 0.2,
      draw: ((c: C) => {
        PRESENTS.forEach(([dx, dy, w, h, fill, ribbon], k) => {
          const scale = pop(t, 5.5 + k * 0.3);
          if (scale === 0) return;
          c.save();
          c.translate(TREE[0] * T + dx + w / 2, WALL + TREE[1] * T + dy + h);
          c.scale(scale, scale);
          c.lineWidth = 2.5;
          box(c, -w / 2, -h, w, h, 3, fill);
          c.fillStyle = ribbon;
          c.fillRect(-2.5, -h + 1.5, 5, h - 3);
          c.fillRect(-w / 2 + 1.5, -h / 2 - 2.5, w - 3, 5);
          ell(c, -5, -h - 3, 5, 3.5, -0.5, ribbon);
          ell(c, 5, -h - 3, 5, 3.5, 0.5, ribbon);
          c.restore();
        });
      }),
    });
  }

  // The family.
  FAMILY.forEach((look, i) => {
    const at = places[i];
    if (at === undefined || at.shown === 0) return;
    const talking = i === speaker;
    const cross = i === answering && Math.floor(now * 3) % 2 === 0;
    actors.push({
      y: at.y,
      draw: ((c: C) => {
        drawPerson(
          c,
          { ...look, scale: look.scale * at.shown },
          { x: at.x, y: at.y, fx: at.fx, fy: at.fy, walk: at.moving ? t : null, busy: talking || cross, lean: 0, held: null },
          now,
        );
        if ((talking || cross) && t > ARGUE) {
          // Steam coming off an angry head.
          for (const side of [-1, 1]) line(c, [at.x * T + side * 16, WALL + at.y * T - 52, at.x * T + side * 22, WALL + at.y * T - 60], '#e0162b', 3);
        }
      }),
    });
    if (talking) {
      const text = LINES[turn % LINES.length] ?? '';
      bubbles.push({ x: at.x, y: at.y - 1.42, text, color: '#ffffff', age: t - ARGUE - turn * LINE_TIME, kind: 'say', tilt: 0, size: 1 });
    }
  });

  // The cook comes to the head of the table and tries to keep the peace.
  const p = g.player;
  const k = Math.max(0, Math.min(1, (t - 7) / 2));
  const start = cookStart.get(g) ?? { x: p.x, y: p.y };
  cookStart.set(g, start);
  p.x = start.x + (11.05 - start.x) * k;
  p.y = start.y + (3.9 - start.y) * k;
  p.held = null;
  p.vx = 0;
  p.vy = 0;
  p.moving = k > 0 && k < 1;
  p.walk = t;
  if (k > 0) {
    p.fx = k < 1 ? Math.sign(11.05 - start.x) || -1 : -1;
    p.fy = 0;
  }
  p.working = cookSpeaks;
  if (cookSpeaks) {
    const text = COOK_LINES[Math.floor(turn / 5) % COOK_LINES.length] ?? '';
    bubbles.push({ x: p.x - 0.6, y: p.y - 1.45, text, color: '#ffffff', age: t - ARGUE - turn * LINE_TIME, kind: 'say', tilt: 0, size: 1 });
  }

  return { noIsland: t > 1, actors, bubbles };
};

const cookStart = new WeakMap<Game, { x: number; y: number }>();
