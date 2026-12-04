// Everything that is painted: the food, the tools, the kitchen and the cook. No pictures are loaded.

import { BURN_TIME, COOK_TIME, ITEM_NAME, STATION_NAME, WORK, WORK_TIME, cookOutput, dishById, dishOnPlate } from './data';
import type { DishId, ItemId, StationId } from './data';
import { COLS, DASH_COOLDOWN, ROUND_TIME, ROWS, isVessel, mk, warmth } from './game';
import type { Game, Item, Tile } from './game';
import { tr } from './i18n';

type C = CanvasRenderingContext2D;

export const T = 64;
/** How far the furniture stands up from the floor, on screen. */
export const LIFT = 24;
/** The wall above the kitchen. Its lowest part is behind the top row of furniture. */
export const WALL = 64 + LIFT;
export const VIEW_W = COLS * T;
export const VIEW_H = WALL + ROWS * T;

export const INK = '#1a1210';
const COMIC = "'Bangers', Impact, 'Arial Black', sans-serif";

/** Ben-Day dots, for shading the way a printed comic does. */
let dots: CanvasPattern | null = null;
const shade = (c: C, x: number, y: number, w: number, h: number, alpha: number, r = 0): void => {
  if (dots === null) {
    const tile = document.createElement('canvas');
    tile.width = 8;
    tile.height = 8;
    const k = tile.getContext('2d');
    if (k === null) return;
    k.fillStyle = '#000';
    for (const [dx, dy] of [
      [2, 2],
      [6, 6],
    ] as const) {
      k.beginPath();
      k.arc(dx, dy, 1.5, 0, Math.PI * 2);
      k.fill();
    }
    dots = c.createPattern(tile, 'repeat');
  }
  if (dots === null) return;
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = dots;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
  c.restore();
};

export const circ = (c: C, x: number, y: number, r: number, fill: string, stroke: string | null = INK): void => {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (stroke !== null) {
    c.strokeStyle = stroke;
    c.stroke();
  }
};

export const ell = (c: C, x: number, y: number, rx: number, ry: number, rot: number, fill: string, stroke: string | null = INK): void => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (stroke !== null) {
    c.strokeStyle = stroke;
    c.stroke();
  }
};

export const box = (c: C, x: number, y: number, w: number, h: number, r: number, fill: string, stroke: string | null = INK): void => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke !== null) {
    c.strokeStyle = stroke;
    c.stroke();
  }
};

export const line = (c: C, points: number[], stroke: string, width: number): void => {
  c.beginPath();
  for (let i = 0; i + 1 < points.length; i += 2) {
    const x = points[i] ?? 0;
    const y = points[i + 1] ?? 0;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.stroke();
};

const SPECKS: readonly (readonly [number, number])[] = [
  [-0.25, -0.2],
  [0.2, -0.28],
  [0.3, 0.12],
  [-0.1, 0.25],
  [-0.36, 0.1],
  [0.05, -0.02],
  [0.15, 0.34],
  [-0.2, -0.42],
  [0.4, -0.1],
];

const bowl = (c: C, fill: string, specks: readonly string[] = [], speckSize = 0.08): void => {
  circ(c, 0, 0, 0.8, '#f4efe6');
  circ(c, 0, 0, 0.62, fill);
  SPECKS.forEach(([x, y], i) => {
    const color = specks[i % Math.max(specks.length, 1)];
    if (color !== undefined) circ(c, x, y, speckSize, color, null);
  });
  c.beginPath();
  c.arc(0, 0, 0.5, Math.PI * 1.1, Math.PI * 1.45);
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.stroke();
};

const pierog = (c: C, x: number, y: number, rot: number, r: number, fill: string, edge: string): void => {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  c.arc(0, 0, r, Math.PI, 0);
  c.quadraticCurveTo(0, r * 0.35, -r, 0);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = INK;
  c.stroke();
  for (let i = 1; i < 6; i++) {
    const a = Math.PI + (i * Math.PI) / 6;
    circ(c, Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, r * 0.07, edge, null);
  }
  c.restore();
};

const steak = (c: C, x: number, y: number, rot: number, fill: string, bone: string): void => {
  ell(c, x, y, 0.36, 0.27, rot, fill);
  circ(c, x, y, 0.07, bone, null);
};

const roll = (c: C, fill: string, baked: boolean): void => {
  c.save();
  c.rotate(-0.25);
  box(c, -0.8, -0.36, 1.45, 0.72, 0.3, fill);
  if (baked) {
    c.lineWidth = 0.1;
    for (const x of [-0.5, -0.2, 0.1]) line(c, [x, -0.3, x + 0.14, 0.3], '#fff8ea', 0.1);
    c.lineWidth = 0.11;
  }
  ell(c, 0.62, 0, 0.26, 0.36, 0, baked ? '#e8c98e' : '#f6e7c4');
  c.beginPath();
  for (let a = 0; a < Math.PI * 4; a += 0.3) {
    const r = 0.03 + a * 0.016;
    c.lineTo(0.62 + Math.cos(a) * r * 0.9, Math.sin(a) * r * 1.3);
  }
  c.strokeStyle = '#2c2f45';
  c.lineWidth = 0.06;
  c.stroke();
  c.restore();
};

const kutia = (c: C): void => {
  bowl(c, '#d9b55a', ['#2c2f45', '#f0d98e', '#2c2f45', '#b98a2e'], 0.07);
  c.beginPath();
  c.moveTo(-0.35, -0.1);
  c.bezierCurveTo(-0.1, -0.4, 0.1, 0.3, 0.38, -0.05);
  c.strokeStyle = '#f2a61c';
  c.lineWidth = 0.09;
  c.stroke();
};

const plate = (c: C, parts: readonly ItemId[]): void => {
  if (dishOnPlate(parts)?.id === 'kutia') {
    kutia(c);
    return;
  }
  circ(c, 0, 0, 0.9, '#fbfaf6');
  circ(c, 0, 0, 0.64, '#f1eee6', '#d9d3c5');
  const [only] = parts;
  if (parts.length === 1 && only !== undefined) {
    paintItem(c, only, 0, 0, 0.72);
    return;
  }
  parts.forEach((part, i) => {
    const a = (i / parts.length) * Math.PI * 2 - Math.PI / 2;
    paintItem(c, part, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.42);
  });
};

/** One thing, drawn in a square from -1 to 1. */
const item = (c: C, id: ItemId): void => {
  switch (id) {
    case 'flour':
      box(c, -0.55, -0.5, 1.1, 1.25, 0.25, '#f1e6cf');
      box(c, -0.38, -0.82, 0.76, 0.36, 0.1, '#f1e6cf');
      line(c, [-0.4, -0.48, 0.4, -0.48], '#9c6b3a', 0.09);
      box(c, -0.36, -0.12, 0.72, 0.42, 0.06, '#3f77b5', null);
      circ(c, 0, 0.09, 0.12, '#f1e6cf', null);
      break;
    case 'cabbage':
      circ(c, 0, 0.05, 0.76, '#8cc152');
      c.strokeStyle = '#5d9431';
      c.beginPath();
      c.arc(0.25, 0.3, 0.6, Math.PI * 1.05, Math.PI * 1.55);
      c.stroke();
      c.beginPath();
      c.arc(-0.3, 0.35, 0.55, Math.PI * 1.45, Math.PI * 1.95);
      c.stroke();
      circ(c, 0.02, -0.02, 0.2, '#b7dc82', '#5d9431');
      break;
    case 'beet':
      ell(c, -0.2, -0.62, 0.14, 0.3, -0.5, '#4f9a3c');
      ell(c, 0.18, -0.64, 0.14, 0.3, 0.5, '#4f9a3c');
      circ(c, 0, 0.1, 0.58, '#8e1e4f');
      line(c, [0, 0.66, 0.06, 0.94], '#8e1e4f', 0.09);
      c.beginPath();
      c.arc(0, 0.1, 0.42, Math.PI * 1.1, Math.PI * 1.45);
      c.strokeStyle = 'rgba(255,255,255,0.4)';
      c.lineWidth = 0.11;
      c.stroke();
      break;
    case 'mushroom':
      box(c, -0.2, -0.05, 0.4, 0.8, 0.16, '#efe2c6');
      c.beginPath();
      c.arc(0, 0, 0.76, Math.PI, 0);
      c.quadraticCurveTo(0, 0.28, -0.76, 0);
      c.fillStyle = '#8a5a34';
      c.fill();
      c.strokeStyle = INK;
      c.stroke();
      break;
    case 'poppy':
      line(c, [0, 0.4, -0.05, 0.92], '#7d8a4a', 0.12);
      circ(c, 0, -0.05, 0.56, '#b9b08a');
      c.beginPath();
      for (let i = 0; i < 7; i++) {
        const x = -0.36 + i * 0.12;
        c.lineTo(x, i % 2 === 0 ? -0.56 : -0.78);
      }
      c.closePath();
      c.fillStyle = '#8f8763';
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.11;
      c.stroke();
      break;
    case 'wheat':
      line(c, [0, 0.9, 0, -0.3], '#b98a2e', 0.09);
      for (let i = 0; i < 4; i++) {
        const y = 0.3 - i * 0.3;
        ell(c, -0.2, y, 0.13, 0.22, 0.6, '#e6bd4a');
        ell(c, 0.2, y, 0.13, 0.22, -0.6, '#e6bd4a');
      }
      ell(c, 0, -0.78, 0.13, 0.22, 0, '#e6bd4a');
      break;
    case 'honey':
      box(c, -0.52, -0.4, 1.04, 1.2, 0.26, '#f2a61c');
      box(c, -0.46, -0.72, 0.92, 0.34, 0.08, '#c9463d');
      box(c, -0.3, -0.05, 0.6, 0.42, 0.06, '#fff3cf', null);
      break;
    case 'carp':
      c.beginPath();
      c.moveTo(-0.5, 0);
      c.lineTo(-0.95, -0.36);
      c.lineTo(-0.95, 0.36);
      c.closePath();
      c.fillStyle = '#6f7d4e';
      c.fill();
      c.strokeStyle = INK;
      c.stroke();
      ell(c, 0.08, 0, 0.7, 0.38, 0, '#8b9a5f');
      ell(c, 0.05, 0.14, 0.5, 0.18, 0, '#d9c27a', null);
      c.strokeStyle = 'rgba(59,42,30,0.45)';
      for (const x of [-0.2, 0.05, 0.3]) {
        c.beginPath();
        c.arc(x, -0.05, 0.16, -1, 1);
        c.stroke();
      }
      circ(c, 0.52, -0.1, 0.07, INK, null);
      break;
    case 'dough':
      ell(c, 0, 0.08, 0.76, 0.6, 0, '#f3ddb0');
      c.beginPath();
      c.arc(-0.05, 0.1, 0.48, Math.PI * 1.1, Math.PI * 1.5);
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.stroke();
      break;
    case 'filling':
      bowl(c, '#a9b86a', ['#6d5237', '#d5dc9a', '#7c9440']);
      break;
    case 'beet_cut':
      for (const [x, y, r] of [
        [-0.34, -0.2, 0.2],
        [0.3, -0.3, -0.3],
        [0, 0.34, 0.1],
      ] as const) {
        c.save();
        c.translate(x, y);
        c.rotate(r);
        box(c, -0.3, -0.3, 0.6, 0.6, 0.1, '#a3225b');
        c.restore();
      }
      break;
    case 'carp_cut':
      steak(c, -0.3, -0.18, 0.3, '#e7b3a2', '#fff3ea');
      steak(c, 0.3, 0.2, -0.2, '#e7b3a2', '#fff3ea');
      break;
    case 'carp_breaded':
      steak(c, -0.3, -0.18, 0.3, '#efe2c2', '#fbf5e4');
      steak(c, 0.3, 0.2, -0.2, '#efe2c2', '#fbf5e4');
      break;
    case 'carp_fried':
      steak(c, -0.3, -0.18, 0.3, '#c8842c', '#e9b566');
      steak(c, 0.3, 0.2, -0.2, '#c8842c', '#e9b566');
      break;
    case 'barszcz':
      bowl(c, '#a3122f');
      pierog(c, -0.15, 0.05, 0.4, 0.2, '#f3ddb0', '#d9bf8a');
      pierog(c, 0.22, -0.12, -0.6, 0.18, '#f3ddb0', '#d9bf8a');
      break;
    case 'pierogi_raw':
      pierog(c, -0.3, -0.1, -0.3, 0.42, '#fbf3df', '#e3d6b4');
      pierog(c, 0.32, 0, 0.4, 0.42, '#fbf3df', '#e3d6b4');
      pierog(c, 0, 0.55, 0, 0.42, '#fbf3df', '#e3d6b4');
      break;
    case 'pierogi':
      pierog(c, -0.3, -0.1, -0.3, 0.42, '#f2d58a', '#c9a24e');
      pierog(c, 0.32, 0, 0.4, 0.42, '#f2d58a', '#c9a24e');
      pierog(c, 0, 0.55, 0, 0.42, '#f2d58a', '#c9a24e');
      break;
    case 'poppy_ground':
      bowl(c, '#3b3f55', ['#5a5f7d', '#23263a']);
      break;
    case 'makowiec_raw':
      roll(c, '#f3ddb0', false);
      break;
    case 'makowiec':
      roll(c, '#b9772f', true);
      break;
    case 'wheat_cooked':
      bowl(c, '#d9b55a', ['#f0d98e', '#b98a2e']);
      break;
    case 'burnt':
      ell(c, 0, 0.2, 0.7, 0.5, 0, '#1d1a19');
      c.strokeStyle = 'rgba(40,40,40,0.6)';
      for (const x of [-0.3, 0.1]) {
        c.beginPath();
        c.moveTo(x, -0.2);
        c.bezierCurveTo(x - 0.25, -0.45, x + 0.25, -0.6, x, -0.9);
        c.stroke();
      }
      break;
    case 'plate':
      plate(c, []);
      break;
    case 'pot':
    case 'pan':
      station(c, id, false);
      break;
  }
};

function paintItem(c: C, id: ItemId, x: number, y: number, scale: number): void {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  item(c, id);
  c.restore();
}

/** An item with its middle at (x, y), `size` wide. */
export const drawItem = (c: C, it: Item, x: number, y: number, size: number): void => {
  c.save();
  c.translate(x, y);
  c.scale(size / 2, size / 2);
  c.lineWidth = 0.11;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (it.type === 'plate') plate(c, it.parts);
  else if (isVessel(it)) {
    station(c, it.type, it.parts.length > 0);
    it.parts.forEach((part, i) => {
      const spread = it.parts.length === 1 ? 0 : 0.24;
      paintItem(c, part, (i * 2 - (it.parts.length - 1)) * spread, -0.1, it.parts.length === 1 ? 0.46 : 0.34);
    });
  } else item(c, it.type);
  c.restore();
};

export const drawDish = (c: C, id: DishId, x: number, y: number, size: number): void =>
  drawItem(c, mk('plate', [...dishById(id).parts]), x, y, size);

/** A tool, drawn in a square from -1 to 1. */
const station = (c: C, kind: StationId, hot: boolean): void => {
  switch (kind) {
    case 'board':
      box(c, -0.8, -0.55, 1.6, 1.1, 0.14, '#e7c58f');
      circ(c, -0.6, -0.36, 0.06, '#b98d55', null);
      c.beginPath();
      c.moveTo(0.1, 0.5);
      c.lineTo(0.75, 0.1);
      c.lineTo(0.82, 0.26);
      c.lineTo(0.2, 0.62);
      c.closePath();
      c.fillStyle = '#cfd6dc';
      c.fill();
      c.strokeStyle = INK;
      c.stroke();
      line(c, [-0.3, 0.86, 0.14, 0.58], '#5b3a22', 0.16);
      c.lineWidth = 0.11;
      break;
    case 'stolnica':
      box(c, -0.86, -0.62, 1.72, 1.24, 0.1, '#f0dcb4');
      for (const [x, y] of SPECKS) circ(c, x * 1.6, y * 1.1, 0.05, '#fffaf0', null);
      c.save();
      c.rotate(-0.5);
      box(c, -0.75, 0.42, 1.5, 0.12, 0.06, '#8a5a34', null);
      box(c, -0.5, 0.33, 1, 0.3, 0.12, '#c98f54');
      c.restore();
      break;
    case 'grinder':
      box(c, -0.2, 0.2, 0.4, 0.66, 0.08, '#7f8994');
      circ(c, 0, -0.1, 0.52, '#9aa3ad');
      circ(c, 0, -0.1, 0.3, '#3b3f55');
      line(c, [0.4, -0.1, 0.86, -0.5], '#6b747e', 0.12);
      c.lineWidth = 0.11;
      circ(c, 0.86, -0.5, 0.13, '#c98f54');
      break;
    case 'pot':
      // A cylinder: the bottom, the wall, then the rim with what is inside.
      box(c, -0.96, -0.2, 0.3, 0.24, 0.08, '#5d6873');
      box(c, 0.66, -0.2, 0.3, 0.24, 0.08, '#5d6873');
      ell(c, 0, 0.36, 0.7, 0.5, 0, '#6c7886');
      c.fillStyle = '#6c7886';
      c.fillRect(-0.7, -0.14, 1.4, 0.5);
      line(c, [-0.7, -0.14, -0.7, 0.36], INK, 0.11);
      line(c, [0.7, -0.14, 0.7, 0.36], INK, 0.11);
      ell(c, 0, -0.14, 0.7, 0.5, 0, '#aeb9c6');
      ell(c, 0, -0.12, 0.56, 0.38, 0, hot ? '#cfe6f2' : '#8d99a6');
      break;
    case 'pan':
      c.save();
      c.rotate(0.5);
      box(c, 0.5, -0.1, 0.56, 0.2, 0.08, '#8a4a1c');
      c.restore();
      ell(c, 0, 0.1, 0.68, 0.5, 0, '#1c1c20');
      ell(c, 0, -0.04, 0.68, 0.5, 0, '#3a3a40');
      ell(c, 0, -0.02, 0.54, 0.38, 0, hot ? '#7a6238' : '#55555c');
      break;
    case 'oven':
      box(c, -0.84, -0.78, 1.68, 1.56, 0.12, '#565c66');
      for (const x of [-0.5, 0, 0.5]) circ(c, x, -0.54, 0.09, '#d7dbe0');
      box(c, -0.62, -0.3, 1.24, 0.9, 0.1, hot ? '#ff9a3c' : '#22252b');
      break;
  }
};

export const drawStation = (c: C, kind: StationId, x: number, y: number, size: number, hot = false): void => {
  c.save();
  c.translate(x, y);
  c.scale(size / 2, size / 2);
  c.lineWidth = 0.11;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  station(c, kind, hot);
  c.restore();
};

// The kitchen.

const mix = (a: readonly number[], b: readonly number[], t: number): string => {
  const ch = (i: number): number => Math.round((a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * t);
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
};

export const LIGHTS = ['#e2ab2f', '#b8232f', '#3fa35b', '#3f77b5'];

const drawWall = (c: C, g: Game, now: number): void => {
  const ART = 64;
  c.fillStyle = '#ffe3b0';
  c.fillRect(0, 0, VIEW_W, WALL);
  c.fillStyle = 'rgba(214,30,46,0.16)';
  for (let x = 0; x < VIEW_W; x += 32) c.fillRect(x, 0, 16, ART);
  shade(c, 0, ART / 2, VIEW_W, ART / 2, 0.1);
  c.fillStyle = INK;
  c.fillRect(0, ART - 6, VIEW_W, 6);

  const dusk = 1 - g.timeLeft / ROUND_TIME;
  for (const wx of [T * 2.5, T * 8.5]) {
    const w = T * 2;
    const h = ART - 24;
    c.lineWidth = 3;
    box(c, wx - 5, 6, w + 10, h + 10, 4, '#8a4a1c');
    const sky = c.createLinearGradient(0, 11, 0, 11 + h);
    sky.addColorStop(0, mix([70, 140, 230], [10, 14, 60], dusk));
    sky.addColorStop(1, mix([255, 180, 120], [40, 50, 120], dusk));
    c.fillStyle = sky;
    c.fillRect(wx, 11, w, h);
    c.save();
    c.beginPath();
    c.rect(wx, 11, w, h);
    c.clip();
    shade(c, wx, 11, w, h / 2, 0.12);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 12; i++) {
      const sx = wx + ((i * 37 + Math.sin(now * 0.7 + i) * 6) % w);
      const sy = 11 + ((now * (9 + (i % 3) * 4) + i * 23) % h);
      c.beginPath();
      c.arc(sx, sy, 1.6, 0, Math.PI * 2);
      c.fill();
    }
    if (wx > T * 5 && g.timeLeft < 20) {
      const glow = Math.min(1, (20 - g.timeLeft) / 6);
      const pulse = 1 + Math.sin(now * 6) * 0.15;
      c.globalAlpha = glow;
      c.fillStyle = '#fff36b';
      c.strokeStyle = INK;
      c.lineWidth = 1.5;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = (i % 2 === 0 ? 10 : 4) * pulse;
        c.lineTo(wx + w * 0.7 + Math.cos(a) * r, 24 + Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
      c.stroke();
      c.globalAlpha = 1;
    }
    c.restore();
    c.fillStyle = INK;
    c.fillRect(wx + w / 2 - 1.5, 11, 3, h);
    // Snow on the sill, and a candle.
    c.lineWidth = 2;
    box(c, wx - 8, 11 + h + 1, w + 16, 7, 3.5, '#ffffff');
    box(c, wx + w - 14, 11 + h - 12, 6, 13, 1, '#e0162b');
    c.beginPath();
    c.ellipse(wx + w - 11, 11 + h - 16 + Math.sin(now * 9) * 0.6, 2.6, 4.2, 0, 0, Math.PI * 2);
    c.fillStyle = '#ffd91a';
    c.fill();
    c.stroke();
  }

  // A wreath between the windows, with a bow.
  const wreathX = VIEW_W / 2 + T * 0.02;
  c.lineWidth = 2.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    circ(c, wreathX + Math.cos(a) * 15, 31 + Math.sin(a) * 15, 6.5, i % 2 === 0 ? '#1f9d4d' : '#17803d');
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    circ(c, wreathX + Math.cos(a) * 15, 31 + Math.sin(a) * 15, 3, '#e0162b', null);
  }
  c.beginPath();
  c.moveTo(wreathX, 46);
  c.lineTo(wreathX - 11, 40);
  c.lineTo(wreathX - 11, 53);
  c.closePath();
  c.moveTo(wreathX, 46);
  c.lineTo(wreathX + 11, 40);
  c.lineTo(wreathX + 11, 53);
  c.closePath();
  c.fillStyle = '#e0162b';
  c.fill();
  c.strokeStyle = INK;
  c.stroke();

  // The string of lights.
  c.strokeStyle = '#0f5a2c';
  c.lineWidth = 3;
  c.beginPath();
  for (let x = 0; x <= VIEW_W; x += 8) c.lineTo(x, 2 + Math.abs(Math.sin((x / VIEW_W) * Math.PI * 6.5)) * 9);
  c.stroke();
  c.lineWidth = 1.5;
  for (let i = 0; i < 26; i++) {
    const x = 16 + i * 32;
    const y = 5 + Math.abs(Math.sin((x / VIEW_W) * Math.PI * 6.5)) * 9;
    const on = Math.floor(now * 2 + i) % 3 !== 0;
    const color = LIGHTS[i % LIGHTS.length] ?? '#fff';
    if (on) {
      c.globalAlpha = 0.3;
      circ(c, x, y + 4, 9, color, null);
      c.globalAlpha = 1;
    }
    circ(c, x, y + 4, 4.2, on ? color : '#7a6a58');
  }
};

/**
 * A piece of furniture, seen from the front and a little from above: its top, lifted off the floor, and under
 * it the front that faces the room. (x, y) is the corner of the top.
 */
const block = (c: C, x: number, y: number, side: string, top: string): void => {
  c.lineWidth = 3;
  box(c, x + 1.5, y + T - 12, T - 3, LIFT + 10.5, 6, side);
  shade(c, x + 1.5, y + T, T - 3, LIFT - 1.5, 0.18, 4);
  line(c, [x + 9, y + T + LIFT - 7, x + T - 9, y + T + LIFT - 7], 'rgba(26,18,16,0.35)', 2);
  c.lineWidth = 3;
  box(c, x + 1.5, y + 1.5, T - 3, T - 3, 9, top);
  shade(c, x + 4.5, y + T / 2, T - 9, T / 2 - 6, 0.1, 6);
  line(c, [x + 10, y + 8.5, x + 26, y + 8.5], 'rgba(255,255,255,0.7)', 2.5);
};

const label = (c: C, polish: string, x: number, y: number): void => {
  const text = tr(polish);
  c.font = '800 11px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  // A long word gets smaller letters, to stay on its own tile.
  if (c.measureText(text).width + 9 > T - 3) c.font = '800 9.5px system-ui, sans-serif';
  const w = c.measureText(text).width + 9;
  c.lineWidth = 2;
  box(c, x - w / 2, y - 7, w, 14, 4, '#fffbe8');
  c.fillStyle = INK;
  c.fillText(text, x, y + 0.5);
};

const bar = (c: C, x: number, y: number, ratio: number, color: string): void => {
  c.lineWidth = 2.5;
  box(c, x - 23, y - 6, 46, 12, 6, '#fffbe8');
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x - 20, y - 3, 40 * Math.max(0.06, Math.min(1, ratio)), 6, 3);
  c.fill();
};

/** What a store looks like with `count` dishes in it, drawn in a square from -1 to 1. */
const store = (c: C, dish: DishId, count: number): void => {
  switch (dish) {
    case 'pierogi': {
      ell(c, 0, 0.3, 0.92, 0.5, 0, '#ffffff');
      ell(c, 0, 0.3, 0.7, 0.34, 0, '#eef3ff', '#b9c4dd');
      // A mound, one row on top of another.
      let left = Math.min(10, count * 3 + (count > 0 ? 1 : 0));
      for (const [row, size] of [4, 3, 2, 1].entries()) {
        for (let i = 0; i < size && left > 0; i++, left--) {
          pierog(c, (i - (size - 1) / 2) * 0.36, 0.42 - row * 0.3, (i - (size - 1) / 2) * 0.25, 0.26, '#ffdf80', '#d99a2b');
        }
      }
      break;
    }
    case 'karp': {
      box(c, -0.9, -0.62, 1.8, 1.24, 0.2, '#dfe6ee');
      box(c, -0.72, -0.44, 1.44, 0.88, 0.12, '#f7fafc', '#aeb9c6');
      const n = Math.min(6, count * 2);
      for (let i = 0; i < n; i++) {
        c.save();
        c.translate(-0.44 + (i % 3) * 0.44, -0.2 + Math.floor(i / 3) * 0.42);
        c.scale(0.62, 0.62);
        steak(c, 0, 0, i % 2 === 0 ? 0.3 : -0.2, '#e08a1e', '#ffd27a');
        c.restore();
      }
      break;
    }
    case 'barszcz': {
      box(c, -0.92, -0.92, 1.84, 1.84, 0.12, '#bfe6ff');
      ell(c, -0.3, 0.74, 0.7, 0.26, 0, '#ffffff', null);
      ell(c, 0.5, 0.8, 0.5, 0.2, 0, '#ffffff', null);
      for (const x of [-0.6, -0.2, 0.2, 0.6]) line(c, [x, -0.9, x, -0.5], INK, 0.09);
      line(c, [-0.92, -0.5, 0.92, -0.5], INK, 0.12);
      c.lineWidth = 0.11;
      const n = Math.min(3, count);
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 0.58;
        // The soup stays in the pot it was cooked in.
        c.save();
        c.translate(x, 0.16);
        c.scale(0.4, 0.4);
        station(c, 'pot', true);
        ell(c, 0, -0.12, 0.56, 0.38, 0, '#c8102e');
        c.restore();
      }
      break;
    }
    case 'makowiec': {
      c.beginPath();
      for (let i = 0; i <= 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const r = 0.84 + Math.sin(a * 10) * 0.07;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.fillStyle = '#ffffff';
      c.fill();
      c.strokeStyle = INK;
      c.stroke();
      circ(c, 0, 0, 0.58, '#fff3c4', '#e0b53a');
      const n = Math.min(3, count);
      for (let i = 0; i < n; i++) {
        c.save();
        c.translate(0, (i - (n - 1) / 2) * 0.36);
        c.scale(0.6, 0.6);
        roll(c, '#c9772a', true);
        c.restore();
      }
      break;
    }
    case 'kutia': {
      box(c, -0.92, -0.8, 1.84, 1.6, 0.1, '#a85a22');
      box(c, -0.78, -0.66, 1.56, 1.32, 0.06, '#d98a3d', null);
      line(c, [-0.92, 0.5, 0.92, 0.5], INK, 0.1);
      c.lineWidth = 0.11;
      const n = Math.min(3, count);
      for (let i = 0; i < n; i++) {
        c.save();
        c.translate((i - (n - 1) / 2) * 0.56, 0.05);
        c.scale(0.36, 0.36);
        kutia(c);
        c.restore();
      }
      break;
    }
  }
};

export const drawStore = (c: C, dish: DishId, count: number, x: number, y: number, size: number): void => {
  c.save();
  c.translate(x, y);
  c.scale(size / 2, size / 2);
  c.lineWidth = 0.11;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  store(c, dish, count);
  c.restore();
};

/** The corners nobody can reach: a Christmas tree on top, presents at the bottom. */
const drawDecor = (c: C, tx: number, ty: number, now: number): void => {
  const x = tx * T;
  const y = WALL + ty * T - LIFT;
  const cx = x + T / 2;
  block(c, x, y, '#b8551a', '#ffb347');
  c.lineWidth = 2.5;
  if (ty === 0) {
    box(c, cx - 5, y + 44, 10, 10, 2, '#8a4a1c');
    for (const [top, half] of [
      [30, 24],
      [18, 19],
      [6, 14],
    ] as const) {
      c.beginPath();
      c.moveTo(cx, y + top - 12);
      c.lineTo(cx + half, y + top + 16);
      c.lineTo(cx - half, y + top + 16);
      c.closePath();
      c.fillStyle = '#1f9d4d';
      c.fill();
      c.strokeStyle = INK;
      c.stroke();
    }
    for (const [i, [dx, dy]] of (
      [
        [-9, 40],
        [8, 36],
        [-5, 26],
        [6, 22],
        [0, 12],
        [-13, 44],
        [14, 44],
      ] as const
    ).entries()) {
      const on = Math.floor(now * 2.5 + i + tx) % 3 !== 0;
      circ(c, cx + dx, y + dy, 3, on ? (LIGHTS[i % LIGHTS.length] ?? '#fff') : '#0f5a2c', on ? INK : null);
    }
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 7 : 3;
      c.lineTo(cx + Math.cos(a) * r, y - 5 + Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = '#ffd91a';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.stroke();
  } else {
    for (const [dx, dy, w, h, fill, ribbon] of [
      [-22, -8, 26, 26, '#e0162b', '#ffd91a'],
      [0, 0, 22, 22, '#2d7fd6', '#ffffff'],
      [-10, -24, 20, 18, '#1f9d4d', '#e0162b'],
    ] as const) {
      box(c, cx + dx, y + 30 + dy, w, h, 3, fill);
      c.fillStyle = ribbon;
      c.fillRect(cx + dx + w / 2 - 2.5, y + 30 + dy + 1.5, 5, h - 3);
      c.fillRect(cx + dx + 1.5, y + 30 + dy + h / 2 - 2.5, w - 3, 5);
    }
  }
};

const drawTile = (c: C, g: Game, tile: Tile, tx: number, ty: number, now: number): void => {
  const x = tx * T;
  const y = WALL + ty * T - LIFT;
  const cx = x + T / 2;
  const cy = y + T / 2;
  const it = tile.item;
  c.lineWidth = 3;

  if (tile.kind === 'decor') {
    drawDecor(c, tx, ty, now);
    return;
  }
  if (tile.kind === 'stove') {
    block(c, x, y, '#2a2c33', '#565b68');
    for (const dx of [-14, 0, 14]) circ(c, cx + dx, y + T + LIFT / 2 - 1, 3.5, '#d7dbe0');
    c.lineWidth = 3;
    const lit = it !== null && isVessel(it) && it.phase !== 'burnt' && (it.phase === 'done' || cookOutput(it.type, it.parts) !== null);
    circ(c, cx, cy - 2, 23, lit ? '#ff5a1f' : '#26272b');
    circ(c, cx, cy - 2, 13, lit ? '#ffd91a' : '#3a3d47');
  } else if (tile.kind === 'oven') {
    block(c, x, y, '#2a2c33', '#565b68');
    drawStation(c, 'oven', cx, cy - 2, 56, it !== null && tile.phase !== 'burnt');
    // The oven door, glowing when something bakes.
    c.lineWidth = 2.5;
    box(c, x + 9, y + T + 3, T - 18, LIFT - 9, 4, it !== null && tile.phase !== 'burnt' ? '#ff9a3c' : '#16181d');
    line(c, [x + 14, y + T + 6.5, x + T - 14, y + T + 6.5], '#d7dbe0', 2.5);
  } else if (tile.kind === 'store' && tile.store !== null) {
    const dish = dishById(tile.store);
    const kept = g.stored[dish.id].slice(takenNow?.[dish.id] ?? 0);
    if (dish.id === 'barszcz') {
      // The balcony is behind a glass door in the wall: snow, a railing, and the pots of soup put out in the cold.
      const top = 9;
      const bottom = WALL + T - 2;
      c.lineWidth = 3;
      box(c, x + 2, top, T - 4, bottom - top, 5, '#8a4a1c');
      const dusk = 1 - g.timeLeft / ROUND_TIME;
      const sky = c.createLinearGradient(0, top, 0, bottom);
      sky.addColorStop(0, mix([70, 140, 230], [10, 14, 60], dusk));
      sky.addColorStop(0.7, mix([255, 180, 120], [40, 50, 120], dusk));
      c.lineWidth = 2.5;
      box(c, x + 8, top + 6, T - 16, bottom - top - 13, 3, '#ffffff');
      c.save();
      c.beginPath();
      c.rect(x + 9.5, top + 7.5, T - 19, bottom - top - 16);
      c.clip();
      c.fillStyle = sky;
      c.fillRect(x, top, T, bottom - top);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 7; i++) {
        c.beginPath();
        c.arc(x + 10 + ((i * 17 + Math.sin(now + i) * 4) % (T - 20)), top + 8 + ((now * (10 + (i % 3) * 5) + i * 31) % (bottom - top - 40)), 1.6, 0, Math.PI * 2);
        c.fill();
      }
      // The balcony floor under snow, and the railing.
      c.fillRect(x, bottom - 34, T, 34);
      for (let i = 0; i < 5; i++) line(c, [x + 12 + i * 10, bottom - 58, x + 12 + i * 10, bottom - 34], INK, 2);
      line(c, [x + 8, bottom - 58, x + T - 8, bottom - 58], INK, 3);
      kept.slice(0, 3).forEach((_, i, shown) => {
        const px = cx + (i - (shown.length - 1) / 2) * 15;
        drawItem(c, { ...mk('pot', ['barszcz']), phase: 'done' }, px, bottom - 24 + (i % 2) * 5, 24);
      });
      c.restore();
      line(c, [x + 9, top + (bottom - top) * 0.42, x + T - 9, top + (bottom - top) * 0.42], '#8a4a1c', 4);
      line(c, [x + 14, top + 12, x + 24, top + 12], 'rgba(255,255,255,0.8)', 2.5);
      c.lineWidth = 2;
      circ(c, x + T - 9, top + (bottom - top) * 0.55, 3.5, '#ffd91a');
    } else {
      block(c, x, y, '#c8102e', '#fffbe8');
      drawStore(c, dish.id, kept.length, cx, cy - 4, 50);
    }
    const newest = kept.at(-1);
    let badge = kept.length >= dish.target ? '#7be04a' : '#ffffff';
    if (dish.hot && newest !== undefined) {
      const warm = warmth(g, newest);
      badge = mix([120, 180, 255], [255, 110, 50], warm);
      if (warm > 0.3) {
        for (let i = 0; i < 3; i++) {
          const age = (now * 0.8 + i / 3) % 1;
          c.globalAlpha = (1 - age) * 0.7 * warm;
          circ(c, cx - 10 + i * 10 + Math.sin(now * 3 + i) * 2, cy - 8 - age * 20, 3 + age * 4, '#ffffff', null);
        }
        c.globalAlpha = 1;
      }
    }
    label(c, dish.store, cx, y + T - 9);
    if (takenNow !== null) return;
    // How many are there, on a badge that goes from red to blue as a hot dish cools.
    c.font = `15px ${COMIC}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 2.5;
    box(c, x + 3, y + 2, 30, 18, 9, badge);
    c.fillStyle = INK;
    c.fillText(`${kept.length}/${dish.target}`, x + 18, y + 12);
    return;
  } else {
    block(c, x, y, '#b8551a', '#ffb347');
  }
  c.lineWidth = 2.5;

  if (tile.kind === 'crate' && tile.crate !== null) {
    if (tile.crate === 'carp') {
      box(c, x + 6, y + 5, T - 12, T - 12, 16, '#fbfaf6');
      box(c, x + 12, y + 11, T - 24, T - 24, 11, '#7cc4e8', '#4a9cc7');
      c.save();
      c.translate(cx + Math.sin(now * 1.3 + ty) * 3, cy + Math.cos(now * 1.1 + ty) * 2);
      c.rotate(Math.sin(now * 1.3 + ty) * 0.3 + (ty % 2) * Math.PI);
      drawItem(c, mk('carp'), 0, 0, 32);
      c.restore();
    } else {
      box(c, x + 7, y + 6, T - 14, T - 14, 5, '#8a4a1c');
      box(c, x + 12, y + 11, T - 24, T - 24, 3, '#5e2f10', null);
      drawItem(c, mk(tile.crate), cx, cy - 2, 36);
    }
    label(c, ITEM_NAME[tile.crate], cx, y + T - 9);
  } else if (tile.kind === 'board' || tile.kind === 'stolnica' || tile.kind === 'grinder') {
    drawStation(c, tile.kind, cx, cy - 2, tile.kind === 'grinder' ? 44 : 54);
    if (it === null) label(c, STATION_NAME[tile.kind], cx, y + T - 9);
  } else if (tile.kind === 'plates') {
    for (let i = 2; i >= 0; i--) drawItem(c, mk('plate'), cx, cy - 2 - (2 - i) * 3, 44);
    label(c, 'miski', cx, y + T - 9);
  } else if (tile.kind === 'trash') {
    circ(c, cx, cy - 2, 21, '#4a4f57');
    circ(c, cx, cy - 2, 15, '#1e2126');
    label(c, 'kosz', cx, y + T - 9);
  } else if (tile.kind === 'stove' && it === null) {
    label(c, 'palnik', cx, y + T - 9);
  } else if (tile.kind === 'oven' && it === null) {
    label(c, STATION_NAME.oven, cx, y + T - 9);
  }

  if (it === null) return;
  const vessel = isVessel(it);
  drawItem(c, it, cx, tile.kind === 'oven' ? cy + 5 : vessel ? cy : cy - 2, vessel ? 56 : tile.kind === 'oven' ? 34 : 40);
  if (vessel && tile.kind !== 'stove' && it.parts.length === 0) label(c, ITEM_NAME[it.type], cx, y + T - 9);

  // How far along: a pot or a pan on a burner, the oven, or work on a board.
  let cooking: { ratio: number; done: boolean } | null = null;
  if (tile.kind === 'stove' && vessel) {
    if (it.phase === 'raw' && cookOutput(it.type, it.parts) !== null) cooking = { ratio: it.t / COOK_TIME[it.type], done: false };
    else if (it.phase === 'done') cooking = { ratio: it.t / BURN_TIME, done: true };
  } else if (tile.kind === 'oven') {
    if (tile.phase === 'cooking') cooking = { ratio: tile.t / COOK_TIME.oven, done: false };
    else if (tile.phase === 'done') cooking = { ratio: tile.t / BURN_TIME, done: true };
  }
  if (cooking !== null && !cooking.done) {
    bar(c, cx, y + 8, cooking.ratio, '#ffb13c');
    for (let i = 0; i < 3; i++) {
      const age = (now * 0.9 + i / 3) % 1;
      c.globalAlpha = (1 - age) * 0.5;
      circ(c, cx - 10 + i * 10 + Math.sin(now * 3 + i) * 2, cy - 6 - age * 22, 3 + age * 4, '#ffffff', null);
    }
    c.globalAlpha = 1;
  } else if (cooking !== null) {
    const danger = cooking.ratio;
    const blink = danger > 0.5 && Math.floor(now * 6) % 2 === 0;
    bar(c, cx, y + 8, 1 - danger, blink ? '#ff5a4a' : danger > 0.5 ? '#ffb13c' : '#8fe05a');
    if (danger > 0.5) {
      c.font = `26px ${COMIC}`;
      c.textAlign = 'center';
      c.fillStyle = blink ? '#ff5a4a' : '#fff6dd';
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.strokeText('!', cx + 22, y + 24);
      c.fillText('!', cx + 22, y + 24);
    }
  } else if ((tile.kind === 'board' || tile.kind === 'stolnica' || tile.kind === 'grinder') && tile.t > 0) {
    if (WORK[tile.kind][it.type] !== undefined) bar(c, cx, y + 8, tile.t / WORK_TIME[tile.kind], '#ff8a1f');
  }
};

/** What somebody looks like. The cook wears a headscarf; the family has hair, or not much of it. */
export interface Look {
  dress: string;
  head: 'scarf' | 'hair' | 'bald';
  hair: string;
  apron: boolean;
  mustache: boolean;
  /** 1 is a grown-up. */
  scale: number;
}

export interface Pose {
  /** Where the feet are, in tiles. */
  x: number;
  y: number;
  fx: number;
  fy: number;
  /** Seconds of walking so far, for the steps; null when standing. */
  walk: number | null;
  /** Waving the hands: working, or making a point. */
  busy: boolean;
  /** How much she leans into a dash, from 0 to 1, and to which side. */
  lean: number;
  held: Item | null;
}

const COOK: Look = { dress: '#2d7fd6', head: 'scarf', hair: '#e0162b', apron: true, mustache: false, scale: 1 };

/** Somebody standing up, with the feet at the point where they are. */
export const drawPerson = (c: C, look: Look, pose: Pose, now: number): void => {
  const { fx, fy, held } = pose;
  const bob = pose.walk === null ? 0 : Math.abs(Math.sin(pose.walk * 14)) * 3;
  const pace = pose.walk === null ? 0 : Math.sin(pose.walk * 14) * 4;
  const chop = pose.busy ? Math.sin(now * 28) * 3 : 0;
  const away = fy < -0.45;
  const carry = (): void => {
    if (held === null) return;
    // Facing away it is lifted over the head, so that it can still be seen; otherwise it is at the chest.
    const up = away ? 62 : 31;
    drawItem(c, held, fx * 17, -up - bob + fy * 4, isVessel(held) ? 44 : 32);
  };

  c.save();
  c.translate(pose.x * T, WALL + pose.y * T + 9);
  c.scale(look.scale, look.scale);
  ell(c, 2, 0, 19, 8, 0, 'rgba(26,18,16,0.3)', null);
  if (away) carry();
  c.save();
  c.rotate(pose.lean * 0.22);
  c.lineWidth = 2.5;
  ell(c, -7 + pace * 0.6, -2, 6.5, 4.5, 0, '#5e2f10');
  ell(c, 7 - pace * 0.6, -2, 6.5, 4.5, 0, '#5e2f10');
  c.translate(0, -bob);
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(-14, -31, 28, 28, [11, 11, 5, 5]);
  c.fillStyle = look.dress;
  c.fill();
  c.strokeStyle = INK;
  c.stroke();
  if (look.apron && away) {
    line(c, [-9, -19, 9, -19], '#ffffff', 3);
    circ(c, 0, -19, 3.2, '#ffffff');
  } else if (look.apron) {
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-8.5 + fx * 4, -25, 17, 20, 5);
    c.fillStyle = '#ffffff';
    c.fill();
    c.stroke();
  }
  // The hands: at the sides, together under what is carried, or up in the air.
  c.lineWidth = 2.5;
  const reach = held === null ? 0 : 1;
  for (const side of [-1, 1]) {
    const up = held !== null && away;
    const handX = up ? side * 15 : side * (15 - reach * 9) + fx * (5 + reach * 9);
    const handY = (up ? -50 : -17 - reach * 5) + fy * (3 + reach * 3) + side * chop + (held === null ? side * pace * 0.5 : 0) - (pose.busy && held === null ? 9 : 0);
    circ(c, handX, handY, 5, '#ffcf9e');
  }
  // The head, and what is on it.
  const hx = fx * 2.5;
  const hy = -42;
  circ(c, hx, hy, 13.5, '#ffcf9e');
  c.lineWidth = 3;
  if (look.head !== 'bald') {
    const from = Math.PI * 0.95 - fx * 0.35;
    c.beginPath();
    if (away) c.arc(hx, hy, 14.5, 0, Math.PI * 2);
    else {
      c.arc(hx, hy, 14.5, from, from + Math.PI * 1.1);
      c.quadraticCurveTo(hx, hy - (look.head === 'scarf' ? 9 : 5), hx + Math.cos(from) * 14.5, hy + Math.sin(from) * 14.5);
    }
    c.closePath();
    c.fillStyle = look.hair;
    c.fill();
    c.strokeStyle = INK;
    c.stroke();
  } else if (!away) {
    for (const side of [-1, 1]) circ(c, hx + side * 13, hy + 1, 3.5, look.hair);
  }
  if (look.head === 'scarf') {
    for (const [dx, dy] of away
      ? ([
          [0, 0],
          [-7, -5],
          [7, -5],
          [-6, 6],
          [6, 6],
        ] as const)
      : ([
          [-8, -8],
          [0, -11],
          [8, -8],
        ] as const))
      circ(c, hx + dx, hy + dy, 1.6, '#ffffff', null);
    if (away) {
      c.lineWidth = 2;
      circ(c, hx, hy + 13, 3.5, look.hair);
    }
  }
  if (!away) {
    c.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      circ(c, hx + side * 5 + fx * 4, hy + 2, 3.6, '#ffffff');
      circ(c, hx + side * 5 + fx * 5.4, hy + 2 + Math.max(0, fy) * 1.2, 1.7, INK, null);
      circ(c, hx + side * 9 + fx * 3, hy + 7, 2.2, 'rgba(224,22,43,0.35)', null);
    }
    c.strokeStyle = INK;
    c.beginPath();
    if (pose.busy && held === null) c.ellipse(hx + fx * 4, hy + 8, 3, 2.6 + Math.sin(now * 20) * 1.4, 0, 0, Math.PI * 2);
    else c.arc(hx + fx * 4, hy + 6, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
    c.stroke();
    if (look.mustache) {
      c.lineWidth = 2;
      ell(c, hx + fx * 4 - 3.5, hy + 5.5, 4, 2, 0.3, look.hair);
      ell(c, hx + fx * 4 + 3.5, hy + 5.5, 4, 2, -0.3, look.hair);
    }
  }
  c.restore();
  if (!away) carry();
  c.restore();
};

const drawPlayer = (c: C, g: Game, now: number): void => {
  const p = g.player;
  const fast = Math.min(1, Math.max(0, (Math.hypot(p.vx, p.vy) - 5) / 8));
  drawPerson(c, COOK, { x: p.x, y: p.y, fx: p.fx, fy: p.fy, walk: p.moving ? p.walk : null, busy: p.working, lean: fast * Math.sign(p.vx), held: p.held }, now);
  if (p.dashWait > 0) {
    c.beginPath();
    c.ellipse(p.x * T, WALL + p.y * T + 9, 24, 10, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.dashWait / DASH_COOLDOWN));
    c.strokeStyle = '#ffffff';
    c.lineWidth = 3;
    c.stroke();
  }
};

export const drawFloat = (c: C, float: Game['floats'][number]): void => {
  const f = { ...float, text: tr(float.text) };
  const x = f.x * T;
  const y = WALL + f.y * T;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (f.kind === 'pow') {
    c.font = `22px ${COMIC}`;
    const w = c.measureText(f.text).width;
    const rx = w / 2 + 20;
    const pop = Math.min(1, f.age / 0.1);
    const scale = 0.3 + 0.7 * pop + (pop >= 1 ? Math.sin(Math.min(1, (f.age - 0.1) / 0.18) * Math.PI) * 0.18 : 0);
    c.save();
    c.globalAlpha = f.age > 0.8 ? Math.max(0, 1 - (f.age - 0.8) / 0.2) : 1;
    c.translate(Math.max(rx, Math.min(VIEW_W - rx, x)), Math.max(30, y - 6 - f.age * 12));
    c.rotate(f.tilt);
    c.scale(scale * f.size, scale * f.size);
    c.beginPath();
    const spikes = 13;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? 1 : 0.68;
      c.lineTo(Math.cos(a) * rx * r, Math.sin(a) * 26 * r);
    }
    c.closePath();
    c.fillStyle = INK;
    c.save();
    c.translate(3, 3);
    c.fill();
    c.restore();
    c.fillStyle = f.color;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = INK;
    c.fillText(f.text, 0, 2);
    c.restore();
    return;
  }
  if (f.kind === 'say') {
    c.font = `17px ${COMIC}`;
    const w = c.measureText(f.text).width + 20;
    const bx = Math.max(w / 2 + 4, Math.min(VIEW_W - w / 2 - 4, x));
    const by = Math.max(18, y - 12);
    c.save();
    c.globalAlpha = f.age > 1.3 ? Math.max(0, 1 - (f.age - 1.3) / 0.3) : 1;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x - 6, by + 12);
    c.lineTo(x, by + 26);
    c.lineTo(x + 8, by + 12);
    c.closePath();
    c.fillStyle = '#ffffff';
    c.fill();
    c.strokeStyle = INK;
    c.stroke();
    box(c, bx - w / 2, by - 14, w, 28, 12, '#ffffff');
    c.fillStyle = '#ffffff';
    c.fillRect(x - 4.5, by + 10, 11, 4);
    c.fillStyle = INK;
    c.fillText(f.text, bx, by + 1);
    c.restore();
    return;
  }
  c.font = '800 13px system-ui, sans-serif';
  const w = c.measureText(f.text).width + 12;
  c.save();
  c.globalAlpha = Math.max(0, 1 - f.age / 1.6);
  c.lineWidth = 2;
  const tx = Math.max(w / 2 + 2, Math.min(VIEW_W - w / 2 - 2, x));
  const ty = y - f.age * 24;
  box(c, tx - w / 2, ty - 9, w, 18, 6, f.color);
  c.fillStyle = INK;
  c.fillText(f.text, tx, ty + 0.5);
  c.restore();
};

/** Things that are not part of the game itself, to be drawn among the furniture: the family at the end. */
export interface Extra {
  /** How far down a piece of furniture has been pushed out of the way, in pixels. */
  shift: (tx: number, ty: number) => number;
  /** How many of each dish have left where they were kept, for the table. */
  taken: Partial<Record<DishId, number>> | null;
  actors: { y: number; draw: (c: C) => void }[];
  bubbles: Game['floats'];
}

/** Set while the finale runs: the dishes that are already on the table. */
let takenNow: Extra['taken'] | null = null;

export const drawScene = (c: C, g: Game, now: number, extra: Extra | null = null): void => {
  takenNow = extra?.taken ?? null;
  // Furniture that is being pushed out is drawn where it has got to, among the people there.
  const pushed: Extra['actors'] = [];
  c.lineJoin = 'round';
  c.lineCap = 'round';
  drawWall(c, g, now);
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const dark = (tx + ty) % 2 === 1;
      c.fillStyle = dark ? '#ffd98a' : '#fff1c9';
      c.fillRect(tx * T, WALL + ty * T, T, T);
      if (dark) shade(c, tx * T, WALL + ty * T, T, T, 0.07);
    }
  }
  // Speed lines behind a dash, on the floor.
  for (const puff of g.puffs) {
    const speed = Math.hypot(puff.fx, puff.fy) || 1;
    const dx = puff.fx / speed;
    const dy = puff.fy / speed;
    c.globalAlpha = 1 - puff.age / 0.3;
    for (const side of [-12, 0, 12]) {
      const sx = puff.x * T - dy * side;
      const sy = WALL + puff.y * T - 10 + dx * side * 0.6;
      line(c, [sx, sy, sx - dx * 26, sy - dy * 26], INK, 4.5);
      line(c, [sx, sy, sx - dx * 26, sy - dy * 26], '#ffffff', 2.5);
    }
  }
  c.globalAlpha = 1;

  const drawLoose = (o: Game['loose'][number]): void => {
    const squeeze = 1 / (1 + o.z * 0.8);
    ell(c, o.x * T + 2, WALL + o.y * T + 9, 13 * squeeze, 6 * squeeze, 0, 'rgba(26,18,16,0.3)', null);
    c.save();
    c.translate(o.x * T, WALL + (o.y - o.z) * T);
    c.rotate(o.spin);
    drawItem(c, o.item, 0, 0, 30 + o.z * 8);
    c.restore();
  };
  // Row by row from the back, and within a row whatever stands nearer comes later.
  g.tiles.forEach((row, ty) => {
    row.forEach((tile, tx) => {
      if (tile.kind === 'floor') return;
      const down = extra?.shift(tx, ty) ?? 0;
      if (down > 0) {
        if (WALL + ty * T - LIFT + down < VIEW_H)
          pushed.push({
            y: ty + down / T + 0.99,
            draw: () => {
              c.save();
              c.translate(0, down);
              drawTile(c, g, tile, tx, ty, now);
              c.restore();
            },
          });
        return;
      }
      drawTile(c, g, tile, tx, ty, now);
      if (g.target !== null && !g.over && g.target.x === tx && g.target.y === ty) {
        const grow = Math.sin(now * 8) * 1.5;
        c.strokeStyle = INK;
        c.lineWidth = 7;
        c.beginPath();
        if (tile.kind === 'store' && tile.store === 'barszcz') c.roundRect(tx * T + 1 - grow, 8 - grow, T - 2 + grow * 2, WALL + T - 9 + grow * 2, 7);
        else c.roundRect(tx * T + 1 - grow, WALL + ty * T - LIFT + 1 - grow, T - 2 + grow * 2, T - 2 + grow * 2, 9);
        c.stroke();
        c.strokeStyle = '#ffd91a';
        c.lineWidth = 3.5;
        c.stroke();
      }
    });
    const actors: Extra['actors'] = g.loose.filter((o) => Math.floor(o.y) === ty).map((o) => ({ y: o.y, draw: () => drawLoose(o) }));
    if (Math.floor(g.player.y) === ty) actors.push({ y: g.player.y, draw: () => drawPlayer(c, g, now) });
    for (const actor of [...pushed, ...(extra?.actors ?? [])]) if (Math.max(0, Math.min(ROWS - 1, Math.floor(actor.y))) === ty) actors.push(actor);
    actors.sort((a, b) => a.y - b.y).forEach((a) => a.draw(c));
  });
  for (const f of g.floats) drawFloat(c, f);
  for (const f of extra?.bubbles ?? []) drawFloat(c, f);
};

// Small pictures for the order cards and the recipe book.

const cache = new Map<string, string>();

export const iconURL = (kind: 'item' | 'station' | 'dish' | 'store', id: string): string => {
  const key = `${kind}:${id}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = 72;
  canvas.height = 72;
  const c = canvas.getContext('2d');
  if (c === null) return '';
  if (kind === 'item') drawItem(c, mk(id as ItemId), 36, 36, 64);
  else if (kind === 'dish') drawDish(c, id as DishId, 36, 36, 68);
  else if (kind === 'store') drawStore(c, id as DishId, 1, 36, 36, 66);
  else drawStation(c, id as StationId, 36, 36, 62, id !== 'oven');
  const url = canvas.toDataURL();
  cache.set(key, url);
  return url;
};
