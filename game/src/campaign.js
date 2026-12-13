// campaign.js — five ridge maps, each with its own terrain problem and waves.
// Terrain letters: ^ ridge (high ground)  T forest (cover)  ~ river (blocked)
// = ford/bridge (the only crossing)  # cliff (blocks sight)  . open ground

export const MAPS = [
  {
    name: 'First Ridge',
    objective: 'Hold the ridge — defeat every wave',
    rows: [
      '^^^...T.~...',
      '^^....TT~.#.',
      '^...T...~...',
      '....TT..=..#',
      '^^...T..~.T.',
      '^^^..TT.~...',
      '^....T..~.#.',
      '^^...TT.~...',
    ],
    spawns: [[1, 1], [2, 3], [0, 4], [2, 5], [1, 6], [3, 2]],
    waves: [
      [['raider', 10, 2], ['raider', 11, 4], ['lancer', 10, 5], ['slinger', 11, 1], ['raider', 9, 6], ['brute', 10, 3]],
      [['lancer', 11, 2], ['raider', 9, 6], ['slinger', 11, 5], ['brute', 10, 3]],
      [['raider', 11, 1], ['lancer', 11, 6], ['brute', 11, 4], ['slinger', 10, 2], ['raider', 10, 5]],
    ],
  },
  {
    name: 'The Ford',
    objective: 'Wire the ford, then break the crossing',
    rows: [
      '..TT..~.TT..',
      '.^^...~....#',
      '^^^^..~.T...',
      '^^....=..TT.',
      '^..T..=.....',
      '^^....~..#..',
      '.^^.T.~.TT..',
      '..TT..~.....',
    ],
    spawns: [[1, 2], [2, 3], [0, 3], [3, 4], [1, 5], [4, 2]],
    waves: [
      [['raider', 9, 3], ['lancer', 10, 4], ['raider', 11, 3], ['slinger', 10, 1], ['brute', 11, 5], ['raider', 8, 5]],
      [['lancer', 11, 3], ['lancer', 11, 4], ['brute', 10, 3], ['slinger', 11, 6], ['raider', 10, 5]],
      [['brute', 11, 3], ['raider', 11, 2], ['raider', 11, 5], ['slinger', 10, 0], ['lancer', 10, 6]],
    ],
  },
  {
    name: 'Pine Hollow',
    objective: 'Forest cover cuts both ways — mark through it',
    rows: [
      'TTT..^^..TT.',
      'T..T.^^...T.',
      '..TT....TT..',
      '^^..TT....#.',
      '^^^...TT....',
      '.TT...T..TT.',
      'T..^^....T..',
      '.TT.^^..TT..',
    ],
    spawns: [[4, 1], [5, 3], [4, 4], [3, 5], [5, 6], [2, 3]],
    waves: [
      [['slinger', 10, 2], ['raider', 9, 4], ['lancer', 11, 5], ['raider', 10, 6], ['brute', 11, 3], ['slinger', 9, 0]],
      [['lancer', 11, 1], ['brute', 10, 4], ['raider', 11, 6], ['slinger', 11, 2], ['raider', 9, 3]],
      [['brute', 11, 4], ['brute', 10, 6], ['lancer', 11, 0], ['slinger', 9, 3], ['raider', 11, 5]],
    ],
  },
  {
    name: 'Twin Bridges',
    objective: 'Two crossings, one line — split and hold both',
    rows: [
      '^^...~...TT.',
      '^^.T.~.#....',
      '^....=...T..',
      '...T.~......',
      '^^...~..TT..',
      '^^^..=......',
      '^..T.~.#.T..',
      '^^...~......',
    ],
    spawns: [[1, 1], [2, 2], [0, 4], [3, 5], [1, 6], [4, 3]],
    waves: [
      [['raider', 8, 2], ['lancer', 9, 5], ['brute', 10, 2], ['slinger', 11, 4], ['raider', 9, 6], ['lancer', 11, 1]],
      [['brute', 11, 5], ['raider', 10, 1], ['slinger', 10, 6], ['lancer', 11, 3], ['raider', 9, 2], ['brute', 11, 6]],
      [['lancer', 11, 2], ['lancer', 11, 5], ['brute', 10, 4], ['slinger', 11, 0], ['raider', 10, 3]],
    ],
  },
  {
    name: 'Ember Summit',
    objective: 'The last ridge — every raider left comes up',
    rows: [
      '^^^..TT..#..',
      '^^^^..T.....',
      '^^^...TT.T..',
      '^^..#....T..',
      '^^^....TT...',
      '^^^^..T...#.',
      '^^^...TT....',
      '^^..T....TT.',
    ],
    spawns: [[2, 1], [3, 3], [1, 4], [3, 5], [2, 6], [4, 2]],
    waves: [
      [['brute', 10, 3], ['raider', 9, 1], ['lancer', 11, 5], ['slinger', 10, 6], ['raider', 9, 5], ['lancer', 10, 2]],
      [['brute', 11, 4], ['brute', 10, 1], ['slinger', 11, 2], ['raider', 9, 5], ['lancer', 11, 6], ['raider', 9, 3]],
      [['brute', 11, 3], ['lancer', 10, 0], ['lancer', 10, 7], ['slinger', 11, 5], ['raider', 10, 4], ['brute', 11, 6]],
    ],
  },
];

export const UPGRADE_CHOICES = [
  { key: 'dmg', title: 'Sharpen', text: '+1 damage for the whole squad, every map after this' },
  { key: 'hp', title: 'Plating', text: '+2 max HP for the whole squad, and heal 4 now' },
  { key: 'move', title: 'Trail Boots', text: '+1 move for Spotter, Medic and Runner' },
];
