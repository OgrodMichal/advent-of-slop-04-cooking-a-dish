// Carols in the background, played by oscillators as a music box. The tunes are old enough to belong to everyone.

/** A melody note: MIDI pitch (0 is a rest) and length in steps. */
type Note = readonly [pitch: number, steps: number];

interface Tune {
  name: string;
  /** Seconds per step. */
  step: number;
  /** Steps in a bar. */
  bar: number;
  /** Steps of melody before the first full bar. */
  pickup: number;
  melody: readonly Note[];
  /** The bass note of every bar, as MIDI. */
  bass: readonly number[];
}

const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, A4 = 69, Bb4 = 70, B4 = 71, C5 = 72, D5 = 74, E5 = 76, F5 = 77;
const C3 = 48, F2 = 41, G2 = 43;

/** "Cicha noc" (Stille Nacht, Franz Xaver Gruber, 1818), in C, in eighths. */
const CICHA_NOC: Tune = {
  name: 'Cicha noc',
  step: 0.3,
  bar: 6,
  pickup: 0,
  melody: [
    [G4, 3], [A4, 1], [G4, 2], [E4, 6],
    [G4, 3], [A4, 1], [G4, 2], [E4, 6],
    [D5, 4], [D5, 2], [B4, 6],
    [C5, 4], [C5, 2], [G4, 6],
    [A4, 4], [A4, 2], [C5, 3], [B4, 1], [A4, 2],
    [G4, 3], [A4, 1], [G4, 2], [E4, 6],
    [A4, 4], [A4, 2], [C5, 3], [B4, 1], [A4, 2],
    [G4, 3], [A4, 1], [G4, 2], [E4, 6],
    [D5, 4], [D5, 2], [F5, 3], [D5, 1], [B4, 2],
    [C5, 6], [E5, 6],
    [C5, 2], [G4, 2], [E4, 2], [G4, 3], [F4, 1], [D4, 2],
    [C4, 6], [0, 6],
  ],
  bass: [C3, C3, C3, C3, G2, G2, C3, C3, F2, F2, C3, C3, F2, F2, C3, C3, G2, G2, C3, C3, C3, G2, C3, C3],
};

/** "O choinko" (O Tannenbaum, a traditional German tune), in F, in sixteenths. */
const VERSE: readonly Note[] = [
  [F4, 3], [F4, 1], [F4, 4], [G4, 4],
  [A4, 3], [A4, 1], [A4, 6], [A4, 2],
  [G4, 2], [A4, 2], [Bb4, 4], [E4, 4],
  [G4, 4], [F4, 4],
];
const O_CHOINKO: Tune = {
  name: 'O choinko',
  step: 0.15,
  bar: 12,
  pickup: 4,
  melody: [
    [C4, 4],
    ...VERSE, [C4, 4],
    ...VERSE, [0, 2], [C5, 2],
    [C5, 2], [A4, 2], [D5, 6], [C5, 2],
    [C5, 2], [Bb4, 2], [Bb4, 6], [Bb4, 2],
    [Bb4, 2], [G4, 2], [C5, 6], [Bb4, 2],
    [Bb4, 2], [A4, 2], [A4, 4], [C4, 4],
    ...VERSE, [0, 4],
  ],
  bass: [F2, F2, C3, F2, F2, F2, C3, F2, F2, G2, C3, F2, F2, F2, C3, F2],
};

const TUNES: readonly Tune[] = [CICHA_NOC, O_CHOINKO];
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export interface Music {
  use(context: AudioContext): void;
  set(on: boolean): void;
  /** Call often: it books the notes of the next half second. */
  tick(): void;
}

export const createMusic = (): Music => {
  let audio: AudioContext | null = null;
  let out: GainNode | null = null;
  let on = false;
  let tune = 0;
  let index = 0;
  /** Steps of the current tune already booked, and when the next note starts. */
  let steps = 0;
  let next = 0;

  const bell = (freq: number, at: number, length: number, volume: number): void => {
    if (audio === null || out === null) return;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(out);
    for (const [ratio, level] of [
      [1, 1],
      [2, 0.35],
      [4, 0.1],
    ] as const) {
      const osc = audio.createOscillator();
      const part = audio.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * ratio;
      part.gain.value = level;
      osc.connect(part).connect(gain);
      osc.start(at);
      osc.stop(at + length + 0.05);
    }
  };

  const restart = (): void => {
    index = 0;
    steps = 0;
    next = (audio?.currentTime ?? 0) + 0.25;
  };

  return {
    use(context) {
      if (audio === context) return;
      audio = context;
      out = context.createGain();
      out.gain.value = 0;
      out.connect(context.destination);
      restart();
    },
    set(value) {
      if (value && !on) restart();
      on = value;
      if (audio === null || out === null) return;
      // Off means off at once, also for the notes already booked.
      out.gain.cancelScheduledValues(audio.currentTime);
      out.gain.setTargetAtTime(on ? 0.5 : 0, audio.currentTime, 0.03);
    },
    tick() {
      if (audio === null || !on) return;
      if (next < audio.currentTime) next = audio.currentTime + 0.05;
      while (next < audio.currentTime + 0.5) {
        const playing = TUNES[tune % TUNES.length];
        const now = playing?.melody[index];
        if (playing === undefined || now === undefined) {
          // The tune is over: a breath, then the next one.
          tune += 1;
          index = 0;
          steps = 0;
          next += 1.2;
          continue;
        }
        const [pitch, length] = now;
        if (pitch !== 0) bell(hz(pitch), next, Math.max(0.9, length * playing.step * 1.6), 0.16);
        // A low note at the start of every bar that begins inside this note.
        for (let s = steps; s < steps + length; s++) {
          const inBar = s - playing.pickup;
          if (inBar < 0 || inBar % playing.bar !== 0) continue;
          const root = playing.bass[inBar / playing.bar];
          if (root === undefined) continue;
          const at = next + (s - steps) * playing.step;
          bell(hz(root), at, playing.bar * playing.step * 1.1, 0.14);
          bell(hz(root + 12), at, playing.bar * playing.step * 0.9, 0.06);
        }
        steps += length;
        next += length * playing.step;
        index += 1;
      }
    },
  };
};
