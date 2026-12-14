// main.js — EMBERLINE's state, turn flow and input.
// One loop runs the whole game: MARK a raider, COMBINE shots and wire on it,
// HOLD the ridge through every wave, carry veterans to the next map.

import { MAPS } from './campaign.js';
import { COLS, ROWS, manhattan, reachableTiles, sightBlocked, terrainAt } from './grid.js';
import { SQUAD_ROSTER, classOf, initiativeOrder, livingUnits, makeUnit, unitAt } from './units.js';
import { previewShot, resolveShot } from './combat.js';
import { planRaiderTurn } from './enemy-ai.js';
import { ACTION_BUTTONS, BOARD, UPGRADE_RECTS, drawGame } from './render.js';
import { initSound, playSound, toggleMute } from './sound.js';

const canvas = document.getElementById('emberline-canvas');
const ctx = canvas.getContext('2d');

const ui = { mode: 'move', aimId: null, aimedAbility: false, selectedId: null, reachable: null };
let state = null;
let enemyTimer = null;

function logLine(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
}

function showBanner(label, seconds) {
  state.banner = label;
  state.bannerUntil = performance.now() + (seconds || 2.4) * 1000;
}

function addFloater(unit, label, color) {
  state.floaters.push({ x: unit.x, y: unit.y, label, color, age: 0 });
}

function activeUnit() {
  return state.units.find((u) => u.id === state.activeId) || null;
}

function freeSpawnNear(x, y) {
  for (let radius = 0; radius < 4; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        if (!isFinite(terrainAt(state, nx, ny).cost)) continue;
        if (!unitAt(state, nx, ny)) return [nx, ny];
      }
    }
  }
  return [x, y];
}

function spawnWave() {
  const wave = MAPS[state.mapIndex].waves[state.wave - 1];
  wave.forEach(([cls, x, y], i) => {
    const [sx, sy] = freeSpawnNear(x, y);
    const raider = makeUnit('e' + state.wave + '-' + i, 'enemy', cls,
      classOf({ cls }).label + ' ' + (i + 1), sx, sy, null);
    raider.dx = sx + 1.6; raider.dy = sy;
    state.units.push(raider);
  });
}

function startMap(mapIndex) {
  const map = MAPS[mapIndex];
  state.mapIndex = mapIndex;
  state.rows = map.rows;
  state.wire = new Set();
  state.wave = 1;
  state.round = 1;
  state.phase = 'play';
  state.units = [...state.squad];
  state.squad.forEach((unit, i) => {
    const [x, y] = map.spawns[i];
    unit.x = x; unit.y = y; unit.dx = x; unit.dy = y;
    unit.down = false;
    if (unit.hp <= 0) unit.hp = Math.ceil(unit.maxHp / 2);
  });
  spawnWave();
  logLine(map.name + ': ' + map.objective);
  logLine('Wren marks first — marked shots hit harder.');
  beginRound();
}

function startCampaign() {
  state = {
    squad: SQUAD_ROSTER.map((member, i) =>
      makeUnit('p' + i, 'player', member.cls, member.name, 0, 0, { hp: 0 })),
    units: [], rows: MAPS[0].rows, wire: new Set(),
    mapIndex: 0, wave: 1, round: 1, phase: 'play',
    order: [], turnIdx: 0, activeId: null,
    upgrades: { dmg: 0, hp: 0, move: 0 },
    log: [], banner: null, bannerUntil: 0, floaters: [], tracers: [],
  };
  startMap(0);
}

function moveAllowance(unit) {
  let move = classOf(unit).move;
  if (unit.side === 'player' && state.upgrades.move > 0 &&
      ['spotter', 'medic', 'runner'].includes(unit.cls)) move += state.upgrades.move;
  return move;
}

function beginRound() {
  for (const unit of state.units) {
    if (unit.down) continue;
    unit.moveLeft = moveAllowance(unit);
    unit.acted = false;
    unit.dashed = false;
    if (unit.marked > 0) unit.marked -= 1;
  }
  state.order = initiativeOrder(state);
  state.turnIdx = 0;
  setActive();
}

function setActive() {
  ui.aimId = null;
  ui.aimedAbility = false;
  while (state.turnIdx < state.order.length) {
    const unit = state.units.find((u) => u.id === state.order[state.turnIdx]);
    if (unit && !unit.down) break;
    state.turnIdx++;
  }
  if (state.turnIdx >= state.order.length) {
    state.round++;
    beginRound();
    return;
  }
  const unit = state.units.find((u) => u.id === state.order[state.turnIdx]);
  unit.guarding = false;
  state.activeId = unit.id;
  ui.selectedId = unit.id;
  ui.mode = 'move';
  ui.reachable = unit.side === 'player' ? reachableTiles(state, unit) : null;
  if (unit.side === 'enemy' && state.phase === 'play') {
    clearTimeout(enemyTimer);
    enemyTimer = setTimeout(() => runRaiderTurn(unit), 720);
  }
}

function advanceTurn() {
  state.turnIdx++;
  setActive();
}

function afterAction(unit) {
  ui.aimId = null;
  ui.aimedAbility = false;
  if (checkMapEnd()) return;
  if (unit.moveLeft > 0 && unit.side === 'player') {
    ui.mode = 'move';
    ui.reachable = reachableTiles(state, unit);
  } else {
    advanceTurn();
  }
}

function checkMapEnd() {
  if (state.phase !== 'play') return true;
  if (livingUnits(state, 'player').length === 0) {
    state.phase = 'lost';
    showBanner('THE LINE BROKE', 4);
    return true;
  }
  if (livingUnits(state, 'enemy').length === 0) {
    if (state.wave < MAPS[state.mapIndex].waves.length) {
      state.wave++;
      state.units = state.units.filter((u) => u.side === 'player');
      spawnWave();
      showBanner('WAVE ' + state.wave + ' — THEY KEEP COMING', 2.6);
      logLine('Wave ' + state.wave + ' climbs from the valley.');
      state.round++;
      beginRound();
      return true;
    }
    for (const unit of livingUnits(state, 'player')) unit.veteran++;
    state.phase = state.mapIndex >= MAPS.length - 1 ? 'campaignEnd' : 'mapEnd';
    showBanner('RIDGE HELD', 3);
    logLine(MAPS[state.mapIndex].name + ' cleared. Survivors gain a star.');
    return true;
  }
  return false;
}

function applyShotEvents(attacker, target, result) {
  state.tracers.push({ x1: attacker.x, y1: attacker.y, x2: target.x, y2: target.y,
    age: 0, hit: result.hit, mortar: attacker.cls === 'mortar' });
  playSound(attacker.cls === 'mortar' ? 'mortar' : 'shoot');
  if (result.hit) {
    target.flash = 1;
    playSound('hit');
    addFloater(target, '-' + result.preview.damage, '#ffd166');
    logLine(attacker.name + ' hits ' + target.name + ' for ' + result.preview.damage +
      (target.down ? ' — DOWN' : ' (' + target.hp + ' HP left)'));
    for (const event of result.events) {
      if (event.unit !== target) {
        addFloater(event.unit, 'splash -3', '#ffb59d');
        logLine('  splash catches ' + event.unit.name + ' for 3' + (event.unit.down ? ' — DOWN' : ''));
      }
    }
  } else {
    playSound('miss');
    addFloater(target, 'MISS', '#ffffff');
    showBanner('MISS — ' + result.missReason, 2.2);
    logLine(attacker.name + ' misses ' + target.name + ' — ' + result.missReason +
      ' (' + result.preview.hit + '% shot)');
  }
}

function doFire(attacker, target, aimed) {
  const preview = previewShot(state, attacker, target, { aimed });
  if (!preview.inBand || preview.blocked) {
    showBanner(preview.blocked ? 'CLIFF BLOCKS THE SHOT' : 'OUT OF RANGE BAND', 1.8);
    return;
  }
  attacker.acted = true;
  const result = resolveShot(state, attacker, target, { aimed });
  applyShotEvents(attacker, target, result);
  afterAction(attacker);
}

function doAbility(unit, x, y) {
  const target = unitAt(state, x, y);
  const downed = state.units.find((u) => u.down && u.x === x && u.y === y);
  if (unit.cls === 'spotter') {
    if (!target || target.side !== 'enemy' || manhattan(unit, target) > 6 || sightBlocked(state, unit, target)) {
      showBanner('MARK NEEDS A RAIDER IN SIGHT, RANGE 6', 1.8); return;
    }
    target.marked = 2;
    unit.acted = true;
    playSound('mark');
    addFloater(target, 'MARKED', '#ffdf3d');
    logLine('Wren MARKS ' + target.name + ' — every shot at it: +25% hit, +2 damage.');
    afterAction(unit);
  } else if (unit.cls === 'engineer') {
    if (Math.abs(x - unit.x) + Math.abs(y - unit.y) !== 1 || target ||
        !isFinite(terrainAt(state, x, y).cost) || state.wire.has(x + ',' + y)) {
      showBanner('WIRE GOES ON A FREE TILE BESIDE SABLE', 1.8); return;
    }
    state.wire.add(x + ',' + y);
    unit.acted = true;
    playSound('wire');
    logLine('Sable lays WIRE — raiders pay 3 move to cross and bunch up.');
    afterAction(unit);
  } else if (unit.cls === 'medic') {
    if (downed && downed.side === 'player' && manhattan(unit, downed) <= 1) {
      downed.down = false;
      downed.hp = 5;
      unit.acted = true;
      playSound('heal');
      addFloater(downed, 'REVIVED 5', '#8fd14f');
      logLine('Ilsa REVIVES ' + downed.name + ' at 5 HP. The line stands again.');
      afterAction(unit);
    } else if (target && target.side === 'player' && manhattan(unit, target) <= 3 && target.hp < target.maxHp) {
      const healed = Math.min(7, target.maxHp - target.hp);
      target.hp += healed;
      unit.acted = true;
      playSound('heal');
      addFloater(target, '+' + healed + ' HP', '#8fd14f');
      logLine('Ilsa heals ' + target.name + ' for ' + healed + ' HP.');
      afterAction(unit);
    } else {
      showBanner('HEAL NEEDS A WOUNDED ALLY IN RANGE 3', 1.8);
    }
  } else if (unit.cls === 'rifleman' || unit.cls === 'mortar') {
    if (!target || target.side !== 'enemy') {
      showBanner('CLICK A RAIDER TO AIM THE ' + classOf(unit).ability.toUpperCase(), 1.8); return;
    }
    if (ui.aimId === target.id && ui.aimedAbility) {
      doFire(unit, target, unit.cls === 'rifleman');
    } else {
      ui.aimId = target.id;
      ui.aimedAbility = true;
      ui.selectedId = target.id;
    }
  }
}

function runRaiderTurn(raider) {
  if (state.phase !== 'play' || raider.down || state.activeId !== raider.id) return;
  const plan = planRaiderTurn(state, raider);
  if (plan.moveTo) {
    raider.x = plan.moveTo[0];
    raider.y = plan.moveTo[1];
    raider.moveLeft = 0;
  }
  if (plan.target && !plan.target.down) {
    const result = resolveShot(state, raider, plan.target);
    applyShotEvents(raider, plan.target, result);
  } else {
    logLine(raider.name + ' pushes up the slope.');
  }
  raider.acted = true;
  if (!checkMapEnd()) {
    clearTimeout(enemyTimer);
    enemyTimer = setTimeout(advanceTurn, 560);
  }
}

function chooseUpgrade(key) {
  if (key === 'dmg') state.upgrades.dmg++;
  if (key === 'move') state.upgrades.move++;
  if (key === 'hp') {
    state.upgrades.hp++;
    for (const unit of state.squad) {
      unit.maxHp += 2;
      unit.hp = Math.min(unit.maxHp, unit.hp + 4);
    }
  }
  for (const unit of state.squad) {
    if (!unit.down) unit.hp = Math.min(unit.maxHp, unit.hp + Math.ceil((unit.maxHp - unit.hp) / 2));
  }
  logLine('Upgrade chosen. On to ' + MAPS[state.mapIndex + 1].name + '.');
  startMap(state.mapIndex + 1);
}

function retryMap() {
  for (const unit of state.squad) {
    unit.hp = unit.maxHp;
    unit.down = false;
    unit.marked = 0;
  }
  state.units = [...state.squad];
  startMap(state.mapIndex);
}

function handleBoardClick(x, y) {
  const unit = activeUnit();
  const clicked = unitAt(state, x, y);
  if (clicked) ui.selectedId = clicked.id;
  if (!unit || unit.side !== 'player' || state.phase !== 'play') return;

  if (ui.mode === 'move') {
    if (clicked && clicked.side === 'enemy') {
      ui.mode = 'fire';
      ui.aimId = clicked.id;
      return;
    }
    const key = x + ',' + y;
    if (ui.reachable && ui.reachable.has(key)) {
      unit.moveLeft -= ui.reachable.get(key);
      unit.x = x; unit.y = y;
      playSound('move');
      ui.reachable = reachableTiles(state, unit);
      logLine(unit.name + ' moves to ' + terrainAt(state, x, y).name.toLowerCase() + '.');
      if (unit.moveLeft === 0 && unit.acted) advanceTurn();
    }
  } else if (ui.mode === 'fire') {
    if (clicked && clicked.side === 'enemy') {
      if (ui.aimId === clicked.id) doFire(unit, clicked, false);
      else { ui.aimId = clicked.id; ui.aimedAbility = false; }
    }
  } else if (ui.mode === 'ability') {
    doAbility(unit, x, y);
  }
}

function setMode(mode) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'player' || state.phase !== 'play') return;
  if (mode === 'wait') {
    unit.guarding = true;
    addFloater(unit, 'GUARD', '#5db9e8');
    logLine(unit.name + ' waits and GUARDS — raiders hit at −20% until next turn.');
    advanceTurn();
    return;
  }
  if (mode === 'ability' && unit.cls === 'runner') {
    if (unit.dashed) { showBanner('FENN ALREADY DASHED THIS TURN', 1.6); return; }
    unit.dashed = true;
    unit.moveLeft += 3;
    ui.mode = 'move';
    ui.reachable = reachableTiles(state, unit);
    logLine('Fenn DASHES — +3 move to reach the ford first.');
    return;
  }
  if ((mode === 'fire' || mode === 'ability') && unit.acted) {
    showBanner(unit.name.toUpperCase() + ' ALREADY ACTED — MOVE OR WAIT', 1.8);
    return;
  }
  ui.mode = mode;
  if (mode === 'move') ui.reachable = reachableTiles(state, unit);
}

canvas.addEventListener('click', (event) => {
  initSound();
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * 1280 / rect.width;
  const py = (event.clientY - rect.top) * 720 / rect.height;
  if (state.phase === 'mapEnd') {
    const rectHit = UPGRADE_RECTS.find((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h);
    if (rectHit) chooseUpgrade(rectHit.key);
    return;
  }
  if (state.phase !== 'play') return;
  const button = ACTION_BUTTONS.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (button) { setMode(button.mode); return; }
  const tx = Math.floor((px - BOARD.x) / BOARD.tile);
  const ty = Math.floor((py - BOARD.y) / BOARD.tile);
  if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) handleBoardClick(tx, ty);
});

window.addEventListener('keydown', (event) => {
  initSound();
  const key = event.key.toLowerCase();
  if (key === 'm') { showBanner(toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1.2); return; }
  if (state.phase === 'mapEnd' && ['1', '2', '3'].includes(key)) {
    chooseUpgrade(['dmg', 'hp', 'move'][Number(key) - 1]);
    return;
  }
  if ((state.phase === 'lost' || state.phase === 'campaignEnd') && key === 'r') {
    if (state.phase === 'lost') retryMap(); else startCampaign();
    return;
  }
  if (state.phase !== 'play') return;
  if (key === '1') setMode('move');
  else if (key === '2') setMode('fire');
  else if (key === '3') setMode('ability');
  else if (key === '4' || key === ' ') { event.preventDefault(); setMode('wait'); }
  else if (key === 'enter' && ui.aimId) {
    const unit = activeUnit();
    const target = state.units.find((u) => u.id === ui.aimId);
    if (unit && target) doFire(unit, target, ui.aimedAbility && unit.cls === 'rifleman');
  } else if (key === 'escape') {
    ui.aimId = null;
    ui.mode = 'move';
  }
});

// Staged moments for the entry screenshots: real game states, set up the
// same way play reaches them, so each render shows the loop mid-decision.
function stageShot(which) {
  clearTimeout(enemyTimer);
  if (which === 1) {
    state.wave = 2;
    const [wren, odo, pell, sable, ilsa, fenn] = state.squad;
    Object.assign(wren, { x: 3, y: 1 });
    Object.assign(odo, { x: 4, y: 3, hp: 9 });
    Object.assign(pell, { x: 3, y: 4 });
    Object.assign(sable, { x: 5, y: 4 });
    Object.assign(ilsa, { x: 3, y: 5 });
    Object.assign(fenn, { x: 6, y: 3, hp: 8 });
    state.wire.add('7,2');
    const enemies = state.units.filter((u) => u.side === 'enemy');
    const spots = [[7, 3], [10, 5], [9, 4], [11, 1], [10, 6], [8, 3]];
    enemies.forEach((enemy, i) => { enemy.x = spots[i][0]; enemy.y = spots[i][1]; });
    const brute = enemies.find((u) => u.cls === 'brute');
    brute.x = 8; brute.y = 3; brute.hp = 13; brute.marked = 2;
    state.order = initiativeOrder(state);
    state.turnIdx = state.order.indexOf(pell.id);
    state.activeId = pell.id;
    ui.selectedId = brute.id;
    ui.mode = 'fire';
    ui.aimId = brute.id;
    state.log = [
      'Wren MARKS Brute 6 — every shot at it: +25% hit, +2 damage.',
      'Sable lays WIRE at the ford — raiders bunch up there.',
      'Pell aims the mortar at the mark. Splash will catch the rest.',
    ];
  } else if (which === 2) {
    startMap(1);
    clearTimeout(enemyTimer);
    state.wave = 2;
    const [wren, odo, pell, sable, ilsa, fenn] = state.squad;
    Object.assign(wren, { x: 4, y: 1 });
    Object.assign(odo, { x: 3, y: 2, hp: 10 });
    Object.assign(pell, { x: 1, y: 3 });
    Object.assign(sable, { x: 5, y: 4 });
    Object.assign(ilsa, { x: 2, y: 5 });
    Object.assign(fenn, { x: 6, y: 3, hp: 7 });
    state.wire.add('6,4');
    const enemies = state.units.filter((u) => u.side === 'enemy');
    const spots = [[8, 2], [9, 4], [10, 3], [9, 1], [11, 5], [8, 5]];
    enemies.forEach((enemy, i) => { enemy.x = spots[i][0]; enemy.y = spots[i][1]; });
    const markedRaider = enemies[0];
    markedRaider.x = 8; markedRaider.y = 2; markedRaider.marked = 2; markedRaider.hp = 5;
    state.order = initiativeOrder(state);
    state.turnIdx = state.order.indexOf(odo.id);
    state.activeId = odo.id;
    ui.selectedId = markedRaider.id;
    ui.mode = 'fire';
    ui.aimId = markedRaider.id;
    state.log = [
      'Wave 2 forces the ford — wire slows the crossing to a crawl.',
      'Wren MARKS the Raider hiding in the pines.',
      'Odo reads the preview: ridge and mark against forest cover.',
    ];
  } else if (which === 3) {
    startMap(2);
    clearTimeout(enemyTimer);
    const [wren, odo, pell, sable, ilsa, fenn] = state.squad;
    Object.assign(wren, { x: 5, y: 1 });
    Object.assign(odo, { x: 5, y: 3, hp: 8 });
    Object.assign(pell, { x: 4, y: 4 });
    Object.assign(sable, { x: 5, y: 5 });
    Object.assign(ilsa, { x: 6, y: 5, hp: 6, guarding: true });
    Object.assign(fenn, { x: 7, y: 3, hp: 9 });
    state.wire.add('7,4');
    const enemies = state.units.filter((u) => u.side === 'enemy');
    const spots = [[9, 2], [8, 4], [10, 5], [9, 6], [10, 3], [10, 0]];
    enemies.forEach((enemy, i) => { enemy.x = spots[i][0]; enemy.y = spots[i][1]; });
    const lancer = enemies.find((u) => u.cls === 'lancer');
    lancer.x = 7; lancer.y = 6;
    const brute = enemies.find((u) => u.cls === 'brute');
    brute.marked = 2; brute.hp = 11;
    state.order = initiativeOrder(state);
    state.turnIdx = state.order.indexOf(lancer.id);
    state.activeId = lancer.id;
    ui.selectedId = ilsa.id;
    ui.mode = 'move';
    showBanner('MISS — forest cover', 30);
    state.log = [
      'Odo hits Raider 2 for 7 — the mark pays out.',
      'Lancer 3 throws at Ilsa in the pines…',
      'Lancer 3 misses Ilsa — forest cover and her guard (25% shot).',
    ];
  } else if (which === 4) {
    state.round = 6;
    state.squad.forEach((unit, i) => {
      unit.veteran = 1;
      unit.hp = [8, 9, 9, 7, 10, 6][i];
    });
    state.units = [...state.squad];
    state.phase = 'mapEnd';
    state.log = ['First Ridge cleared. Survivors gain a star.'];
  }
}

startCampaign();
const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  stageShot(Number(shotParam));
  for (const unit of state.units) { unit.dx = unit.x; unit.dy = unit.y; }
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.banner && now > state.bannerUntil) state.banner = null;
  for (const floater of state.floaters) floater.age += dt;
  state.floaters = state.floaters.filter((f) => f.age < 1.4);
  for (const tracer of state.tracers) tracer.age += dt;
  state.tracers = state.tracers.filter((t) => t.age < 0.45);
  for (const unit of state.units) {
    const k = Math.min(1, dt * 9);
    unit.dx += (unit.x - unit.dx) * k;
    unit.dy += (unit.y - unit.dy) * k;
    if (Math.abs(unit.x - unit.dx) < 0.01) unit.dx = unit.x;
    if (Math.abs(unit.y - unit.dy) < 0.01) unit.dy = unit.y;
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 3);
  }
  drawGame(ctx, state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
