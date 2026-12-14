// Tidebound Command — turn engine: movement, forecast, abilities, enemy AI.
'use strict';
const state = { units: [], turn: 1, phase: 'hero', selected: null, hover: null,
                log: [], floats: [], over: null, abilityMode: 0, seed: 7 };
function rng() { state.seed = (state.seed * 1103515245 + 12345) % 2147483648; return state.seed / 2147483648; }
function unitAt(x, y) { return state.units.find(u => u.hp > 0 && u.x === x && u.y === y); }
function alive(side) { return state.units.filter(u => u.hp > 0 && u.side === side); }
function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
function say(msg) { state.log.unshift(msg); state.log = state.log.slice(0, 5); }
function reachableTiles(u) {
  const budget = u.move - (u.hexed ? 2 : 0);
  const seen = new Map([[u.x + ',' + u.y, 0]]); const queue = [[u.x, u.y, 0]];
  while (queue.length) {
    const [x, y, cost] = queue.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(nx, ny);
      if (t.wall || t.barrel) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.id !== u.id) continue;
      const nc = cost + t.move;
      if (nc > budget) continue;
      const key = nx + ',' + ny;
      if (seen.has(key) && seen.get(key) <= nc) continue;
      seen.set(key, nc); queue.push([nx, ny, nc]);
    }
  }
  seen.delete(u.x + ',' + u.y);
  return [...seen.keys()].map(k => k.split(',').map(Number));
}
function attackTiles(u) {
  const tiles = [];
  const bonus = terrainAt(u.x, u.y).high ? 1 : 0;
  for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
    const d = Math.abs(x - u.x) + Math.abs(y - u.y);
    if (d >= 1 && d <= u.range + bonus) tiles.push([x, y]);
  }
  return tiles;
}
function forecast(attacker, defender) {
  let dmg = attacker.dmg;
  if (terrainAt(attacker.x, attacker.y).high) dmg += 2;
  if (defender.marked) dmg += 4;
  const cover = attacker.role === 'Harpooner' ? 0 : terrainAt(defender.x, defender.y).cover;
  dmg = Math.max(1, dmg - cover);
  if (defender.role === 'Reef Crab') dmg = Math.max(1, dmg - 2);
  const hit = Math.max(55, 95 - cover * 12 - (dist(attacker, defender) - 1) * 5);
  const counter = dist(attacker, defender) <= defender.range ? Math.ceil(defender.dmg / 2) : 0;
  return { dmg, hit, counter, cover, kills: dmg >= defender.hp };
}
function floatText(x, y, text, color) { state.floats.push({ x, y, text, color, t: 0 }); }
function applyDamage(target, amount, source) {
  target.hp -= amount;
  floatText(target.x, target.y, '-' + amount, target.side === 'hero' ? '#d00000' : '#ffd60a');
  say(source + ' hits ' + target.name + ' for ' + amount + (target.hp <= 0 ? ' — DOWN!' : ' (' + target.hp + ' HP left)'));
  if (target.role === 'Reef Tyrant' && !target.summoned && target.hp > 0 && target.hp <= target.maxHp / 2) {
    target.summoned = true;
    const crab = makeUnit('Krab', 'Reef Crab', 'enemy', 8, 3, 20, 3, 1, 7, '#d00000', '🦀', 'Armour: -2 damage taken');
    if (!unitAt(8, 3)) { state.units.push(crab); say('Vexal summons a Reef Crab!'); }
  }
  checkEnd();
}
function explodeBarrel(x, y) {
  say('Powder barrel explodes!');
  for (const u of state.units.filter(u => u.hp > 0 && Math.abs(u.x - x) + Math.abs(u.y - y) <= 1))
    applyDamage(u, 8, 'Barrel');
}
function attack(attacker, defender) {
  const f = forecast(attacker, defender);
  if (rng() * 100 > f.hit) { say(attacker.name + ' misses ' + defender.name + ' (' + f.hit + '% hit, cover ' + f.cover + ')'); floatText(defender.x, defender.y, 'MISS', '#555'); }
  else {
    applyDamage(defender, f.dmg, attacker.name);
    if (attacker.role === 'Cannoneer') {
      for (const u of state.units.filter(u => u.hp > 0 && u.id !== defender.id && u.side !== attacker.side && Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1))
        applyDamage(u, 4, 'Splash');
    }
    if (attacker.role === 'Scout') { defender.marked = true; say(defender.name + ' is MARKED (+4 next hit)'); }
    if (attacker.role === 'Tidecaller') pushUnit(defender, 2);
    if (attacker.role === 'Volt Eel') {
      const other = alive('hero').find(h => h.id !== defender.id && dist(h, defender) <= 2);
      if (other) applyDamage(other, 3, 'Chain zap');
    }
    if (attacker.role === 'Tide Cultist') { defender.hexed = true; say(defender.name + ' hexed: -2 move'); }
  }
  if (defender.hp > 0 && f.counter > 0 && attacker.hp > 0) applyDamage(attacker, f.counter, defender.name + ' counter');
  attacker.acted = true;
}
function pushUnit(u, steps) {
  for (let i = 0; i < steps; i++) {
    const nx = u.x + 1;
    if (!inBounds(nx, u.y) || unitAt(nx, u.y) || terrainAt(nx, u.y).wall) { applyDamage(u, 3, 'Slam'); return; }
    u.x = nx;
  }
  say(u.name + ' pushed by the wave!');
}
function moveUnit(u, x, y) {
  u.x = x; u.y = y;
  const t = terrainAt(x, y);
  if (t.current) { const nx = x + t.current[0]; if (inBounds(nx, y) && !unitAt(nx, y)) { u.x = nx; say(u.name + ' carried by the tide current ➜'); } }
  if (t.shrine) { u.hp = Math.min(u.maxHp, u.hp + 5); say(u.name + ' healed +5 at the tide shrine ✦'); }
  beep(520, 0.06);
}
function useAbility(u, target) {
  if (u.role === 'Captain') { for (const a of alive('hero')) if (dist(a, u) <= 1) a.dmg += 2; say('Mara rallies: adjacent heroes +2 damage!'); }
  else if (u.role === 'Tidecaller' && target) { target.hp = Math.min(target.maxHp, target.hp + 8); say('Sef heals ' + target.name + ' +8'); }
  else if (u.role === 'Scout' && target) { target.marked = true; say('Pip marks ' + target.name); }
  else { say(u.name + ': ' + u.ability); }
  u.acted = true; beep(880, 0.09);
}
function enemyTurn() {
  state.phase = 'enemy'; say('— Enemy turn ' + state.turn + ' —');
  for (const e of alive('enemy')) {
    if (state.over) break;
    let targets = alive('hero').sort((a, b) => dist(e, a) - dist(e, b));
    if (!targets.length) break;
    let t = targets[0];
    if (dist(e, t) > e.range) {
      const tiles = reachableTiles(e).sort((a, b) => (Math.abs(a[0]-t.x)+Math.abs(a[1]-t.y)) - (Math.abs(b[0]-t.x)+Math.abs(b[1]-t.y)));
      if (tiles.length) { e.x = tiles[0][0]; e.y = tiles[0][1]; }
      t = alive('hero').sort((a, b) => dist(e, a) - dist(e, b))[0];
    }
    if (t && dist(e, t) <= e.range + (terrainAt(e.x, e.y).high ? 1 : 0)) attack(e, t);
    e.acted = true;
  }
  state.turn++;
  for (const h of alive('hero')) { h.acted = false; }
  for (const e of alive('enemy')) { e.acted = false; }
  state.phase = 'hero'; state.selected = alive('hero')[0] || null;
  say('— Your turn ' + state.turn + ': defeat Vexal, the Reef Tyrant —');
  checkEnd();
}
function checkEnd() {
  if (state.over) return;
  if (!alive('enemy').some(u => u.role === 'Reef Tyrant')) { state.over = 'VICTORY'; say('VICTORY! The harbour is free.'); }
  else if (!alive('hero').length) { state.over = 'DEFEAT'; say('DEFEAT — the tide takes the harbour.'); }
  else if (state.turn > 12) { state.over = 'DEFEAT'; say('DEFEAT — the tide rose on turn 12.'); }
}
function newGame() {
  nextId = 1;
  state.units = [...heroRoster(), ...enemyForce()];
  state.turn = 1; state.phase = 'hero'; state.over = null; state.log = []; state.floats = [];
  state.selected = state.units[0];
  say('Turn 1: click a hero, move on blue, strike on red. Kill Vexal before turn 12!');
}
