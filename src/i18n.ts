// Polish is the language the game was written in. English is looked up by the Polish text, where it is shown.

export type Lang = 'pl' | 'en';

const EN: Record<string, string> = {
  // Ingredients and what becomes of them.
  mąka: 'flour',
  kapusta: 'cabbage',
  buraki: 'beets',
  grzyby: 'mushrooms',
  mak: 'poppy',
  pszenica: 'wheat',
  miód: 'honey',
  karp: 'carp',
  ciasto: 'dough',
  farsz: 'filling',
  'pokrojone buraki': 'cut beets',
  'dzwonka karpia': 'carp steaks',
  'karp w mące': 'floured carp',
  'surowe pierogi': 'raw pierogi',
  pierogi: 'pierogi',
  barszcz: 'borscht',
  'zmielony mak': 'ground poppy',
  'surowy makowiec': 'raw poppy roll',
  makowiec: 'poppy roll',
  'ugotowana pszenica': 'cooked wheat',
  'smażony karp': 'fried carp',
  spalenizna: 'cinders',
  talerz: 'bowl',
  garnek: 'pot',
  patelnia: 'pan',
  // The kitchen.
  deska: 'board',
  stolnica: 'dough mat',
  maszynka: 'grinder',
  piekarnik: 'oven',
  palnik: 'burner',
  miski: 'bowls',
  kosz: 'bin',
  balkon: 'balcony',
  patera: 'stand',
  kredens: 'cupboard',
  półmisek: 'platter',
  tacka: 'tray',
  // The dishes.
  'Barszcz czerwony': 'Red borscht',
  Makowiec: 'Poppy seed roll',
  Kutia: 'Kutia',
  'Pierogi z kapustą': 'Cabbage pierogi',
  'Karp smażony': 'Fried carp',
  // What the cook says.
  'Podejdź do deski, stolnicy albo maszynki': 'Go to a board, a dough mat or a grinder',
  'Z tym nic się tu nie zrobi': 'Nothing to be done with this here',
  'Najpierw coś tu połóż': 'Put something here first',
  'To już gotowe': 'This is done already',
  'Tym się nie rzuca!': 'This is not for throwing!',
  'Ręce zajęte': 'Hands full',
  'Najpierw weź talerz': 'Take a bowl first',
  'Tego nie podajemy': 'We do not serve this',
  'Do kosza': 'Binned',
  'Jeszcze surowe!': 'Still raw!',
  'Jeszcze surowe': 'Still raw',
  'Spalonego nie podam!': 'I will not serve it burnt!',
  'To jeszcze nie danie!': 'Not a dish yet!',
  'To nie do pieca': 'Not for the oven',
  'Jeszcze chwila': 'One more moment',
  'To nie pasuje': 'That does not go together',
  // Sound words.
  'CIACH!': 'CHOP!',
  'PAC!': 'SLAP!',
  'TRRR!': 'GRRR!',
  'BUM!': 'BOOM!',
  'GOTOWE!': 'READY!',
  'SPALONE!': 'BURNT!',
  'BULG!': 'GLUG!',
  'SYYK!': 'SIZZLE!',
  'LEP LEP!': 'PINCH PINCH!',
  'SIEKU!': 'CHOP CHOP!',
  'MIESZU!': 'STIR!',
  'PUF!': 'POOF!',
  'POMOC NADCHODZI!': 'HELP IS COMING!',
  'KOMPLET NA STOLE!': 'EVERYTHING IS READY!',
  'SZUR!': 'SCRAPE!',
  'WESOŁYCH ŚWIĄT!': 'MERRY CHRISTMAS!',
  'PUSTO...': 'EMPTY...',
  // The argument at the table.
  'Paliwo znowu po osiem złotych!': 'Petrol at eight zloty again!',
  'A za moich czasów było po trzy!': 'In my day it was three!',
  'To wszystko przez Trybunał!': 'It is all because of the Tribunal!',
  'Jaki Trybunał?! Przez akcyzę!': 'What Tribunal?! It is the excise duty!',
  'Trybunał to nie jest żaden Trybunał!': 'That Tribunal is no Tribunal at all!',
  'Jest! Czytałem wyrok!': 'It is! I have read the ruling!',
  'Którego nie opublikowali!': 'Which they never published!',
  'Diesel droższy od benzyny, skandal!': 'Diesel dearer than petrol, a scandal!',
  'To kup sobie elektryka!': 'Then buy an electric car!',
  'A prąd to niby za darmo?!': 'And electricity is free, is it?!',
  'Ty się na konstytucji nie znasz!': 'You know nothing about the constitution!',
  'A ty na cenach ropy!': 'And you nothing about oil prices!',
  'Mamo, on znowu zaczyna!': 'Mum, he is starting again!',
  'Podaj barszcz i nie zmieniaj tematu!': 'Pass the borscht and do not change the subject!',
  'Przy stole nie ma polityki!': 'No politics at the table!',
  'Kto chce jeszcze pierogów?': 'Who wants more pierogi?',
  'Karp stygnie!': 'The carp is getting cold!',
  'Zaśpiewajmy lepiej kolędę!': 'Let us sing a carol instead!',
  'Lubię święta!': 'I like Christmas!',
  'I misie lubię!': 'And I like teddy bears!',
  'I wszystko lubię!': 'And I like everything!',
  'Hau! To znaczy: wesołych świąt!': 'Woof! That means: Merry Christmas!',
  // The page.
  Punkty: 'Points',
  'Do pierwszej gwiazdki': 'Until the first star',
  'Nie wyrobię się, potrzebna pomoc!': 'I will not make it, I need help!',
  'Pauza (P)': 'Pause (P)',
  'Dźwięk: wł.': 'Sound: on',
  'Dźwięk: wył.': 'Sound: off',
  'Kolędy: wł.': 'Carols: on',
  'Kolędy: wył.': 'Carols: off',
  'Dania na wigilijny stół': 'Dishes for the Christmas Eve table',
  'Weź / odłóż': 'Take / put',
  Pracuj: 'Work',
  Zryw: 'Dash',
  Rzuć: 'Throw',
  'Niebieskie mogą stygnąć: rób najpierw.': 'Blue may go cold: make them first.',
  'Czerwone na ciepło: rób na końcu.': 'Red are served hot: make them last.',
  'Na ciepło: stygnie, rób na końcu': 'Served hot: it cools, make it last',
  'Może stygnąć: rób najpierw': 'May go cold: make it first',
  'do zrobienia': 'to do',
  ciepłe: 'warm',
  wystygło: 'gone cold',
  zimne: 'cold',
  gotowe: 'ready',
  'Zaczynamy!': 'Let us cook!',
  'Goście zaraz siadają do stołu, a babcia jest w kuchni sama. Przygotuj Wigilię, zanim na niebie pojawi się pierwsza gwiazdka!':
    'The guests are about to sit down, and grandma is alone in the kitchen. Get Christmas Eve supper ready before the first star appears in the sky!',
  'Obok kuchni jest lista wszystkiego, co ma trafić na wigilijny stół. Kolejność wybierasz sam.':
    'Beside the kitchen is the list of everything the Christmas Eve table needs. The order is yours to choose.',
  'Gotowe dania odkładaj na miejsce: barszcz razem z garnkiem na balkon, makowiec na paterę, kutię do kredensu, pierogi na półmisek, karpia na tackę.':
    'Put finished dishes away: borscht in its pot on the balcony, the poppy seed roll on the cake stand, kutia in the cupboard, pierogi on the platter, carp on the tray.',
  'Pierogi i karp stygną i tracą punkty, więc rób je na końcu. Barszcz, makowiec i kutia mogą czekać.':
    'Pierogi and carp cool down and lose points, so make them last. Borscht, the poppy seed roll and kutia can wait.',
  'Krój, zagniataj i miel klawiszem E. Składniki łącz na blacie albo wrzucaj po kolei do garnka.':
    'Chop, knead and grind with E. Combine ingredients on a counter, or drop them into a pot one by one.',
  'Garnki i patelnię można nosić. Na palniku gotują, ale też się przypalają. Zapasowe garnki stoją po lewej.':
    'Pots and the pan can be carried. On a burner they cook, and also burn. Spare pots stand on the left.',
  'Shift to zryw, a F rzuca składnikiem: na blat, do garnka albo prosto na półmisek.':
    'Shift is a dash, and F throws an ingredient: onto a counter, into a pot or straight onto the platter.',
  Pauza: 'Paused',
  'Wracam do garów': 'Back to the pots',
  'Pomiń ▸': 'Skip ▸',
  'Jeszcze raz': 'Once more',
  'Pierwsza gwiazdka!': 'The first star!',
  'Kucharki uratowały Wigilię. Babcia udaje, że tak miało być.': 'The cooks saved Christmas Eve. Grandma pretends it was the plan.',
  'Goście podzielili się opłatkiem i poszli spać głodni.': 'The guests shared the wafer and went to bed hungry.',
  'Skromna Wigilia, ale nikt nie narzekał.': 'A modest Christmas Eve, but nobody complained.',
  'Stół się uginał. Babcia jest dumna!': 'The table was groaning. Grandma is proud!',
  'Dwanaście dań i dokładki. Wigilia jak z bajki!': 'Twelve dishes and seconds. A fairy-tale Christmas Eve!',
  'Z pomocą kucharek: ich dania są bez punktów.': 'With the cooks helping: their dishes earn no points.',
  'Nowy rekord!': 'New record!',
  Rekord: 'Record',
  komplet: 'full table',
  czas: 'time',
  'Overpieroged: wigilijna gorączka w kuchni': 'Overpieroged: Christmas Eve rush in the kitchen',
  '<kbd>WASD</kbd> / <kbd>strzałki</kbd> ruch · <kbd>Spacja</kbd> weź, odłóż, połącz · <kbd>E</kbd> krój, zagniataj, miel · <kbd>Shift</kbd> zryw · <kbd>F</kbd> rzut · <kbd>P</kbd> pauza':
    '<kbd>WASD</kbd> / <kbd>arrows</kbd> move · <kbd>Space</kbd> take, put, combine · <kbd>E</kbd> chop, knead, grind · <kbd>Shift</kbd> dash · <kbd>F</kbd> throw · <kbd>P</kbd> pause',
};

let lang: Lang = 'pl';
export const getLang = (): Lang => lang;
export const setLang = (next: Lang): void => {
  lang = next;
};

/** The text in the language chosen. Texts put together in the game ("flour: board", "... +62") go part by part. */
export const tr = (pl: string): string => {
  if (lang === 'pl') return pl;
  const exact = EN[pl];
  if (exact !== undefined) return exact;
  const bonus = /^(.+!) (\+\d+)$/.exec(pl);
  if (bonus !== null && bonus[1] !== undefined && EN[bonus[1]] !== undefined) return `${EN[bonus[1]]} ${bonus[2]}`;
  const pair = /^([^:]+): ([^:!]+)(!?)$/.exec(pl);
  if (pair !== null && pair[1] !== undefined && pair[2] !== undefined) {
    const a = EN[pair[1]];
    const b = EN[pair[2]];
    if (a !== undefined && b !== undefined) return `${a}: ${b}${pair[3] ?? ''}`;
  }
  return pl;
};
