// render.js — every pixel of EMBERLINE, drawn in plain canvas 2D.
// Layout is full from the first frame: turn order on top, the readable grid
// in the middle, unit + damage preview on the right, actions and the turn
// log along the bottom. Overlays use borders and dots, never a wash that
// hides the board underneath.

import { COLS, ROWS, isWire, rangeBandTiles, terrainAt, tileAt } from './grid.js';
import { classOf, livingUnits } from './units.js';
import { previewShot } from './combat.js';
import { MAPS, UPGRADE_CHOICES } from './campaign.js';

export const BOARD = { x: 16, y: 92, tile: 62 };
export const ACTION_BUTTONS = [
  { mode: 'move', label: '1 MOVE', x: 16, y: 606, w: 138, h: 46 },
  { mode: 'fire', label: '2 FIRE', x: 162, y: 606, w: 138, h: 46 },
  { mode: 'ability', label: '3 ABILITY', x: 308, y: 606, w: 150, h: 46 },
  { mode: 'wait', label: '4 WAIT', x: 466, y: 606, w: 138, h: 46 },
];
export const UPGRADE_RECTS = UPGRADE_CHOICES.map((choice, i) => ({
  key: choice.key, x: 250 + i * 272, y: 392, w: 252, h: 118,
}));

const INK = '#f4ead8';
const DIM = '#c9b896';
const PANEL = '#241a12';
const PANEL_EDGE = '#5a4630';
const GOLD = '#f2c14e';
const RED = '#e4572e';
const BLUE = '#5db9e8';

function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967295;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, value, x, y, size, color, align, weight) {
  ctx.fillStyle = color || INK;
  ctx.font = (weight || '600') + ' ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function tileCenter(x, y) {
  return [BOARD.x + x * BOARD.tile + BOARD.tile / 2, BOARD.y + y * BOARD.tile + BOARD.tile / 2];
}

function drawTerrainTile(ctx, state, x, y) {
  const px = BOARD.x + x * BOARD.tile;
  const py = BOARD.y + y * BOARD.tile;
  const t = BOARD.tile;
  const kind = tileAt(state, x, y);
  const shade = tileHash(x, y, state.mapIndex + 1) * 0.09;
  const base = { '.': '#8a7a52', '^': '#b08d57', 'T': '#4a6741', '~': '#2e6f8e', '=': '#7d6a45', '#': '#6b6259' }[kind];
  ctx.fillStyle = base;
  ctx.fillRect(px, py, t, t);
  ctx.fillStyle = 'rgba(255,240,200,' + shade + ')';
  ctx.fillRect(px, py, t, t);
  ctx.strokeStyle = 'rgba(30,20,10,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);

  if (kind === '^') {
    ctx.strokeStyle = 'rgba(90,60,25,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.arc(px + t / 2, py + t + 6, t * (0.42 + i * 0.24), Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8d5a8';
    ctx.beginPath();
    ctx.moveTo(px + t / 2, py + 8);
    ctx.lineTo(px + t / 2 + 7, py + 20);
    ctx.lineTo(px + t / 2 - 7, py + 20);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'T') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 14 + tileHash(x, y, i + 3) * 34;
      const ty = py + 16 + tileHash(x, y, i + 7) * 30;
      ctx.fillStyle = '#2d4a2a';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 15);
      ctx.lineTo(tx + 11, ty + 8);
      ctx.lineTo(tx - 11, ty + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3f6b3a';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 15);
      ctx.lineTo(tx + 6, ty + 2);
      ctx.lineTo(tx - 6, ty + 2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === '~') {
    ctx.strokeStyle = 'rgba(200,235,255,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = py + 20 + i * 22 + tileHash(x, y, i) * 6;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + t / 2, wy - 7, px + t - 8, wy);
      ctx.stroke();
    }
  } else if (kind === '=') {
    ctx.fillStyle = '#9a7b4f';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 6 + i * 14, t - 8, 9);
    ctx.strokeStyle = '#5d4726';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 4, py + 4, t - 8, t - 8);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 16, py + 14); ctx.lineTo(px + t / 2, py + 24); ctx.lineTo(px + t - 16, py + 14);
    ctx.stroke();
    text(ctx, 'FORD', px + t / 2, py + t - 8, 11, '#ffe9b8', 'center', '700');
  } else if (kind === '#') {
    ctx.fillStyle = '#574e45';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + t - 8);
    ctx.lineTo(px + 22, py + 12);
    ctx.lineTo(px + 40, py + 22);
    ctx.lineTo(px + t - 8, py + t - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8b8074';
    ctx.beginPath();
    ctx.moveTo(px + 22, py + 12);
    ctx.lineTo(px + 40, py + 22);
    ctx.lineTo(px + 30, py + t - 14);
    ctx.closePath();
    ctx.fill();
  }
  if (isWire(state, x, y)) {
    ctx.strokeStyle = '#d8d8d8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const wx = px + 6 + i * (t - 12) / 6;
      const wy = py + t / 2 + (i % 2 ? -9 : 9);
      if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
    text(ctx, 'WIRE', px + t / 2, py + 11, 10, '#ffffff', 'center', '700');
  }
}

function drawOverlays(ctx, state, ui, active) {
  if (!active || active.side !== 'player' || state.phase !== 'play') return;
  const def = classOf(active);
  if (ui.mode === 'move' && ui.reachable) {
    for (const key of ui.reachable.keys()) {
      const [x, y] = key.split(',').map(Number);
      const px = BOARD.x + x * BOARD.tile;
      const py = BOARD.y + y * BOARD.tile;
      ctx.fillStyle = 'rgba(93,185,232,0.20)';
      ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6);
      ctx.fillStyle = BLUE;
      ctx.beginPath();
      ctx.arc(px + BOARD.tile / 2, py + BOARD.tile / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (ui.mode === 'fire' || ui.mode === 'ability' || ui.aimId) {
    const max = ui.mode === 'ability' && active.cls === 'spotter' ? 6 : def.rangeMax;
    const min = ui.mode === 'ability' ? 0 : def.rangeMin;
    for (const [x, y] of rangeBandTiles(state, active, min, max)) {
      const px = BOARD.x + x * BOARD.tile;
      const py = BOARD.y + y * BOARD.tile;
      ctx.strokeStyle = 'rgba(228,87,46,0.60)';
      ctx.lineWidth = 2.5;
      const c = 10;
      ctx.beginPath();
      ctx.moveTo(px + 3, py + 3 + c); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + 3 + c, py + 3);
      ctx.moveTo(px + BOARD.tile - 3 - c, py + 3); ctx.lineTo(px + BOARD.tile - 3, py + 3); ctx.lineTo(px + BOARD.tile - 3, py + 3 + c);
      ctx.moveTo(px + BOARD.tile - 3, py + BOARD.tile - 3 - c); ctx.lineTo(px + BOARD.tile - 3, py + BOARD.tile - 3); ctx.lineTo(px + BOARD.tile - 3 - c, py + BOARD.tile - 3);
      ctx.moveTo(px + 3 + c, py + BOARD.tile - 3); ctx.lineTo(px + 3, py + BOARD.tile - 3); ctx.lineTo(px + 3, py + BOARD.tile - 3 - c);
      ctx.stroke();
    }
  }
  if (ui.aimId) {
    const target = state.units.find((u) => u.id === ui.aimId);
    if (target) {
      const [ax, ay] = tileCenter(active.x, active.y);
      const [tx, ty] = tileCenter(target.x, target.y);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo((ax + tx) / 2, Math.min(ay, ty) - 46, tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      if (active.cls === 'mortar') {
        ctx.strokeStyle = RED;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx, ty, BOARD.tile * 0.95, 0, Math.PI * 2);
        ctx.stroke();
        text(ctx, 'SPLASH', tx, ty + BOARD.tile * 0.95 + 10, 11, '#ffb59d', 'center', '700');
      }
    }
  }
}

function drawSilhouette(ctx, unit, cx, cy) {
  const def = classOf(unit);
  const s = unit.cls === 'brute' ? 1.3 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20 * s, 20 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.color;
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 2.5;
  const body = (points) => {
    ctx.beginPath();
    points.forEach(([px, py], i) => i === 0 ? ctx.moveTo(cx + px * s, cy + py * s) : ctx.lineTo(cx + px * s, cy + py * s));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  if (unit.cls === 'spotter') {
    body([[0, -24], [15, 16], [-15, 16]]);
    ctx.strokeStyle = '#3a2c10';
    ctx.beginPath(); ctx.moveTo(cx + 4, cy - 12); ctx.lineTo(cx + 24, cy - 18); ctx.stroke();
  } else if (unit.cls === 'rifleman') {
    body([[-11, -16], [11, -16], [13, 17], [-13, 17]]);
    ctx.strokeStyle = '#22301f';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 6, cy - 6); ctx.lineTo(cx + 27, cy - 12); ctx.stroke();
  } else if (unit.cls === 'mortar') {
    body([[-15, 17], [-12, -8], [12, -8], [15, 17]]);
    ctx.strokeStyle = '#40231a';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx + 16, cy - 22); ctx.stroke();
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath(); ctx.arc(cx + 17, cy - 23, 5, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'engineer') {
    body([[-13, -13], [13, -13], [11, 17], [-11, 17]]);
    ctx.fillStyle = '#33597d';
    ctx.fillRect(cx - 17, cy - 6, 9, 20);
    ctx.strokeStyle = '#d8d8d8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx + 10, cy + 8); ctx.lineTo(cx + 22, cy - 8); ctx.stroke();
  } else if (unit.cls === 'medic') {
    body([[-12, -15], [12, -15], [14, 17], [-14, 17]]);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(cx - 3, cy - 11, 6, 20);
    ctx.fillRect(cx - 10, cy - 4, 20, 6);
  } else if (unit.cls === 'runner') {
    body([[16, 0], [-12, -17], [-5, 0], [-12, 17]]);
    ctx.strokeStyle = '#6d4580';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 8); ctx.quadraticCurveTo(cx - 26, cy - 14, cx - 28, cy + 2); ctx.stroke();
  } else if (unit.cls === 'brute') {
    body([[-18, -18], [18, -18], [20, 18], [-20, 18]]);
    ctx.strokeStyle = '#2b0f0c';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx + 14, cy - 4); ctx.lineTo(cx - 24, cy - 20); ctx.stroke();
  } else if (unit.cls === 'lancer') {
    body([[0, -22], [13, 16], [-13, 16]]);
    ctx.strokeStyle = '#4a2c10';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx - 20, cy + 14); ctx.lineTo(cx - 26, cy - 26); ctx.stroke();
  } else if (unit.cls === 'slinger') {
    body([[-11, -14], [11, -14], [13, 16], [-13, 16]]);
    ctx.strokeStyle = '#3a1710';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx + 16, cy - 14, 10, 0, Math.PI * 1.6); ctx.stroke();
  } else {
    body([[-12, -15], [12, -15], [14, 16], [-14, 16]]);
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 15); ctx.lineTo(cx - 19, cy - 26); ctx.lineTo(cx - 5, cy - 19);
    ctx.moveTo(cx + 12, cy - 15); ctx.lineTo(cx + 19, cy - 26); ctx.lineTo(cx + 5, cy - 19);
    ctx.fill();
  }
  ctx.fillStyle = '#f7e8c8';
  ctx.beginPath();
  ctx.arc(cx, cy - 19 * s, 8.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Hat / hood band in class colour, with a plume for keepers and a
  // dark hood peak for raiders, so sides read at thumbnail size.
  ctx.fillStyle = def.dark;
  ctx.beginPath();
  ctx.arc(cx, cy - 21 * s, 8.5 * s, Math.PI * 1.02, Math.PI * 1.98);
  ctx.closePath();
  ctx.fill();
  if (unit.side === 'player') {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 29 * s);
    ctx.quadraticCurveTo(cx + 9 * s, cy - 34 * s, cx + 13 * s, cy - 27 * s);
    ctx.stroke();
  } else {
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(cx - 8 * s, cy - 24 * s);
    ctx.lineTo(cx, cy - 36 * s);
    ctx.lineTo(cx + 8 * s, cy - 24 * s);
    ctx.closePath();
    ctx.fill();
  }
}

function drawUnit(ctx, state, unit, ui, active) {
  const [cx, cy] = tileCenter(unit.dx !== undefined ? unit.dx : unit.x,
    unit.dy !== undefined ? unit.dy : unit.y);
  if (unit.down) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.translate(cx, cy + 12);
    ctx.rotate(Math.PI / 2.4);
    drawSilhouette(ctx, unit, 0, 0);
    ctx.restore();
    text(ctx, 'DOWN', cx, cy - 24, 11, '#ffb59d', 'center', '700');
    return;
  }
  if (active && unit.id === active.id) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 27, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (ui.selectedId === unit.id && (!active || unit.id !== active.id)) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawSilhouette(ctx, unit, cx, cy + 2);
  if (unit.flash > 0) {
    ctx.save();
    ctx.globalAlpha = unit.flash * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const def = classOf(unit);
  ctx.fillStyle = unit.side === 'player' ? '#1d3a2a' : '#4a130d';
  ctx.beginPath();
  ctx.arc(cx - 22, cy - 22, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, def.glyph, cx - 22, cy - 21, 13, '#ffffff', 'center', '700');
  const bw = 46;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - bw / 2, cy + 24, bw, 7);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? '#8fd14f' : '#e4572e';
  ctx.fillRect(cx - bw / 2 + 1, cy + 25, (bw - 2) * Math.max(0, unit.hp / unit.maxHp), 5);
  text(ctx, unit.hp + '', cx + 27, cy + 27, 12, '#ffffff', 'left', '700');
  if (unit.marked > 0) {
    ctx.strokeStyle = '#ffdf3d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx + 22, cy - 24, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 22, cy - 38); ctx.lineTo(cx + 22, cy - 30);
    ctx.moveTo(cx + 22, cy - 18); ctx.lineTo(cx + 22, cy - 10);
    ctx.moveTo(cx + 8, cy - 24); ctx.lineTo(cx + 16, cy - 24);
    ctx.moveTo(cx + 28, cy - 24); ctx.lineTo(cx + 36, cy - 24);
    ctx.stroke();
    text(ctx, 'MARK', cx + 22, cy - 46, 11, '#ffdf3d', 'center', '700');
  }
  if (terrainAt(state, unit.x, unit.y).cover) {
    text(ctx, 'COVER', cx, cy - 34, 10, '#bfe3b4', 'center', '700');
  }
  if (unit.guarding) {
    text(ctx, '⛨ GUARD', cx, cy + 42, 11, '#5db9e8', 'center', '700');
  }
  if (unit.veteran > 0) text(ctx, '★'.repeat(Math.min(3, unit.veteran)), cx, cy + 40, 11, GOLD, 'center', '700');
}

function drawTurnOrder(ctx, state, active) {
  const ids = state.order.filter((id) => {
    const u = state.units.find((v) => v.id === id);
    return u && !u.down;
  });
  text(ctx, 'TURN ORDER', 16, 66, 13, DIM, 'left', '700');
  ids.slice(0, 13).forEach((id, i) => {
    const unit = state.units.find((u) => u.id === id);
    const def = classOf(unit);
    const x = 112 + i * 50;
    const isActive = active && unit.id === active.id;
    ctx.fillStyle = isActive ? '#5a4310' : unit.side === 'player' ? '#22382b' : '#3d1a14';
    ctx.strokeStyle = isActive ? GOLD : def.color;
    ctx.lineWidth = isActive ? 3.5 : 2;
    ctx.beginPath();
    ctx.roundRect(x, 46, 44, 40, 7);
    ctx.fill();
    ctx.stroke();
    text(ctx, def.glyph, x + 22, 60, 17, '#ffffff', 'center', '700');
    text(ctx, unit.hp + ' HP', x + 22, 77, 10.5, DIM, 'center', '600');
    if (isActive) text(ctx, '▼', x + 22, 40, 13, GOLD, 'center', '700');
  });
}

function drawSidePanel(ctx, state, ui, active) {
  const x = 772, w = 492;
  panel(ctx, x, 92, w, 496);
  const shown = state.units.find((u) => u.id === (ui.aimId || ui.selectedId)) || active;
  const map = MAPS[state.mapIndex];
  text(ctx, 'MAP ' + (state.mapIndex + 1) + '/5 · ' + map.name.toUpperCase(), x + 18, 116, 19, GOLD, 'left', '700');
  text(ctx, map.objective, x + 18, 140, 15.5, INK, 'left', '600');
  const enemiesLeft = livingUnits(state, 'enemy').length;
  const squadLeft = livingUnits(state, 'player').length;
  text(ctx, 'Wave ' + state.wave + '/' + map.waves.length + '   ·   Raiders left ' + enemiesLeft +
    '   ·   Squad standing ' + squadLeft + '/6   ·   Round ' + state.round, x + 18, 164, 15.5, DIM, 'left', '700');

  if (shown) {
    const def = classOf(shown);
    ctx.fillStyle = shown.side === 'player' ? '#22382b' : '#3d1a14';
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 18, 182, w - 36, 104, 9);
    ctx.fill();
    ctx.stroke();
    drawSilhouette(ctx, shown, x + 58, 232);
    text(ctx, shown.name + ' — ' + def.label + (shown.veteran ? '  ★'.repeat(Math.min(3, shown.veteran)) : ''),
      x + 96, 204, 21, '#ffffff', 'left', '700');
    text(ctx, 'HP ' + shown.hp + '/' + shown.maxHp + '   MOVE ' + shown.moveLeft + '/' + def.move +
      '   RANGE ' + def.rangeMin + '–' + def.rangeMax + '   DMG ' + (def.damage + (shown.side === 'player' ? state.upgrades.dmg : 0)),
      x + 96, 230, 16, INK, 'left', '700');
    const ground = terrainAt(state, shown.x, shown.y).name;
    text(ctx, 'Standing on: ' + ground + (shown.marked > 0 ? '   ·   MARKED' : ''),
      x + 96, 254, 15, DIM, 'left', '600');
    if (shown.side === 'player') {
      text(ctx, def.abilityText, x + 18, 306, 14.5, '#ffe9b8', 'left', '600');
    }
  }

  const aim = ui.aimId ? state.units.find((u) => u.id === ui.aimId) : null;
  if (active && aim && active.side === 'player') {
    const preview = previewShot(state, active, aim);
    ctx.fillStyle = '#3a2410';
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x + 18, 326, w - 36, 150, 9);
    ctx.fill();
    ctx.stroke();
    text(ctx, 'SHOT PREVIEW — ' + active.name + ' → ' + aim.name, x + 34, 348, 17, GOLD, 'left', '700');
    text(ctx, preview.damage + ' DMG', x + 34, 382, 30, '#ffffff', 'left', '700');
    text(ctx, preview.hit + '% TO HIT', x + 190, 382, 30, preview.hit >= 60 ? '#8fd14f' : '#ffb59d', 'left', '700');
    if (preview.lethal) text(ctx, 'LETHAL', x + w - 34, 382, 19, RED, 'right', '700');
    preview.reasons.slice(0, 6).forEach((reason, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const label = reason.label + ' ' + (reason.delta > 0 ? '+' : '') + reason.delta + '%';
      text(ctx, label, x + 34 + col * 232, 408 + row * 20, 14.5, reason.delta < 0 ? '#ffb59d' : '#bfe3b4', 'left', '600');
    });
    text(ctx, preview.blocked ? 'Cliff blocks this shot' : 'Click the target again, or press ENTER, to fire',
      x + 34, 466, 13.5, DIM, 'left', '600');
  } else {
    panel(ctx, x + 18, 326, w - 36, 150);
    text(ctx, 'THE LINE HOLDS BY COMBINING', x + 34, 348, 17, GOLD, 'left', '700');
    const marked = livingUnits(state, 'enemy').filter((u) => u.marked > 0).length;
    const lines = [
      '1  MARK — Wren the Spotter paints a raider (' + marked + ' marked now)',
      '2  COMBINE — marked shots gain +25% hit and +2 damage;',
      '     the Mortar only aims true at a mark, and splashes the rest',
      '3  HOLD — wire bunches raiders at the ford, forest and ridge',
      '     bend every percentage, Ilsa keeps the line standing',
    ];
    lines.forEach((line, i) => text(ctx, line, x + 34, 378 + i * 21, 15, INK, 'left', '600'));
  }

  text(ctx, 'RIDGE +15% hit  ·  FOREST −30% to be hit  ·  FORD = only crossing',
    x + 18, 502, 14, DIM, 'left', '600');
  text(ctx, 'Blue = move  ·  Red corners = range  ·  Gold ring = acting  ·  M = sound',
    x + 18, 526, 14, DIM, 'left', '600');
  const phaseText = state.phase === 'play'
    ? (active && active.side === 'enemy' ? 'RAIDER TURN — ' + active.name + ' is moving' : 'YOUR TURN — ' + (active ? active.name : '') + ' to act')
    : '';
  if (phaseText) text(ctx, phaseText, x + 18, 556, 17, active && active.side === 'enemy' ? '#ffb59d' : '#8fd14f', 'left', '700');
}

// The one next step, always on screen: a first-time player should never
// have to guess what a click does. Reads the same state the buttons do.
function nextStepHint(state, ui, active) {
  if (state.phase === 'mapEnd') return '▶ Pick an upgrade card (or press 1–3) for the next map';
  if (state.phase === 'lost') return '▶ Press R to retry this map';
  if (state.phase === 'campaignEnd') return '▶ Press R to walk the ridge again';
  if (!active) return '';
  if (active.side === 'enemy') return '▶ ' + active.name + ' is moving — watch where it stops';
  if (ui.aimId) return '▶ Preview read? Click the raider again or press ENTER to fire';
  const def = classOf(active);
  const inBand = livingUnits(state, 'enemy').filter((e) => {
    const d = Math.abs(e.x - active.x) + Math.abs(e.y - active.y);
    return d >= def.rangeMin && d <= def.rangeMax;
  });
  const markedInBand = inBand.find((e) => e.marked > 0);
  if (active.cls === 'spotter' && !active.acted) {
    const anyMarked = livingUnits(state, 'enemy').some((e) => e.marked > 0);
    if (!anyMarked) return '▶ Wren first: press 3, click a raider to MARK it — then everyone shoots it';
  }
  if (markedInBand && !active.acted) return '▶ ' + active.name + ': the MARKED raider is in range — click it for the preview';
  if (inBand.length && !active.acted) return '▶ ' + active.name + ' is up: raider in range — click it, or move to ridge/forest first';
  if (active.cls === 'medic' && !active.acted &&
      livingUnits(state, 'player').some((u) => u.hp < u.maxHp)) {
    return '▶ Ilsa is up: press 3, click a wounded keeper to heal 7';
  }
  if (active.acted && active.moveLeft > 0) return '▶ ' + active.name + ' acted — move to cover, or press 4 to wait';
  if (active.moveLeft > 0) return '▶ ' + active.name + ' is up: click a blue tile to move toward the ford';
  return '▶ Press 4 / SPACE to end ' + active.name + "'s turn";
}

function drawBottomBar(ctx, state, ui, active) {
  panel(ctx, 16, 596, 1248, 112);
  for (const button of ACTION_BUTTONS) {
    const isMode = ui.mode === button.mode;
    const usable = active && active.side === 'player' && state.phase === 'play';
    ctx.fillStyle = isMode && usable ? '#5a4310' : '#2e2115';
    ctx.strokeStyle = isMode && usable ? GOLD : PANEL_EDGE;
    ctx.lineWidth = isMode && usable ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(button.x, button.y, button.w, button.h, 8);
    ctx.fill();
    ctx.stroke();
    text(ctx, button.label, button.x + button.w / 2, button.y + 16, 16, usable ? '#ffffff' : DIM, 'center', '700');
    const sub = { move: active ? active.moveLeft + ' tiles left' : '', fire: 'click a raider',
      ability: active && active.side === 'player' ? classOf(active).ability : '', wait: 'guard −20% to be hit' }[button.mode];
    text(ctx, sub || '', button.x + button.w / 2, button.y + 35, 12, DIM, 'center', '600');
  }
  text(ctx, nextStepHint(state, ui, active), 16, 676, 16, '#ffe9b8', 'left', '700');
  text(ctx, 'TURN LOG', 648, 614, 13, DIM, 'left', '700');
  state.log.slice(-3).forEach((line, i) => {
    text(ctx, line, 648, 638 + i * 22, 15, i === 2 ? INK : DIM, 'left', '600');
  });
}

function drawEndOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(16,11,7,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 190, 120, 900, 440);
  if (state.phase === 'mapEnd') {
    text(ctx, 'RIDGE HELD — ' + MAPS[state.mapIndex].name.toUpperCase(), 640, 172, 34, GOLD, 'center', '700');
    text(ctx, 'Map ' + (state.mapIndex + 1) + ' of 5 cleared in ' + state.round + ' rounds. Survivors gain a veteran star.',
      640, 212, 18, INK, 'center', '600');
    const survivors = livingUnits(state, 'player');
    survivors.forEach((unit, i) => {
      const cx = 640 + (i - (survivors.length - 1) / 2) * 118;
      drawSilhouette(ctx, unit, cx, 282);
      text(ctx, unit.name, cx, 322, 16, '#ffffff', 'center', '700');
      text(ctx, '★'.repeat(Math.min(3, unit.veteran)) + '  HP ' + unit.hp + '/' + unit.maxHp, cx, 344, 14, DIM, 'center', '600');
    });
    text(ctx, 'Choose one upgrade before the next map:', 640, 372, 17, INK, 'center', '700');
    UPGRADE_RECTS.forEach((rect, i) => {
      const choice = UPGRADE_CHOICES[i];
      ctx.fillStyle = '#2e2115';
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fill();
      ctx.stroke();
      text(ctx, (i + 1) + '  ' + choice.title.toUpperCase(), rect.x + rect.w / 2, rect.y + 30, 19, GOLD, 'center', '700');
      const words = choice.text.split(' ');
      let line = '', row = 0;
      for (const word of words) {
        if ((line + ' ' + word).length > 30) {
          text(ctx, line, rect.x + rect.w / 2, rect.y + 62 + row * 20, 14, INK, 'center', '600');
          line = word; row++;
        } else line = line ? line + ' ' + word : word;
      }
      if (line) text(ctx, line, rect.x + rect.w / 2, rect.y + 62 + row * 20, 14, INK, 'center', '600');
    });
  } else if (state.phase === 'campaignEnd') {
    text(ctx, 'THE EMBERLINE HOLDS', 640, 240, 44, GOLD, 'center', '700');
    text(ctx, 'All 5 maps cleared. The valley goes quiet, and the ridge keeps its six names.',
      640, 300, 20, INK, 'center', '600');
    text(ctx, 'Press R to walk the ridge again', 640, 360, 18, DIM, 'center', '600');
  } else if (state.phase === 'lost') {
    text(ctx, 'THE LINE BROKE', 640, 240, 44, RED, 'center', '700');
    text(ctx, 'Every keeper is down on ' + MAPS[state.mapIndex].name + '. Mark earlier, wire the ford, keep Ilsa covered.',
      640, 300, 19, INK, 'center', '600');
    text(ctx, 'Press R to retry this map', 640, 360, 18, DIM, 'center', '600');
  }
}

export function drawGame(ctx, state, ui) {
  const active = state.units.find((u) => u.id === state.activeId) || null;
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#2b1d12');
  sky.addColorStop(1, '#171008');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);

  text(ctx, 'EMBERLINE', 16, 24, 27, GOLD, 'left', '700');
  text(ctx, '6 units · 5 maps · one ridge', 196, 25, 16, DIM, 'left', '600');
  text(ctx, 'MARK → COMBINE → HOLD THE LINE', 640, 24, 18, INK, 'center', '700');
  const enemiesLeft = livingUnits(state, 'enemy').length;
  text(ctx, 'MAP ' + (state.mapIndex + 1) + '/5 · WAVE ' + state.wave + '/' + MAPS[state.mapIndex].waves.length +
    ' · RAIDERS ' + enemiesLeft, 1264, 24, 17, '#ffb59d', 'right', '700');

  drawTurnOrder(ctx, state, active);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(BOARD.x - 4, BOARD.y - 4, COLS * BOARD.tile + 8, ROWS * BOARD.tile + 8, 10);
  ctx.clip();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state, x, y);
  drawOverlays(ctx, state, ui, active);
  const sorted = state.units.slice().sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, state, unit, ui, active);
  for (const tracer of state.tracers || []) {
    const [ax, ay] = tileCenter(tracer.x1, tracer.y1);
    const [tx, ty] = tileCenter(tracer.x2, tracer.y2);
    const t = Math.min(1, tracer.age / 0.3);
    ctx.save();
    ctx.globalAlpha = 1 - tracer.age / 0.45;
    ctx.strokeStyle = tracer.hit ? '#ffd166' : '#ffffff';
    ctx.lineWidth = tracer.mortar ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(ax, ay - 14);
    const mx = ax + (tx - ax) * t;
    const my = (ay - 14) + (ty - 14 - (ay - 14)) * t - Math.sin(t * Math.PI) * (tracer.mortar ? 70 : 18);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.fillStyle = tracer.hit ? '#ffdf3d' : '#ffffff';
    ctx.beginPath();
    ctx.arc(mx, my, tracer.mortar ? 6 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(BOARD.x - 4, BOARD.y - 4, COLS * BOARD.tile + 8, ROWS * BOARD.tile + 8, 10);
  ctx.stroke();

  if (state.banner) {
    const w = Math.max(360, state.banner.length * 11.5);
    ctx.fillStyle = 'rgba(24,15,8,0.92)';
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(388 - w / 2, 104, w, 44, 9);
    ctx.fill();
    ctx.stroke();
    text(ctx, state.banner, 388, 127, 20, '#ffe9b8', 'center', '700');
  }
  for (const floater of state.floaters) {
    const [cx, cy] = tileCenter(floater.x, floater.y);
    text(ctx, floater.label, cx, cy - 44 - floater.age * 26, 19, floater.color, 'center', '700');
  }

  drawSidePanel(ctx, state, ui, active);
  drawBottomBar(ctx, state, ui, active);
  if (state.phase !== 'play') drawEndOverlay(ctx, state);
}
