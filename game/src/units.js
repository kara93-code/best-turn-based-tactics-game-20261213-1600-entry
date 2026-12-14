// units.js — the six ridge-keeper classes and the four valley raider kinds.
// Every class has its own silhouette, move, range band and one combining job:
// the Spotter marks, the Mortar cashes marks in, the Engineer groups enemies
// with wire, the Medic keeps the line standing.

export const PLAYER_CLASSES = {
  spotter:  { label: 'Spotter',  glyph: 'S', hp: 10, move: 4, rangeMin: 1, rangeMax: 5, damage: 4, speed: 11,
              ability: 'Mark', abilityText: 'MARK an enemy: +25% hit, +2 damage for every shot at it',
              color: '#f2c14e', dark: '#8a6414' },
  rifleman: { label: 'Rifleman', glyph: 'R', hp: 12, move: 3, rangeMin: 1, rangeMax: 5, damage: 5, speed: 7,
              ability: 'Aimed Shot', abilityText: 'AIMED SHOT: +20% hit, uses the whole action',
              color: '#7fc8a9', dark: '#2f6b4f' },
  mortar:   { label: 'Mortar',   glyph: 'M', hp: 9,  move: 2, rangeMin: 2, rangeMax: 6, damage: 6, speed: 4,
              ability: 'Barrage', abilityText: 'BARRAGE: splash 3 to neighbours; full accuracy only on a MARK',
              color: '#e07a5f', dark: '#8c3b26' },
  engineer: { label: 'Engineer', glyph: 'E', hp: 11, move: 3, rangeMin: 1, rangeMax: 3, damage: 4, speed: 6,
              ability: 'Lay Wire', abilityText: 'LAY WIRE on a tile: raiders pay 3 move to cross, and bunch up',
              color: '#81b0d8', dark: '#33597d' },
  medic:    { label: 'Medic',    glyph: '+', hp: 10, move: 4, rangeMin: 1, rangeMax: 3, damage: 3, speed: 8,
              ability: 'Heal', abilityText: 'HEAL an ally for 7, or REVIVE a downed ally beside you',
              color: '#f4f1de', dark: '#9b8f6a' },
  runner:   { label: 'Runner',   glyph: '>', hp: 10, move: 6, rangeMin: 1, rangeMax: 3, damage: 5, speed: 10,
              ability: 'Dash', abilityText: 'DASH: +3 move this turn, reach the ford first',
              color: '#c39bd3', dark: '#6d4580' },
};

export const ENEMY_CLASSES = {
  raider:  { label: 'Raider',  glyph: 'r', hp: 8,  move: 4, rangeMin: 1, rangeMax: 1, damage: 3, speed: 6,
             color: '#d64541', dark: '#7c1f1c' },
  lancer:  { label: 'Lancer',  glyph: 'l', hp: 7,  move: 5, rangeMin: 1, rangeMax: 2, damage: 3, speed: 8,
             color: '#e67e22', dark: '#8a4a12' },
  slinger: { label: 'Slinger', glyph: 's', hp: 6,  move: 3, rangeMin: 2, rangeMax: 4, damage: 2, speed: 5,
             color: '#c0392b', dark: '#6e1a12' },
  brute:   { label: 'Brute',   glyph: 'B', hp: 14, move: 3, rangeMin: 1, rangeMax: 1, damage: 5, speed: 3,
             color: '#922b21', dark: '#541510' },
};

export const SQUAD_ROSTER = [
  { cls: 'spotter',  name: 'Wren' },
  { cls: 'rifleman', name: 'Odo' },
  { cls: 'mortar',   name: 'Pell' },
  { cls: 'engineer', name: 'Sable' },
  { cls: 'medic',    name: 'Ilsa' },
  { cls: 'runner',   name: 'Fenn' },
];

export function classOf(unit) {
  return PLAYER_CLASSES[unit.cls] || ENEMY_CLASSES[unit.cls];
}

export function makeUnit(id, side, cls, name, x, y, bonuses) {
  const def = PLAYER_CLASSES[cls] || ENEMY_CLASSES[cls];
  const extraHp = side === 'player' && bonuses ? bonuses.hp : 0;
  return {
    id, side, cls, name, x, y, dx: x, dy: y, flash: 0,
    hp: def.hp + extraHp, maxHp: def.hp + extraHp,
    moveLeft: def.move, acted: false, down: false,
    marked: 0, veteran: 0, guarding: false,
  };
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.side === side && !u.down);
}

export function unitAt(state, x, y) {
  return state.units.find((u) => !u.down && u.x === x && u.y === y) || null;
}

export function initiativeOrder(state) {
  return state.units
    .filter((u) => !u.down)
    .slice()
    .sort((a, b) => classOf(b).speed - classOf(a).speed || a.id.localeCompare(b.id))
    .map((u) => u.id);
}
