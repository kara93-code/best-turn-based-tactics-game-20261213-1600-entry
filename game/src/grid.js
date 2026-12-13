// grid.js — terrain rules, movement reach, range bands and sight lines.
// The overlay the player sees is exactly what these functions compute:
// wire really costs raiders 3, the river really only opens at the ford,
// and a cliff really does cut a shot.

import { unitAt } from './units.js';

export const COLS = 12;
export const ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Open ground', cost: 1 },
  '^': { name: 'Ridge — high ground', cost: 1, high: true },
  'T': { name: 'Forest — cover', cost: 2, cover: true },
  '~': { name: 'River', cost: Infinity },
  '=': { name: 'Ford', cost: 1 },
  '#': { name: 'Cliff', cost: Infinity, blocksSight: true },
};

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
  return state.rows[y][x];
}

export function terrainAt(state, x, y) {
  return TERRAIN[tileAt(state, x, y)] || TERRAIN['.'];
}

export function isWire(state, x, y) {
  return state.wire.has(x + ',' + y);
}

export function stepCost(state, unit, x, y) {
  const base = terrainAt(state, x, y).cost;
  if (!isFinite(base)) return Infinity;
  if (unit.side === 'enemy' && isWire(state, x, y)) return base + 2;
  return base;
}

// Dijkstra over the board: every tile the unit can end on, with its cost.
export function reachableTiles(state, unit) {
  const best = new Map();
  const startKey = unit.x + ',' + unit.y;
  best.set(startKey, 0);
  const frontier = [[unit.x, unit.y, 0]];
  while (frontier.length) {
    frontier.sort((a, b) => a[2] - b[2]);
    const [x, y, cost] = frontier.shift();
    if (cost > best.get(x + ',' + y)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const step = stepCost(state, unit, nx, ny);
      if (!isFinite(step)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const total = cost + step;
      if (total > unit.moveLeft) continue;
      const key = nx + ',' + ny;
      if (best.has(key) && best.get(key) <= total) continue;
      best.set(key, total);
      frontier.push([nx, ny, total]);
    }
  }
  best.delete(startKey);
  for (const key of [...best.keys()]) {
    const [x, y] = key.split(',').map(Number);
    if (unitAt(state, x, y)) best.delete(key);
  }
  return best;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Bresenham sight line; cliffs and only cliffs cut it.
export function sightBlocked(state, from, to) {
  let x = from.x, y = from.y;
  const dx = Math.abs(to.x - x), dy = Math.abs(to.y - y);
  const sx = x < to.x ? 1 : -1, sy = y < to.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 40; guard++) {
    if (x === to.x && y === to.y) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === to.x && y === to.y) return false;
    if (terrainAt(state, x, y).blocksSight) return true;
  }
  return false;
}

export function rangeBandTiles(state, unit, rangeMin, rangeMax) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= rangeMin && d <= rangeMax) tiles.push([x, y]);
    }
  }
  return tiles;
}
