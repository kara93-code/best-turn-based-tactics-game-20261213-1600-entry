// combat.js — the damage preview and the shot itself.
// The preview lists every reason as a named percentage, and a miss reports
// the biggest reason back, so the player always knows why a shot failed.

import { classOf } from './units.js';
import { manhattan, sightBlocked, terrainAt } from './grid.js';

export function previewShot(state, attacker, target, options) {
  const opts = options || {};
  const def = classOf(attacker);
  const distance = manhattan(attacker, target);
  const reasons = [];
  let hit = 75;
  reasons.push({ label: 'Base shot', delta: 75 });

  if (terrainAt(state, attacker.x, attacker.y).high && !terrainAt(state, target.x, target.y).high) {
    hit += 15; reasons.push({ label: 'High ground', delta: 15 });
  }
  if (terrainAt(state, target.x, target.y).cover) {
    hit -= 30; reasons.push({ label: 'Forest cover', delta: -30 });
  }
  if (target.marked > 0) {
    hit += 25; reasons.push({ label: 'Target MARKED', delta: 25 });
  }
  if (target.guarding) {
    hit -= 20; reasons.push({ label: 'Guarding (waited)', delta: -20 });
  }
  if (attacker.cls === 'mortar' && target.marked === 0) {
    hit -= 25; reasons.push({ label: 'Mortar, no mark', delta: -25 });
  }
  if (distance >= def.rangeMax) {
    hit -= 10; reasons.push({ label: 'Edge of range', delta: -10 });
  }
  if (opts.aimed) {
    hit += 20; reasons.push({ label: 'Aimed shot', delta: 20 });
  }
  hit = Math.max(15, Math.min(95, hit));

  let damage = def.damage + (attacker.side === 'player' ? state.upgrades.dmg : 0);
  if (target.marked > 0) damage += 2;

  const blocked = sightBlocked(state, attacker, target);
  const inBand = distance >= def.rangeMin && distance <= def.rangeMax;
  return { hit, damage, distance, reasons, blocked, inBand, lethal: damage >= target.hp };
}

export function biggestMissReason(preview) {
  let worst = null;
  for (const reason of preview.reasons) {
    if (reason.delta < 0 && (!worst || reason.delta < worst.delta)) worst = reason;
  }
  return worst ? worst.label.toLowerCase() : 'a clean dodge';
}

export function resolveShot(state, attacker, target, options) {
  const preview = previewShot(state, attacker, target, options);
  const roll = Math.random() * 100;
  const hit = roll < preview.hit;
  const events = [];
  if (hit) {
    target.hp -= preview.damage;
    events.push({ kind: 'hit', unit: target, amount: preview.damage });
    if (attacker.cls === 'mortar') {
      for (const other of state.units) {
        if (other === target || other.down || other.side !== target.side) continue;
        if (Math.abs(other.x - target.x) + Math.abs(other.y - target.y) === 1) {
          other.hp -= 3;
          events.push({ kind: 'splash', unit: other, amount: 3 });
        }
      }
    }
  }
  for (const event of events) {
    if (event.unit.hp <= 0 && !event.unit.down) {
      event.unit.hp = 0;
      event.unit.down = true;
      event.kind = 'down';
    }
  }
  return { preview, hit, events, missReason: hit ? null : biggestMissReason(preview) };
}
