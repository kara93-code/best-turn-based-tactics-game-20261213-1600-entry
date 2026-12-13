// enemy-ai.js — how a raider spends its turn.
// Raiders push for the ridge, prefer a wounded or healing target they can
// reach, and stop to shoot when a shot is already in band. Wire and the
// river shape their path because movement uses the same grid rules.

import { classOf, livingUnits } from './units.js';
import { manhattan, reachableTiles, sightBlocked } from './grid.js';
import { previewShot } from './combat.js';

function bestTargetFrom(state, raider, x, y) {
  const def = classOf(raider);
  const ghost = { ...raider, x, y };
  let best = null;
  for (const target of livingUnits(state, 'player')) {
    const d = manhattan(ghost, target);
    if (d < def.rangeMin || d > def.rangeMax) continue;
    if (sightBlocked(state, ghost, target)) continue;
    const preview = previewShot(state, ghost, target);
    let score = preview.hit + (preview.lethal ? 60 : 0) - target.hp;
    if (target.cls === 'medic') score += 18;
    if (target.cls === 'mortar') score += 10;
    if (!best || score > best.score) best = { target, score };
  }
  return best;
}

export function planRaiderTurn(state, raider) {
  const here = bestTargetFrom(state, raider, raider.x, raider.y);
  if (here) return { moveTo: null, target: here.target };

  const reach = reachableTiles(state, raider);
  let bestTile = null;
  for (const key of reach.keys()) {
    const [x, y] = key.split(',').map(Number);
    const shot = bestTargetFrom(state, raider, x, y);
    const nearest = Math.min(...livingUnits(state, 'player').map((p) => Math.abs(p.x - x) + Math.abs(p.y - y)));
    const score = (shot ? 1000 + shot.score : 0) - nearest * 12 - x;
    if (!bestTile || score > bestTile.score) bestTile = { x, y, score, target: shot ? shot.target : null };
  }
  if (!bestTile) return { moveTo: null, target: null };
  return { moveTo: [bestTile.x, bestTile.y], target: bestTile.target };
}
