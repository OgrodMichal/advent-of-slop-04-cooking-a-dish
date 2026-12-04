# Overpieroged

A one-player comic-book 2.5D kitchen game for day 4 of [Advent of AI Slop](https://advent-of-slop.quesma.com),
"Cooking a dish". Grandma is alone in the kitchen on Christmas Eve: cook pierogi, barszcz, makowiec, kutia and fried
carp, step by step, and have them all put away before the first star appears. The page is in Polish, with a switch to English.

Play: https://ogrodmichal.github.io/advent-of-slop-04-cooking-a-dish/

- The list beside the kitchen shows everything the table needs, each dish with its recipe as a row of small
  pictures. The order is yours to choose.
- Finished dishes are put away: barszcz in its pot on the balcony, makowiec on the cake stand, kutia in the sideboard, pierogi
  in a mound on the platter, carp on the tray.
- Pierogi and carp cool down and lose points while they wait, so what may go cold is best made first.
- Move with WASD or the arrow keys. Space takes, puts down and combines. E chops, kneads and grinds.
- Shift dashes, F throws an ingredient: onto a counter, into a pot, or onto the floor, where it bounces and can be
  kicked around.
- Pots and pans can be carried. They cook, and burn, only on a burner; ingredients go into a pot one by one.
- When the time is up, or everything is put away, the family of ten arrives: they push the counters out and the
  tables together, carry in the tree, lay the presents, serve what was cooked on the good china, sit down on their
  chairs (one place stays empty) and start arguing about fuel prices and the Constitutional Tribunal. Lola the
  dachshund plays with her teddy bear in the corner and likes everything.
- "Nie wyrobię się, potrzebna pomoc!" calls four more cooks, who finish everything in ten seconds (for no points)
  and let the family in.
- P pauses. On a phone there is a stick and four buttons.

The recipes on the cards are worked out from the same rules the game runs on (`src/data.ts`).

## Sources

- The lettering is [Bangers](https://fonts.google.com/specimen/Bangers) by Vernon Adams, from Google Fonts (SIL Open
  Font License).
- The carols are two old tunes played by oscillators (`src/music.ts`): "Cicha noc" (Stille Nacht, Franz Xaver
  Gruber, 1818) and "O choinko" (O Tannenbaum, traditional). Both are in the public domain.
- Everything else is made in code: the pictures are drawn on a canvas (`src/draw.ts`) and the sound effects come from
  the Web Audio API. No images, recordings or libraries.

## How it was made

- Model: Claude Fable 5.2.
- Agent: Claude Code, in one conversation: a first prompt asking for a single-player kitchen-rush game about Polish
  Christmas dishes, then rounds of changes (dash and throwing, pots that can be carried, physics, the comic look,
  putting dishes away instead of serving orders, carols, the 2.5D view, the family finale).
- Tokens: not measured.

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```
