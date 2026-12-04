// The page: the list of dishes beside the kitchen, the screens, the keys and the touch controls, and the loop.

import './style.css';
import { DISHES, FULL_TABLE_BONUS, ITEM_NAME, STATION_NAME, recipeLines } from './data';
import type { Dish } from './data';
import { VIEW_H, VIEW_W, drawScene, iconURL } from './draw';
import { callHelp, dash, fullTable, interact, newGame, startWork, throwItem, update, warmth } from './game';
import type { GameEvent } from './game';
import { FINALE_LENGTH, finale } from './finale';
import { helpers } from './help';
import { getLang, setLang, tr } from './i18n';
import { createMusic } from './music';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className !== '') node.className = className;
  if (text !== '') {
    node.textContent = tr(text);
    shown.push({ node, pl: text, attr: null });
  }
  return node;
};

/** Every text on the page with the Polish it came from, so that the language can change under it. */
const shown: { node: HTMLElement; pl: string; attr: string | null }[] = [];
const attr = (node: HTMLElement, name: string, pl: string): void => {
  node.setAttribute(name, tr(pl));
  shown.push({ node, pl, attr: name });
};

const icon = (kind: 'item' | 'station' | 'dish' | 'store', id: string, title: string, className = 'ico'): HTMLImageElement => {
  const img = el('img', className);
  img.src = iconURL(kind, id);
  attr(img, 'alt', title);
  attr(img, 'title', title);
  return img;
};

const recipe = (dish: Dish): HTMLElement => {
  const box = el('div', 'recipe');
  for (const tokens of recipeLines(dish)) {
    const line = el('div', 'line');
    for (const token of tokens) {
      if (token.k === 'item') line.append(icon('item', token.id, ITEM_NAME[token.id]));
      else if (token.k === 'dish') line.append(icon('store', token.id, dish.store, 'ico put'));
      else if (token.k === 'plus') line.append(el('span', 'sym', '+'));
      else if (token.k === 'to') line.append(el('span', 'sym', '→'));
      else {
        const via = el('span', 'via');
        via.append(icon('station', token.station, STATION_NAME[token.station], 'ico tool'), el('span', 'sym', '→'));
        line.append(via);
      }
    }
    box.append(line);
  }
  return box;
};

// The page.

const snow = el('div', 'snow');
snow.setAttribute('aria-hidden', 'true');
document.body.prepend(snow);

const hud = el('header', 'hud');
const brand = el('h1', 'brand', 'Overpieroged');
const scoreBox = el('div', 'stat');
const scoreValue = el('b', '', '0');
scoreBox.append(el('span', '', 'Punkty'), scoreValue);
const timeBox = el('div', 'stat');
const timeValue = el('b', '', '5:00');
timeBox.append(el('span', '', 'Do pierwszej gwiazdki'), timeValue);
const helpButton = el('button', 'ghost help', 'Nie wyrobię się, potrzebna pomoc!');
const pauseButton = el('button', 'ghost', 'Pauza (P)');
const langButton = el('button', 'ghost lang');
const musicButton = el('button', 'ghost');
const soundButton = el('button', 'ghost');
hud.append(brand, scoreBox, timeBox, helpButton, pauseButton, musicButton, soundButton, langButton);

const listBox = el('section', 'orders');
attr(listBox, 'aria-label', 'Dania na wigilijny stół');

const stage = el('div', 'stage');
const canvas = el('canvas');
const overlay = el('div', 'overlay');
stage.append(canvas, overlay);

const touch = el('div', 'touch');
const stick = el('div', 'stick');
const knob = el('div', 'knob');
stick.append(knob);
const grabButton = el('button', 'pad grab', 'Weź / odłóż');
const workButton = el('button', 'pad work', 'Pracuj');
const dashButton = el('button', 'pad dash', 'Zryw');
const throwButton = el('button', 'pad throw', 'Rzuć');
const pads = el('div', 'pads');
pads.append(dashButton, throwButton, workButton, grabButton);
touch.append(stick, pads);

const hint = el('p', 'hint');
const HINT =
  '<kbd>WASD</kbd> / <kbd>strzałki</kbd> ruch · <kbd>Spacja</kbd> weź, odłóż, połącz · <kbd>E</kbd> krój, zagniataj, miel · <kbd>Shift</kbd> zryw · <kbd>F</kbd> rzut · <kbd>P</kbd> pauza';
hint.innerHTML = tr(HINT);

const side = el('aside', 'side');
const legend = el('p', 'legend');
legend.append(el('b', 'cold', 'Niebieskie mogą stygnąć: rób najpierw.'), ' ', el('b', 'hot', 'Czerwone na ciepło: rób na końcu.'));
side.append(legend, listBox);

app.append(hud, side, stage, touch, hint);

const maybeContext = canvas.getContext('2d');
if (maybeContext === null) throw new Error('No 2D canvas here');
const ctx: CanvasRenderingContext2D = maybeContext;

const resize = (): void => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = stage.clientWidth;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(((width * VIEW_H) / VIEW_W) * dpr);
};
new ResizeObserver(resize).observe(stage);
resize();

// Sounds: a few notes from an oscillator, nothing to download. The carols are in music.ts.

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    // Storage can be blocked; the game works without it.
    return null;
  }
};
const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // As above.
  }
};

let audio: AudioContext | null = null;
let muted = read('overpieroged-muted') === '1';
let carols = read('overpieroged-carols') !== '0';
const music = createMusic();

/** The sound switch silences everything, carols too. The carols have a switch of their own as well. */
const showSound = (): void => {
  soundButton.textContent = tr(muted ? 'Dźwięk: wył.' : 'Dźwięk: wł.');
  musicButton.textContent = tr(carols && !muted ? 'Kolędy: wł.' : 'Kolędy: wył.');
  music.set(carols && !muted);
};
showSound();

const note = (freq: number, at: number, length: number, type: OscillatorType = 'triangle', volume = 0.12): void => {
  if (audio === null || muted) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const start = audio.currentTime + at;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length);
};

const SOUNDS: Record<GameEvent, () => void> = {
  pick: () => note(520, 0, 0.07),
  put: () => note(360, 0, 0.07),
  combine: () => (note(520, 0, 0.08), note(700, 0.07, 0.1)),
  worked: () => (note(660, 0, 0.08), note(880, 0.08, 0.12)),
  cooked: () => (note(784, 0, 0.12), note(1047, 0.12, 0.25)),
  burnt: () => (note(160, 0, 0.35, 'sawtooth', 0.1), note(120, 0.15, 0.4, 'sawtooth', 0.1)),
  stored: () => (note(523, 0, 0.1), note(659, 0.1, 0.1), note(784, 0.2, 0.1), note(1047, 0.3, 0.3)),
  full: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => note(f, 0.4 + i * 0.1, 0.4)),
  wrong: () => note(180, 0, 0.12, 'square', 0.06),
  dash: () => note(240, 0, 0.12, 'sawtooth', 0.05),
  throw: () => (note(500, 0, 0.06), note(760, 0.05, 0.08)),
  land: () => note(300, 0, 0.08),
  help: () => [392, 523, 659, 784].forEach((f, i) => note(f, i * 0.07, 0.12, 'square', 0.12)),
  end: () => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.13, 0.35)),
};

const doorbell = (): void => {
  note(659, 0.1, 0.5, 'sine', 0.2);
  note(523, 0.5, 0.8, 'sine', 0.2);
};

// The round.

let game = newGame();
let mode: 'start' | 'play' | 'pause' | 'finale' | 'end' = 'start';
/** Seconds since the cooking stopped and the family came in, or null while it is still going on. */
let finaleTime: number | null = null;
/** The game that set the record, so that showing its result again still says so. */
let recordIn: typeof game | null = null;
let best = Number(read('overpieroged-best') ?? 0) || 0;

const keys = new Set<string>();
const pad = { x: 0, y: 0 };

const rules = (): HTMLElement => {
  const list = el('ul', 'steps');
  for (const text of [
    'Obok kuchni jest lista wszystkiego, co ma trafić na wigilijny stół. Kolejność wybierasz sam.',
    'Gotowe dania odkładaj na miejsce: barszcz razem z garnkiem na balkon, makowiec na paterę, kutię do kredensu, pierogi na półmisek, karpia na tackę.',
    'Pierogi i karp stygną i tracą punkty, więc rób je na końcu. Barszcz, makowiec i kutia mogą czekać.',
    'Krój, zagniataj i miel klawiszem E. Składniki łącz na blacie albo wrzucaj po kolei do garnka.',
    'Garnki i patelnię można nosić. Na palniku gotują, ale też się przypalają. Zapasowe garnki stoją po lewej.',
    'Shift to zryw, a F rzuca składnikiem: na blat, do garnka albo prosto na półmisek.',
  ])
    list.append(el('li', '', text));
  return list;
};

const panel = (title: string, ...children: (HTMLElement | string)[]): HTMLElement => {
  const box = el('div', 'panel');
  box.append(el('h2', '', title), ...children);
  return box;
};

const show = (next: typeof mode): void => {
  mode = next;
  overlay.replaceChildren();
  overlay.hidden = next === 'play';
  // At the end the kitchen stays in view: the family is in it.
  overlay.classList.toggle('clear', next === 'finale' || next === 'end');
  touch.classList.toggle('on', next === 'play');
  if (next === 'start') {
    const go = el('button', 'primary', 'Zaczynamy!');
    go.addEventListener('click', start);
    overlay.append(
      panel(
        'Overpieroged',
        el('p', 'lead', 'Goście zaraz siadają do stołu, a babcia jest w kuchni sama. Przygotuj Wigilię, zanim na niebie pojawi się pierwsza gwiazdka!'),
        rules(),
        go,
      ),
    );
    go.focus({ preventScroll: true });
  } else if (next === 'pause') {
    const back = el('button', 'primary', 'Wracam do garów');
    back.addEventListener('click', () => show('play'));
    overlay.append(panel('Pauza', rules(), back));
    back.focus({ preventScroll: true });
  } else if (next === 'finale') {
    const skip = el('button', 'ghost skip', 'Pomiń ▸');
    skip.addEventListener('click', () => show('end'));
    overlay.append(skip);
  } else if (next === 'end') {
    const record = game.score > best || recordIn === game;
    if (record) {
      recordIn = game;
      best = game.score;
      write('overpieroged-best', String(best));
    }
    const stars = game.score >= 300 ? 3 : game.score >= 200 ? 2 : game.score >= 100 ? 1 : 0;
    const verdict = game.help !== null ? 'Kucharki uratowały Wigilię. Babcia udaje, że tak miało być.' :
      ['Goście podzielili się opłatkiem i poszli spać głodni.', 'Skromna Wigilia, ale nikt nie narzekał.', 'Stół się uginał. Babcia jest dumna!', 'Dwanaście dań i dokładki. Wigilia jak z bajki!'][stars] ?? '';
    const table = el('ul', 'table');
    for (const dish of DISHES) {
      const kept = game.stored[dish.id];
      const warm = kept.filter((at) => warmth(game, at) > 0.3).length;
      const row = el('li');
      row.append(
        icon('store', dish.id, dish.store, 'ico'),
        el('strong', '', `${tr(dish.name)}: ${kept.length}/${dish.target}`),
        el('span', '', dish.hot && kept.length > 0 ? `${tr('ciepłe')} ${warm}, ${tr('zimne')} ${kept.length - warm}` : ''),
      );
      table.append(row);
    }
    const again = el('button', 'primary', 'Jeszcze raz');
    again.addEventListener('click', start);
    const bonus = game.help !== null ? ` ${tr('Z pomocą kucharek: ich dania są bez punktów.')}` : fullTable(game) ? ` (${tr('komplet')} +${FULL_TABLE_BONUS}${game.early !== null && game.early > 0 ? `, ${tr('czas')} +${game.early}` : ''})` : '';
    const left = el('div', 'col');
    left.append(el('h2', '', 'Pierwsza gwiazdka!'), el('p', 'stars', '★'.repeat(stars) + '☆'.repeat(3 - stars)), el('p', 'lead', verdict));
    const right = el('div', 'col');
    right.append(el('p', 'result', `${tr('Punkty')}: ${game.score}`), el('p', 'small', `${bonus} ${record ? tr('Nowy rekord!') : `${tr('Rekord')}: ${best}`}`.trim()), again);
    const box = el('div', 'panel');
    box.append(left, table, right);
    overlay.append(box);
    again.focus({ preventScroll: true });
  }
};

function start(): void {
  audio ??= new AudioContext();
  void audio.resume();
  music.use(audio);
  showSound();
  game = newGame();
  finaleTime = null;
  keys.clear();
  show('play');
}

// The list: one card for every dish, always there, with what is already put away.

const pips = new Map<string, HTMLElement>();
const counts = new Map<string, HTMLElement>();
for (const dish of DISHES) {
  const card = el('div', `card order ${dish.hot ? 'hot' : 'cold'}`);
  const head = el('div', 'head');
  const count = el('span', 'count');
  const row = el('div', 'pips');
  head.append(icon('dish', dish.id, dish.name, 'ico big'), el('strong', '', dish.name), row, count);
  pips.set(dish.id, row);
  counts.set(dish.id, count);
  attr(card, 'title', dish.hot ? 'Na ciepło: stygnie, rób na końcu' : 'Może stygnąć: rób najpierw');
  card.append(head, recipe(dish));
  listBox.append(card);
}

const renderList = (): void => {
  for (const dish of DISHES) {
    const kept = game.stored[dish.id];
    const row = pips.get(dish.id);
    const count = counts.get(dish.id);
    if (row === undefined || count === undefined) continue;
    const text = `${kept.length}/${dish.target}`;
    if (count.textContent !== text) {
      count.textContent = text;
      row.closest('.card')?.classList.toggle('complete', kept.length >= dish.target);
    }
    const slots = Math.max(dish.target, kept.length);
    while (row.children.length < slots) row.append(el('i', 'pip'));
    while (row.children.length > slots) row.lastElementChild?.remove();
    [...row.children].forEach((pip, i) => {
      const at = kept[i];
      if (!(pip instanceof HTMLElement)) return;
      if (at === undefined) {
        pip.style.background = '';
        pip.title = tr('do zrobienia');
        return;
      }
      const warm = warmth(game, at);
      const mixTo = (cold: number, hot: number): number => Math.round(cold + (hot - cold) * warm);
      pip.style.background = dish.hot ? `rgb(${mixTo(45, 255)},${mixTo(127, 90)},${mixTo(214, 31)})` : '#1f9d4d';
      pip.title = tr(dish.hot ? (warm > 0.3 ? 'ciepłe' : 'wystygło') : 'gotowe');
    });
  }
};

// The language: Polish, or English at a click. Everything already on the page is said again.

const TITLE = 'Overpieroged: wigilijna gorączka w kuchni';
const applyLang = (): void => {
  for (let i = shown.length - 1; i >= 0; i--) {
    const entry = shown[i];
    if (entry === undefined) continue;
    if (!entry.node.isConnected) shown.splice(i, 1);
    else if (entry.attr !== null) entry.node.setAttribute(entry.attr, tr(entry.pl));
    else if (entry.node.childElementCount === 0) entry.node.textContent = tr(entry.pl);
  }
  hint.innerHTML = tr(HINT);
  langButton.textContent = getLang() === 'pl' ? 'English' : 'Polski';
  langButton.lang = getLang() === 'pl' ? 'en' : 'pl';
  document.documentElement.lang = getLang();
  document.title = tr(TITLE);
  showSound();
};
langButton.addEventListener('click', () => {
  setLang(getLang() === 'pl' ? 'en' : 'pl');
  write('overpieroged-lang', getLang());
  applyLang();
  // The panel over the kitchen is built anew, in the other language.
  if (mode !== 'play') show(mode);
});
if (read('overpieroged-lang') === 'en') setLang('en');

// Keys and touch.

const MOVE: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};
const WORK_KEYS = new Set(['KeyE', 'KeyK']);
const DASH_KEYS = new Set(['ShiftLeft', 'ShiftRight', 'KeyL']);
const THROW_KEYS = new Set(['KeyF', 'KeyQ']);
const GRAB_KEYS = new Set(['Space', 'KeyJ', 'Enter']);

const togglePause = (): void => {
  if (mode === 'play') show('pause');
  else if (mode === 'pause') show('play');
};

window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  // The key itself as a fallback, for keyboards that report no position.
  const code = event.code !== '' ? event.code : `Key${event.key.toUpperCase()}`;
  if (code === 'KeyP' || (code === 'Escape' && mode !== 'finale')) return togglePause();
  if (code === 'KeyM') return toggleSound();
  if (mode === 'finale' && (GRAB_KEYS.has(code) || code === 'Escape')) return show('end');
  if (mode !== 'play') return;
  if (code in MOVE || WORK_KEYS.has(code) || GRAB_KEYS.has(code)) event.preventDefault();
  if (!event.repeat) {
    if (GRAB_KEYS.has(code)) interact(game);
    if (WORK_KEYS.has(code)) startWork(game);
    if (DASH_KEYS.has(code)) dash(game);
    if (THROW_KEYS.has(code)) throwItem(game);
  }
  keys.add(code);
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => {
  keys.clear();
  if (mode === 'play') show('pause');
});

function toggleSound(): void {
  muted = !muted;
  showSound();
  write('overpieroged-muted', muted ? '1' : '0');
}
soundButton.addEventListener('click', toggleSound);
musicButton.addEventListener('click', () => {
  // Asking for carols while everything is silent turns the sound back on.
  carols = muted ? true : !carols;
  muted = false;
  showSound();
  write('overpieroged-carols', carols ? '1' : '0');
  write('overpieroged-muted', '0');
});
pauseButton.addEventListener('click', togglePause);
helpButton.addEventListener('click', () => {
  if (mode === 'play') callHelp(game);
});
// A clicked button keeps the keyboard, and Space or Enter in the game would then press it again.
for (const button of [soundButton, musicButton, pauseButton, helpButton, langButton]) button.addEventListener('click', () => button.blur());

const moveStick = (event: PointerEvent): void => {
  const rect = stick.getBoundingClientRect();
  const half = rect.width / 2;
  let x = (event.clientX - rect.left - half) / half;
  let y = (event.clientY - rect.top - half) / half;
  const length = Math.hypot(x, y);
  if (length > 1) {
    x /= length;
    y /= length;
  }
  pad.x = x;
  pad.y = y;
  knob.style.transform = `translate(${x * half * 0.6}px, ${y * half * 0.6}px)`;
};
const dropStick = (): void => {
  pad.x = 0;
  pad.y = 0;
  knob.style.transform = '';
};
stick.addEventListener('pointerdown', (event) => {
  stick.setPointerCapture(event.pointerId);
  moveStick(event);
});
stick.addEventListener('pointermove', (event) => {
  if (stick.hasPointerCapture(event.pointerId)) moveStick(event);
});
stick.addEventListener('pointerup', dropStick);
stick.addEventListener('pointercancel', dropStick);
for (const [button, act] of [
  [grabButton, interact],
  [workButton, startWork],
  [dashButton, dash],
  [throwButton, throwItem],
] as const) {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (mode === 'play') act(game);
  });
}
touch.addEventListener('contextmenu', (event) => event.preventDefault());

// The loop.

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

let last = performance.now();
const frame = (now: number): void => {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (mode === 'play') {
    let mx = pad.x;
    let my = pad.y;
    for (const code of keys) {
      const dir = MOVE[code];
      if (dir !== undefined) {
        mx += dir[0];
        my += dir[1];
      }
    }
    update(game, dt, { mx, my });
    for (const event of game.events) SOUNDS[event]();
    game.events.length = 0;
    if (game.over) {
      finaleTime = 0;
      game.floats = [];
      doorbell();
      show('finale');
    }
  } else if (finaleTime !== null) {
    finaleTime += dt;
    if (mode === 'finale' && finaleTime > FINALE_LENGTH) show('end');
  }
  music.tick();
  const scale = canvas.width / VIEW_W;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawScene(ctx, game, now / 1000, finaleTime !== null ? finale(game, finaleTime, now / 1000) : game.help !== null ? helpers(game, now / 1000) : null);
  helpButton.disabled = mode !== 'play' || game.help !== null;
  renderList();
  scoreValue.textContent = String(game.score);
  timeValue.textContent = clock(Math.ceil(game.timeLeft));
  timeBox.classList.toggle('late', game.timeLeft < 30);
  requestAnimationFrame(frame);
};

applyLang();
show('start');
requestAnimationFrame(frame);
// The comic lettering on the canvas appears once the font is there.
void document.fonts.load("22px 'Bangers'");

if (import.meta.env.DEV) {
  // For trying things from the browser console while developing.
  Object.assign(window, { overpieroged: { game: () => game } });
}
