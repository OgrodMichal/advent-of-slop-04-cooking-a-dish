// The rules of the kitchen: what exists, what turns into what, and what the guests order.

export type ItemId =
  | 'flour'
  | 'cabbage'
  | 'beet'
  | 'mushroom'
  | 'poppy'
  | 'wheat'
  | 'honey'
  | 'carp'
  | 'dough'
  | 'filling'
  | 'beet_cut'
  | 'carp_cut'
  | 'carp_breaded'
  | 'pierogi_raw'
  | 'pierogi'
  | 'barszcz'
  | 'poppy_ground'
  | 'makowiec_raw'
  | 'makowiec'
  | 'wheat_cooked'
  | 'carp_fried'
  | 'burnt'
  | 'plate'
  | 'pot'
  | 'pan';

export type WorkStation = 'board' | 'stolnica' | 'grinder';
export type CookStation = 'pot' | 'pan' | 'oven';
export type StationId = WorkStation | CookStation;

export const ITEM_NAME: Record<ItemId, string> = {
  flour: 'mąka',
  cabbage: 'kapusta',
  beet: 'buraki',
  mushroom: 'grzyby',
  poppy: 'mak',
  wheat: 'pszenica',
  honey: 'miód',
  carp: 'karp',
  dough: 'ciasto',
  filling: 'farsz',
  beet_cut: 'pokrojone buraki',
  carp_cut: 'dzwonka karpia',
  carp_breaded: 'karp w mące',
  pierogi_raw: 'surowe pierogi',
  pierogi: 'pierogi',
  barszcz: 'barszcz',
  poppy_ground: 'zmielony mak',
  makowiec_raw: 'surowy makowiec',
  makowiec: 'makowiec',
  wheat_cooked: 'ugotowana pszenica',
  carp_fried: 'smażony karp',
  burnt: 'spalenizna',
  plate: 'talerz',
  pot: 'garnek',
  pan: 'patelnia',
};

export const STATION_NAME: Record<StationId, string> = {
  board: 'deska',
  stolnica: 'stolnica',
  grinder: 'maszynka',
  pot: 'garnek',
  pan: 'patelnia',
  oven: 'piekarnik',
};

/** Hold the work key at the station: input turns into output. */
export const WORK: Record<WorkStation, Partial<Record<ItemId, ItemId>>> = {
  board: { cabbage: 'filling', beet: 'beet_cut', carp: 'carp_cut' },
  stolnica: { flour: 'dough' },
  grinder: { poppy: 'poppy_ground' },
};
export const WORK_TIME: Record<WorkStation, number> = { board: 1.8, stolnica: 2.2, grinder: 2.2 };

/**
 * Heat: everything in `inputs` together turns into `output`, then burns. A pot and a pan are things that can be
 * carried and cook only on a burner; what goes into them goes in one by one, in any order. The oven stays put.
 */
export interface CookRule {
  station: CookStation;
  inputs: readonly ItemId[];
  output: ItemId;
}
export const COOK: readonly CookRule[] = [
  { station: 'pot', inputs: ['beet_cut', 'mushroom'], output: 'barszcz' },
  { station: 'pot', inputs: ['pierogi_raw'], output: 'pierogi' },
  { station: 'pot', inputs: ['wheat'], output: 'wheat_cooked' },
  { station: 'pan', inputs: ['carp_breaded'], output: 'carp_fried' },
  { station: 'oven', inputs: ['makowiec_raw'], output: 'makowiec' },
];

/** What comes out when exactly `parts` are heated at the station, if anything. */
export const cookOutput = (station: CookStation, parts: readonly ItemId[]): ItemId | null =>
  COOK.find((r) => r.station === station && r.inputs.length === parts.length && r.inputs.every((i) => parts.includes(i)))?.output ?? null;

/** Can `add` join `parts` at the station, on the way to something? */
export const canAdd = (station: CookStation, parts: readonly ItemId[], add: ItemId): boolean =>
  !parts.includes(add) && COOK.some((r) => r.station === station && [...parts, add].every((p) => r.inputs.includes(p)));

/** Long enough to go and do something else in the meantime. */
export const COOK_TIME: Record<CookStation, number> = { pot: 16, pan: 12, oven: 22 };
export const BURN_TIME = 14;

/** Put one on the other, in either order. */
export const COMBOS: readonly (readonly [ItemId, ItemId, ItemId])[] = [
  ['dough', 'filling', 'pierogi_raw'],
  ['dough', 'poppy_ground', 'makowiec_raw'],
  ['carp_cut', 'flour', 'carp_breaded'],
];

export const combine = (a: ItemId, b: ItemId): ItemId | null => {
  for (const [x, y, out] of COMBOS) {
    if ((a === x && b === y) || (a === y && b === x)) return out;
  }
  return null;
};

export type DishId = 'barszcz' | 'karp' | 'pierogi' | 'makowiec' | 'kutia';

export interface Dish {
  id: DishId;
  name: string;
  /** What makes the dish: one thing, or several together in a bowl, in any order. */
  parts: readonly ItemId[];
  points: number;
  /** How many the Christmas Eve table needs. More can be made. */
  target: number;
  /** Served hot: it cools down while it waits, and a cold one is worth less. */
  hot: boolean;
  /** Where the finished dish is kept until supper. */
  store: string;
}

/** In the order that makes sense: what may go cold first, what must be hot last. */
export const DISHES: readonly Dish[] = [
  { id: 'barszcz', name: 'Barszcz czerwony', parts: ['barszcz'], points: 20, target: 2, hot: false, store: 'balkon' },
  { id: 'makowiec', name: 'Makowiec', parts: ['makowiec'], points: 35, target: 2, hot: false, store: 'patera' },
  { id: 'kutia', name: 'Kutia', parts: ['wheat_cooked', 'poppy_ground', 'honey'], points: 30, target: 1, hot: false, store: 'kredens' },
  { id: 'pierogi', name: 'Pierogi z kapustą', parts: ['pierogi'], points: 35, target: 3, hot: true, store: 'półmisek' },
  { id: 'karp', name: 'Karp smażony', parts: ['carp_fried'], points: 25, target: 2, hot: true, store: 'tacka' },
];

/** Seconds for a hot dish to go cold, and what part of its points a cold one keeps. */
export const WARM_TIME = 110;
export const COLD_WORTH = 0.4;
/** For everything on the list. */
export const FULL_TABLE_BONUS = 50;

export const dishById = (id: DishId): Dish => {
  const dish = DISHES.find((d) => d.id === id);
  if (dish === undefined) throw new Error(`Unknown dish ${id}`);
  return dish;
};

export const PLATEABLE: ReadonlySet<ItemId> = new Set(DISHES.flatMap((d) => d.parts));

/** Can `add` go on a plate that already holds `parts`, on the way to some dish? */
export const canPlate = (parts: readonly ItemId[], add: ItemId): boolean =>
  !parts.includes(add) && DISHES.some((d) => [...parts, add].every((p) => d.parts.includes(p)));

export const dishOnPlate = (parts: readonly ItemId[]): Dish | null =>
  DISHES.find((d) => d.parts.length === parts.length && d.parts.every((p) => parts.includes(p))) ?? null;

// The recipe of a dish as lines of small pictures, worked out from the rules above.

export type Token =
  | { k: 'item'; id: ItemId }
  | { k: 'via'; station: StationId }
  | { k: 'plus' }
  | { k: 'to' }
  | { k: 'dish'; id: DishId };

const worked = (id: ItemId): { station: StationId; input: ItemId } | null => {
  for (const [station, table] of Object.entries(WORK) as [StationId, Partial<Record<ItemId, ItemId>>][]) {
    for (const [input, output] of Object.entries(table) as [ItemId, ItemId][]) {
      if (output === id) return { station, input };
    }
  }
  return null;
};

/** The line that ends with `id`. Lines that have to be done before it are pushed to `lines`. */
const chain = (id: ItemId, lines: Token[][]): Token[] => {
  const made = worked(id);
  if (made !== null) return [...chain(made.input, lines), { k: 'via', station: made.station }, { k: 'item', id }];
  const together = (parts: readonly ItemId[]): Token[] => {
    const tokens: Token[] = [];
    for (const part of parts) {
      const line = chain(part, lines);
      if (line.length > 1) lines.push(line);
      if (tokens.length > 0) tokens.push({ k: 'plus' });
      tokens.push({ k: 'item', id: part });
    }
    return tokens;
  };
  const cooked = COOK.find((r) => r.output === id);
  if (cooked !== undefined) {
    const [only] = cooked.inputs;
    const before = cooked.inputs.length === 1 && only !== undefined ? chain(only, lines) : together(cooked.inputs);
    return [...before, { k: 'via', station: cooked.station }, { k: 'item', id }];
  }
  const combo = COMBOS.find(([, , out]) => out === id);
  if (combo !== undefined) return [...together([combo[0], combo[1]]), { k: 'to' }, { k: 'item', id }];
  return [{ k: 'item', id }];
};

export const recipeLines = (dish: Dish): Token[][] => {
  const lines: Token[][] = [];
  const [first] = dish.parts;
  if (dish.parts.length === 1 && first !== undefined) {
    lines.push([...chain(first, lines), { k: 'to' }, { k: 'dish', id: dish.id }]);
    return lines;
  }
  const last: Token[] = [];
  for (const part of dish.parts) {
    const line = chain(part, lines);
    if (line.length > 1) lines.push(line);
    if (last.length > 0) last.push({ k: 'plus' });
    last.push({ k: 'item', id: part });
  }
  lines.push([...last, { k: 'to' }, { k: 'dish', id: dish.id }]);
  return lines;
};
