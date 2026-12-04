// "I won't make it, I need help!": four more cooks storm the kitchen and do everything that is left.

import type { Extra, Look } from './draw';
import { drawPerson } from './draw';
import type { Game } from './game';

const COOKS: readonly Look[] = [
  { dress: '#c2408f', head: 'scarf', hair: '#ffd91a', apron: true, mustache: false, scale: 1 },
  { dress: '#1f9d4d', head: 'scarf', hair: '#7b3fb5', apron: true, mustache: false, scale: 1.06 },
  { dress: '#7b3fb5', head: 'scarf', hair: '#2d9fb5', apron: true, mustache: false, scale: 0.94 },
  { dress: '#ff8a1f', head: 'scarf', hair: '#1f9d4d', apron: true, mustache: false, scale: 1 },
];

type Spot = readonly [x: number, y: number, fx: number, fy: number];

/** Each has her part of the kitchen and rushes between its stations. */
const ROUNDS: readonly (readonly Spot[])[] = [
  [[1.5, 1.4, 0, -1], [3.5, 2.5, 0, 1], [3.5, 1.4, 0, -1], [4.5, 2.5, 0, 1], [2.5, 1.4, 0, -1]],
  [[6.5, 1.4, 0, -1], [7.5, 2.5, 0, 1], [9.5, 1.4, 0, -1], [11.4, 2.5, 1, 0], [11.5, 1.4, 0, -1]],
  [[1.5, 5.5, 0, 1], [3.5, 4.5, 0, -1], [2.5, 5.5, 0, 1], [5.5, 5.5, 0, 1], [4.5, 4.5, 0, -1]],
  [[6.5, 5.5, 0, 1], [7.5, 4.5, 0, -1], [11.4, 4.5, 1, 0], [11.4, 3.5, 1, 0], [8.5, 5.5, 0, 1]],
];

const WORDS = ['CIACH!', 'BULG!', 'SYYK!', 'LEP LEP!', 'TRRR!', 'SIEKU!', 'MIESZU!', 'PAC!'];
const STEP = 0.8;
const RUN = 0.3;

/** The four helpers, `g.help` seconds after they were called. */
export const helpers = (g: Game, now: number): Extra => {
  const t = g.help ?? 0;
  const actors: Extra['actors'] = [];
  const bubbles: Extra['bubbles'] = [];
  COOKS.forEach((look, h) => {
    const round = ROUNDS[h] ?? [];
    const local = t - 0.25 - h * 0.15;
    if (local < 0 || round.length === 0) return;
    const n = Math.floor(local / STEP);
    const phase = local - n * STEP;
    const from = round[(n + round.length - 1) % round.length];
    const to = round[n % round.length];
    if (from === undefined || to === undefined) return;
    const running = n > 0 && phase < RUN;
    const k = n === 0 ? 1 : Math.min(1, phase / RUN);
    const x = from[0] + (to[0] - from[0]) * k;
    const y = from[1] + (to[1] - from[1]) * k;
    const d = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const shown = Math.min(1, local / 0.2);
    actors.push({
      y,
      draw: (c) =>
        drawPerson(
          c,
          { ...look, scale: look.scale * shown },
          {
            x,
            y,
            fx: running ? (to[0] - from[0]) / d : to[2],
            fy: running ? (to[1] - from[1]) / d : to[3],
            walk: running ? now : null,
            busy: !running,
            lean: running ? 0.8 : 0,
            held: null,
          },
          now,
        ),
    });
    if (!running && (n + h) % 2 === 0 && phase - RUN < 0.45)
      bubbles.push({
        x: x + to[2] * 0.2,
        y: y - 1.25,
        text: n === 0 ? 'PUF!' : (WORDS[(n * 3 + h) % WORDS.length] ?? ''),
        color: '#ffffff',
        age: phase - (n === 0 ? 0 : RUN),
        kind: 'pow',
        tilt: h % 2 === 0 ? -0.1 : 0.1,
        size: 0.75,
      });
  });
  return { shift: () => 0, taken: null, actors, bubbles };
};
