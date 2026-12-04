// What happens when the cooking is over: the family of ten arrives, moves the tables together, brings a big tree
// and the presents, lays the table with what was cooked, sits down, and starts to argue.

import { DISHES } from './data';
import type { DishId } from './data';
import { INK, LIFT, LIGHTS, T, WALL, box, circ, drawDish, drawPerson, drawStore, ell, line } from './draw';
import type { Extra, Look } from './draw';
import type { Game } from './game';
import { tr } from './i18n';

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
/** Who speaks, in turn. Never the one in the corner by the dog: his bubble would cover her. */
const SPEAKERS = [1, 2, 3, 4, 9, 6, 5, 8, 2, 7, 3, 4];

type Key = readonly [t: number, x: number, y: number];

/** The table, in tiles: its far edge, how deep and wide it is, and where the two rows of chairs stand. */
const TABLE_Y = 3.1;
const TABLE_D = 1.5;
const TABLE_CX = 6.7;
const TABLE_W = 7.4;
const BACK_Y = 2.9;
const FRONT_Y = 5.0;
/** Six places behind the table and five in front. One behind is left empty, for the unexpected guest. */
const EMPTY: readonly [number, number] = [3.7 + 3 * 1.2, BACK_Y];
const seat = (i: number): readonly [number, number] => {
  const j = Math.floor(i / 2);
  return i % 2 === 0 ? [3.7 + (j < 3 ? j : j + 1) * 1.2, BACK_Y] : [4.3 + j * 1.2, FRONT_Y];
};

/** Where the two halves of the table are, by their middles. */
const halves = (t: number): readonly [number, number] => {
  const k = Math.max(0, Math.min(1, (t - 1.6) / 1.8));
  const ease = k * k * (3 - 2 * k);
  return [3.0 + (TABLE_CX - TABLE_W / 4 - 3.0) * ease, 10.1 + (TABLE_CX + TABLE_W / 4 - 10.1) * ease];
};

const TREE: readonly [number, number] = [10.9, 6.3];

const KEYS: readonly (readonly Key[])[] = FAMILY.map((_, i) => {
  const popAt = 1.0 + i * 0.1;
  const keys: Key[] = [[popAt, 2.4 + i * 0.82, 5.55 + (i % 2) * 0.22]];
  if (i < 4) {
    // Two for each half of the table: one in front of it, one behind.
    const left = i < 2;
    const side = i % 2 === 0 ? 1 : -1;
    const y = i % 2 === 0 ? FRONT_Y : BACK_Y;
    keys.push([1.6, (left ? 3.0 : 10.1) + side * (left ? -1 : 1) * 1.1, y], [3.4, TABLE_CX + (left ? -1 : 1) * (TABLE_W / 4) + side * (left ? -1 : 1) * 1.1, y]);
  } else if (i < 6) {
    // The tree, carried between two.
    const off = i === 4 ? -0.75 : 0.75;
    const y = TREE[1] - 0.25 + (i === 4 ? 0.3 : -0.25);
    keys.push([2.6, 6.6 + off, 5.95], [4.6, TREE[0] - 0.4 + off * 0.9, y], [5.3, TREE[0] - 0.4 + off * 0.9, y]);
  } else if (i < 8) {
    keys.push([4.6, 9.2 + (i - 6) * 0.7, 6.2], [6.6, 9.2 + (i - 6) * 0.7, 6.2]);
  } else {
    // To where the dishes are kept, and back to the table.
    keys.push([4.0, 11.3, 1.5 + (i - 8) * 1.1], [5.6, 11.3, 1.5 + (i - 8) * 1.1], [7.0, 10.0, i === 8 ? FRONT_Y : BACK_Y]);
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
  const top = WALL + TABLE_Y * T - LIFT;
  const width = w * T;
  const d = TABLE_D * T;
  c.lineWidth = 3;
  for (const leg of [x + 10, x + width - 18]) box(c, leg, top + d, 8, LIFT + 16, 2, '#7a4a1c');
  box(c, x, top + d - 10, width, LIFT + 4, 4, '#e9e4d6');
  // The hem of the cloth.
  c.fillStyle = '#e0162b';
  c.fillRect(x + 2, top + d + LIFT - 12, width - 4, 4);
  box(c, x, top, width, d, 8, '#ffffff');
  c.fillStyle = '#e0162b';
  c.fillRect(x + 6, top + d / 2 - 15, width - 12, 30);
  c.fillStyle = '#ffd91a';
  c.fillRect(x + 6, top + d / 2 - 15, width - 12, 3);
  c.fillRect(x + 6, top + d / 2 + 12, width - 12, 3);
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

/** A small plate with a fork and a knife, one for everybody. */
const drawPlate = (c: C, x: number, y: number, scale: number): void => {
  if (scale === 0) return;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineWidth = 2;
  ell(c, 0, 0, 12, 7.5, 0, '#ffffff');
  ell(c, 0, 0, 7.5, 4.2, 0, '#f1ede0', 'rgba(26,18,16,0.35)');
  line(c, [-17, -4, -17, 5], INK, 2);
  line(c, [17, -4, 17, 5], INK, 2);
  c.restore();
};

/** A dish served on the good china: soup in a tureen, the rest on gold-rimmed platters. */
const drawServed = (c: C, id: DishId): void => {
  c.lineWidth = 2.5;
  if (id === 'barszcz') {
    // The tureen: handles, a white belly, red soup, and a ladle.
    for (const side of [-1, 1]) circ(c, side * 22, -2, 5.5, '#ffffff');
    c.beginPath();
    c.moveTo(-21, -6);
    c.quadraticCurveTo(-21, 16, 0, 16);
    c.quadraticCurveTo(21, 16, 21, -6);
    c.closePath();
    c.fillStyle = '#ffffff';
    c.fill();
    c.strokeStyle = INK;
    c.stroke();
    box(c, -9, 14, 18, 5, 2, '#ffffff');
    ell(c, 0, -6, 21, 8.5, 0, '#ffffff');
    ell(c, 0, -6, 16.5, 5.8, 0, '#b3122d');
    line(c, [6, -7, 19, -22], INK, 5);
    line(c, [6, -7, 19, -22], '#d7dbe0', 2.5);
    line(c, [-15, 5, 15, 5], '#ffd91a', 2);
    return;
  }
  ell(c, 0, 6, 29, 14, 0, '#ffffff');
  ell(c, 0, 6, 24.5, 11, 0, '#ffffff', '#e0a800');
  if (id === 'kutia') drawDish(c, 'kutia', 0, 0, 34);
  else drawStore(c, id, 1, 0, -1, 40);
};

/** Lola the dachshund, facing right, and the teddy bear she throws about. */
const drawLola = (c: C, x: number, y: number, now: number, running: boolean, talking: boolean): void => {
  c.save();
  c.translate(x, y);
  ell(c, 0, 3, 30, 6, 0, 'rgba(26,18,16,0.25)', null);
  const hop = running ? Math.abs(Math.sin(now * 14)) * 4 : Math.abs(Math.sin(now * 5)) * 2;
  c.translate(0, -hop);
  c.lineWidth = 2.5;
  const step = running ? Math.sin(now * 14) * 4 : 0;
  // The tail never stops.
  const wag = Math.sin(now * 16) * 0.5;
  line(c, [-24, -14, -32 - wag * 6, -24 + Math.abs(wag) * 4], INK, 6);
  line(c, [-24, -14, -32 - wag * 6, -24 + Math.abs(wag) * 4], '#8a4a1c', 3);
  for (const [lx, d] of [[-19, step], [-13, -step], [12, -step], [18, step]] as const) box(c, lx + d - 2.5, -6, 6, 9, 2.5, '#7a3f16');
  box(c, -27, -21, 52, 15, 7.5, '#8a4a1c');
  // A red coat for Christmas.
  box(c, -12, -21.5, 22, 16, 3, '#e0162b');
  c.fillStyle = '#ffffff';
  c.fillRect(-11, -9.5, 20, 3);
  // The head: a long snout, a hanging ear, a happy eye.
  const nod = talking ? Math.sin(now * 18) * 1.5 : 0;
  c.save();
  c.translate(24, -24 + nod);
  box(c, 2, -3, 20, 9, 4.5, '#a85a1f');
  if (talking) box(c, 6, 5, 13, 4 + Math.abs(Math.sin(now * 18)) * 3, 2, '#e0162b');
  circ(c, 0, -1, 10, '#8a4a1c');
  circ(c, 22, -1, 3, INK, null);
  circ(c, 3, -4, 1.9, INK, null);
  ell(c, -5, 4, 5.5, 10, 0.25, '#5e2f10');
  c.restore();
  c.restore();
};

const drawTeddy = (c: C, x: number, y: number, spin: number): void => {
  c.save();
  c.translate(x, y);
  c.rotate(spin);
  c.lineWidth = 2;
  for (const [dx, dy] of [[-8, 8], [8, 8], [-9, -3], [9, -3]] as const) circ(c, dx, dy, 4.5, '#c98a4b');
  ell(c, 0, 3, 8.5, 10, 0, '#d9a066');
  ell(c, 0, 4, 4.5, 5.5, 0, '#f3d3a4', null);
  for (const side of [-1, 1]) circ(c, side * 7, -15, 3.8, '#c98a4b');
  circ(c, 0, -10, 8.5, '#d9a066');
  ell(c, 0, -7.5, 3.6, 2.8, 0, '#f3d3a4', null);
  circ(c, 0, -8.5, 1.3, INK, null);
  circ(c, -3.2, -12, 1.1, INK, null);
  circ(c, 3.2, -12, 1.1, INK, null);
  box(c, -5, -3.5, 10, 3.5, 1.5, '#e0162b');
  c.restore();
};

/** Where Lola plays, and what she has to say, in a human voice. */
const LOLA: readonly [number, number] = [1.75, 1.95];
const LOLA_LINES = ['Lubię święta!', 'I misie lubię!', 'I wszystko lubię!', 'Hau! To znaczy: wesołych świąt!'];

/** A wooden chair. Seen from the front its back stands behind the guest, seen from behind it covers their back. */
const drawChair = (c: C, x: number, y: number, fromBehind: boolean, scale: number): void => {
  if (scale === 0) return;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineWidth = 2.5;
  const top = fromBehind ? -40 : -52;
  for (const side of [-19, 13]) box(c, side, top, 6, -top + (fromBehind ? 2 : -8), 2, '#8a4a1c');
  box(c, -21, top - 3, 42, 9, 4, '#b8551a');
  if (fromBehind) {
    box(c, -15, top + 12, 30, 5, 2, '#b8551a');
    box(c, -15, top + 23, 30, 5, 2, '#b8551a');
  } else box(c, -14, top + 6, 28, -top - 16, 2, '#a85a1f');
  c.restore();
};

/** How far down the furniture in the way has slid: the bottom row first, then the counters from the middle. */
const pushedOut = (t: number, tx: number, ty: number): number => {
  const slide = (from: number, length: number, far: number): number => {
    const k = Math.max(0, Math.min(1, (t - from) / length));
    return k * k * far;
  };
  if (ty === 6 && tx > 0 && tx < 12) return slide(0.15, 0.55, 2 * T);
  if (ty === 3 && tx > 0 && tx < 12) return slide(0.3, 0.75, 5.5 * T);
  return 0;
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
  burst(6.5, 2.4, 'DING DONG!', 0, '#ffd91a');
  burst(6.5, 5.4, 'SZUR!', 0.3, '#ffffff');
  burst(6.7, 2.6, 'SZUR!', 2.2, '#ffffff');
  burst(9.2, 5.2, 'WESOŁYCH ŚWIĄT!', 5.3, '#7be04a');

  // What was cooked goes to the table one by one, and leaves the place where it was kept.
  // One of each in turn, so that every dish is within reach from every end of the table.
  const set: DishId[] = [0, 1, 2].flatMap((round) => DISHES.filter((d) => g.stored[d.id].length > round).map((d) => d.id));
  const taken: Partial<Record<DishId, number>> = {};
  set.forEach((id, k) => {
    if (t >= 6 + k * 0.25) taken[id] = (taken[id] ?? 0) + 1;
  });

  // The table: two halves pushed together.
  if (t > 1.4) {
    const [left, right] = halves(t);
    const joined = t >= 3.4;
    actors.push({
      y: 4.7,
      draw: ((c: C) => {
        if (joined) drawTable(c, TABLE_CX, TABLE_W);
        else {
          drawTable(c, left, TABLE_W / 2);
          drawTable(c, right, TABLE_W / 2);
        }
        if (!joined) return;
        // What was cooked, set out along the table, and two candles.
        const edge = WALL + TABLE_Y * T - LIFT;
        const top = edge + (TABLE_D * T) / 2;
        // A plate for everybody, one for the cook at the head of the table, and one where nobody sits.
        const places = [...FAMILY.map((_, i) => seat(i)), EMPTY];
        places.forEach(([sx, sy], k) => drawPlate(c, sx * T, sy === BACK_Y ? edge + 15 : edge + TABLE_D * T - 14, pop(t, 6.8 + k * 0.1)));
        drawPlate(c, (TABLE_CX - TABLE_W / 2) * T + 22, top, pop(t, 8));
        set.forEach((id, k) => {
          const scale = pop(t, 6 + k * 0.25);
          if (scale === 0) return;
          const x = (TABLE_CX + (set.length === 1 ? 0 : (k / (set.length - 1) - 0.5) * (TABLE_W - 1.7)) + 0.2) * T;
          c.save();
          c.translate(x, top - 2);
          c.scale(scale, scale);
          drawServed(c, id);
          c.restore();
        });
        if (set.length === 0 && t > 6.5) {
          c.font = "20px 'Bangers', Impact, sans-serif";
          c.textAlign = 'center';
          c.fillStyle = INK;
          c.fillText(tr('PUSTO...'), TABLE_CX * T, top + 2);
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
    actors.push({ y: t < 4.6 ? 5.9 : TREE[1], draw: ((c: C) => drawTree(c, x + (1 - standing) * 60, y, -1.35 * (1 - standing), now)) });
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

  // A chair for everybody, brought to the table just before they sit down.
  FAMILY.forEach((look, i) => {
    const [sx, sy] = seat(i);
    const front = i % 2 === 1;
    const scale = pop(t, 7.5 + i * 0.12) * (0.8 + look.scale * 0.2);
    actors.push({ y: sy + (front ? 0.06 : -0.06), draw: ((c: C) => drawChair(c, sx * T, WALL + sy * T, front, scale)) });
  });

  {
    const scale = pop(t, 7.5 + 10 * 0.12);
    actors.push({ y: EMPTY[1] - 0.06, draw: ((c: C) => drawChair(c, EMPTY[0] * T, WALL + EMPTY[1] * T, false, scale)) });
  }

  // And one at the head of the table for the cook, seen from the side.
  {
    const scale = pop(t, 8.4);
    actors.push({
      y: 3.94,
      draw: ((c: C) => {
        if (scale === 0) return;
        c.save();
        c.translate(2.3 * T, WALL + 3.95 * T);
        c.scale(scale, scale);
        c.lineWidth = 2.5;
        box(c, -24, -54, 7, 56, 2, '#8a4a1c');
        box(c, 12, -20, 6, 22, 2, '#8a4a1c');
        box(c, -25, -57, 9, 22, 4, '#b8551a');
        box(c, -24, -24, 44, 8, 3, '#b8551a');
        c.restore();
      }),
    });
  }

  // Lola runs in with the family, takes her teddy bear to the corner and tells everybody how she likes it all.
  if (t > 1.2) {
    const k = Math.max(0, Math.min(1, (t - 1.2) / 1.8));
    const lx = 6.5 + (LOLA[0] - 6.5) * k;
    const ly = 5.6 + (LOLA[1] - 5.6) * k;
    const say = t < 7.5 ? -1 : Math.floor((t - 7.5) / 2.6);
    const talking = say >= 0 && (t - 7.5) % 2.6 < 2;
    actors.push({
      y: ly,
      draw: ((c: C) => {
        const px = lx * T;
        const py = WALL + ly * T;
        if (k < 1) {
          // Still running, the bear in her teeth.
          c.save();
          c.translate(px, py);
          c.scale(-1, 1);
          drawLola(c, 0, 0, now, true, false);
          drawTeddy(c, 44, -26 - Math.abs(Math.sin(now * 14)) * 4, 1.2);
          c.restore();
          return;
        }
        drawLola(c, px, py, now, false, talking);
        const toss = (now * 0.9) % 1;
        drawTeddy(c, px + 52, py - 12 - Math.sin(toss * Math.PI) * 34, toss * Math.PI * 2);
      }),
    });
    if (talking) bubbles.push({ x: lx + 1.5, y: ly - 1.0, text: LOLA_LINES[say % LOLA_LINES.length] ?? '', color: '#ffe9a8', age: (t - 7.5) % 2.6, kind: 'say', tilt: 0, size: 0.9 });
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
  p.x = start.x + (2.3 - start.x) * k;
  p.y = start.y + (3.95 - start.y) * k;
  p.held = null;
  p.vx = 0;
  p.vy = 0;
  p.moving = k > 0 && k < 1;
  p.walk = t;
  if (k > 0) {
    p.fx = k < 1 ? Math.sign(2.3 - start.x) || 1 : 1;
    p.fy = 0;
  }
  p.working = cookSpeaks;
  if (cookSpeaks) {
    const text = COOK_LINES[Math.floor(turn / 5) % COOK_LINES.length] ?? '';
    bubbles.push({ x: p.x + 1.1, y: p.y - 1.45, text, color: '#ffffff', age: t - ARGUE - turn * LINE_TIME, kind: 'say', tilt: 0, size: 1 });
  }

  return { shift: (tx, ty) => pushedOut(t, tx, ty), taken, actors, bubbles };
};

const cookStart = new WeakMap<Game, { x: number; y: number }>();
