// Tidebound Command — rendering, input, sound and screenshot presets.
'use strict';
const cv = document.getElementById('board');
const ctx = cv.getContext('2d');
let audioCtx = null;
function beep(freq, dur) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq; g.gain.value = 0.05;
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* sound is optional */ }
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function tileCenter(x, y) { return [OX + x * TILE + TILE / 2, OY + y * TILE + TILE / 2]; }
function drawHeader() {
  ctx.fillStyle = '#073b4c'; ctx.fillRect(0, 0, 1280, 64);
  ctx.fillStyle = '#ffd60a'; ctx.font = 'bold 30px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('🌊 TIDEBOUND COMMAND', 24, 40);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 17px Georgia';
  ctx.fillText('Objective: defeat Vexal, the Reef Tyrant', 470, 28);
  ctx.fillStyle = '#90e0ef'; ctx.font = '15px Georgia';
  ctx.fillText('Turn ' + state.turn + ' / 12   •   Heroes ' + alive('hero').length + '   •   Enemies ' + alive('enemy').length + (state.over ? '   •   ' + state.over : ''), 470, 50);
  // turn-order rail
  const order = [...state.units].filter(u => u.hp > 0).sort((a, b) => (a.side === b.side ? 0 : a.side === 'hero' ? -1 : 1));
  order.forEach((u, i) => {
    const x = 862 + i * 34;
    ctx.fillStyle = u.acted ? '#6c757d' : u.color; rr(x, 10, 29, 44, 6); ctx.fill();
    ctx.font = '16px serif'; ctx.textAlign = 'center'; ctx.fillText(u.icon, x + 14, 32);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px Georgia'; ctx.fillText(u.name.slice(0, 4), x + 14, 48);
    if (state.selected && u.id === state.selected.id) { ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3; rr(x, 10, 29, 44, 6); ctx.stroke(); }
  });
  ctx.textAlign = 'left';
}
const TILE_COLORS = { '.': '#f4e3b2', 'R': '#a7d8b8', 'H': '#e8b06a', '~': '#7fd4e8', 'B': '#f2c14e', 'S': '#d8c8f0', '#': '#8d99ae' };
function drawBoard() {
  ctx.fillStyle = '#fdf6e3'; ctx.fillRect(0, 64, 596, 416);
  const sel = state.selected;
  const moves = sel && !sel.acted && sel.side === 'hero' ? reachableTiles(sel) : [];
  const attacks = sel && !sel.acted && sel.side === 'hero' ? attackTiles(sel) : [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = OX + x * TILE, py = OY + y * TILE;
    ctx.fillStyle = TILE_COLORS[MAP_ROWS[y][x]]; rr(px + 1, py + 1, TILE - 2, TILE - 2, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(7,59,76,.25)'; ctx.lineWidth = 1; rr(px + 1, py + 1, TILE - 2, TILE - 2, 8); ctx.stroke();
    const g = terrainAt(x, y).glyph;
    if (g) { ctx.font = '20px serif'; ctx.textAlign = 'center'; ctx.fillText(g, px + TILE / 2, py + 24); }
    if ((x + y) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(px + 1, py + 1, TILE - 2, TILE - 2, 8); ctx.fill(); }
  }
  for (const [x, y] of moves) { ctx.fillStyle = 'rgba(38,120,255,.45)'; rr(OX + x * TILE + 4, OY + y * TILE + 4, TILE - 8, TILE - 8, 8); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(OX + x * TILE + TILE / 2, OY + y * TILE + TILE / 2, 5, 0, 7); ctx.fill(); }
  for (const [x, y] of attacks) {
    const foe = unitAt(x, y);
    if (foe && foe.side === 'enemy') { ctx.strokeStyle = '#e63946'; ctx.lineWidth = 4; rr(OX + x * TILE + 3, OY + y * TILE + 3, TILE - 6, TILE - 6, 8); ctx.stroke(); }
    else if (!moves.some(m => m[0] === x && m[1] === y)) { ctx.fillStyle = 'rgba(230,57,70,.20)'; rr(OX + x * TILE + 6, OY + y * TILE + 6, TILE - 12, TILE - 12, 8); ctx.fill(); }
  }
  ctx.textAlign = 'left';
}
function drawUnit(u) {
  const [cx, cy] = tileCenter(u.x, u.y);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(cx, cy + 20, 22, 7, 0, 0, 7); ctx.fill();
  ctx.fillStyle = u.acted && u.side === 'hero' ? '#adb5bd' : u.color;
  ctx.beginPath(); ctx.arc(cx, cy - 2, 24, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#ffffff' : '#370617'; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = '24px serif'; ctx.textAlign = 'center'; ctx.fillText(u.icon, cx, cy + 7);
  // name + HP bar, big enough to read in a shrunk contact sheet
  ctx.fillStyle = u.side === 'hero' ? '#073b4c' : '#9d0208'; rr(cx - 28, cy - 40, 56, 15, 4); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Georgia'; ctx.fillText(u.name + (u.marked ? ' ◎' : ''), cx, cy - 29);
  ctx.fillStyle = '#343a40'; rr(cx - 26, cy + 16, 52, 9, 3); ctx.fill();
  ctx.fillStyle = u.hp / u.maxHp > 0.35 ? '#2ec4b6' : '#e63946';
  rr(cx - 25, cy + 17, 50 * Math.max(0, u.hp) / u.maxHp, 7, 3); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 9px Georgia'; ctx.fillText(u.hp + '/' + u.maxHp, cx, cy + 24);
  ctx.textAlign = 'left';
}
function drawPanel() {
  ctx.fillStyle = '#073b4c'; ctx.fillRect(596, 64, 684, 416);
  const u = state.selected;
  ctx.fillStyle = '#ffd60a'; ctx.font = 'bold 21px Georgia';
  ctx.fillText(u ? u.icon + ' ' + u.name + ' — ' + u.role : 'Select a hero', 616, 96);
  if (u) {
    ctx.fillStyle = '#ffffff'; ctx.font = '16px Georgia';
    ctx.fillText('HP ' + u.hp + '/' + u.maxHp + '   Move ' + u.move + '   Range ' + u.range + '   Damage ' + u.dmg + (u.acted ? '   ✓ acted' : ''), 616, 122);
    ctx.fillStyle = '#90e0ef'; ctx.font = '15px Georgia';
    ctx.fillText('Ability: ' + u.ability, 616, 146);
    ctx.fillText('Standing on: ' + terrainAt(u.x, u.y).name + (terrainAt(u.x, u.y).cover ? ' (cover -' + terrainAt(u.x, u.y).cover + ' dmg)' : '') + (terrainAt(u.x, u.y).high ? ' (+1 range, +2 dmg)' : ''), 616, 168);
  }
  // forecast / hover card
  const hov = state.hover ? unitAt(state.hover[0], state.hover[1]) : null;
  ctx.fillStyle = '#0b556e'; rr(616, 182, 648, 86, 10); ctx.fill();
  ctx.fillStyle = '#ffd60a'; ctx.font = 'bold 16px Georgia'; ctx.fillText('⚔ COMBAT FORECAST', 632, 206);
  ctx.fillStyle = '#ffffff'; ctx.font = '15px Georgia';
  if (u && hov && hov.side === 'enemy' && dist(u, hov) <= u.range + (terrainAt(u.x, u.y).high ? 1 : 0)) {
    const f = forecast(u, hov);
    ctx.fillText(u.name + ' → ' + hov.name + ': ' + f.dmg + ' dmg, ' + f.hit + '% hit' + (f.cover ? ', reef cover -' + f.cover : '') + (f.kills ? ', LETHAL!' : ''), 632, 230);
    ctx.fillText(hov.name + ' counter: ' + (f.counter ? f.counter + ' dmg' : 'none (out of range)') + '   •   ' + hov.role + ': ' + hov.ability, 632, 252);
  } else if (hov) {
    ctx.fillText(hov.icon + ' ' + hov.name + ' (' + hov.role + ') HP ' + hov.hp + '/' + hov.maxHp + ' Move ' + hov.move + ' Range ' + hov.range + ' Dmg ' + hov.dmg, 632, 230);
    ctx.fillText(hov.ability, 632, 252);
  } else {
    ctx.fillText('Blue tiles = move • Red frame = enemy in range • Hover an enemy for damage, hit% and counter.', 632, 230);
    ctx.fillText('Reef 🪸 = cover • High dock ⬆ = +range/+dmg • Current ➜ pushes • Barrel 🧨 explodes • Shrine ✦ heals.', 632, 252);
  }
  // action buttons (drawn, clickable)
  const buttons = [['1 ⚔ Attack', 616], ['2 ✨ Ability', 776], ['3 ⏭ Wait', 936], ['SPACE ▶ End turn', 1096]];
  for (const [label, x] of buttons) {
    ctx.fillStyle = '#ffd60a'; rr(x, 282, label.length > 12 ? 168 : 150, 38, 9); ctx.fill();
    ctx.fillStyle = '#073b4c'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(label, x + (label.length > 12 ? 84 : 75), 306); ctx.textAlign = 'left';
  }
  ctx.fillStyle = '#90e0ef'; ctx.font = 'bold 14px Georgia'; ctx.fillText('BATTLE LOG', 616, 348);
  ctx.fillStyle = '#ffffff'; ctx.font = '14px Georgia';
  state.log.forEach((line, i) => ctx.fillText('• ' + line.slice(0, 78), 616, 370 + i * 20));
  if (state.over) {
    ctx.fillStyle = 'rgba(7,59,76,.88)'; rr(180, 180, 920, 120, 16); ctx.fill();
    ctx.fillStyle = '#ffd60a'; ctx.font = 'bold 52px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(state.over === 'VICTORY' ? '🏆 VICTORY!' : '🌊 DEFEAT', 640, 238);
    ctx.fillStyle = '#fff'; ctx.font = '18px Georgia';
    ctx.fillText('Press R to play again — a new tide, a new plan.', 640, 272); ctx.textAlign = 'left';
  }
}
function draw() {
  drawHeader(); drawBoard();
  for (const u of state.units.filter(u => u.hp > 0)) drawUnit(u);
  for (const f of state.floats) {
    const [cx, cy] = tileCenter(f.x, f.y);
    ctx.fillStyle = f.color; ctx.font = 'bold 22px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(f.text, cx, cy - 46 - f.t * 22); ctx.textAlign = 'left';
  }
  drawPanel();
}
function tileFromEvent(ev) {
  const r = cv.getBoundingClientRect();
  const mx = (ev.clientX - r.left) * 1280 / r.width, my = (ev.clientY - r.top) * 480 / r.height;
  return [Math.floor((mx - OX) / TILE), Math.floor((my - OY) / TILE), mx, my];
}
cv.addEventListener('mousemove', ev => { const [x, y] = tileFromEvent(ev); state.hover = inBounds(x, y) ? [x, y] : null; draw(); });
cv.addEventListener('click', ev => {
  const [x, y, mx, my] = tileFromEvent(ev);
  if (my > 282 && my < 320 && mx > 1096) { if (!state.over) enemyTurn(); draw(); return; }
  if (my > 282 && my < 320 && mx > 936 && mx < 1096 && state.selected) { state.selected.acted = true; nextHero(); draw(); return; }
  if (my > 282 && my < 320 && mx > 776 && mx < 936 && state.selected) { useAbility(state.selected, state.selected); nextHero(); draw(); return; }
  if (!inBounds(x, y) || state.over) return;
  const clicked = unitAt(x, y), sel = state.selected;
  if (clicked && clicked.side === 'hero' && !clicked.acted) { state.selected = clicked; draw(); return; }
  if (!sel || sel.acted) return;
  if (clicked && clicked.side === 'enemy' && dist(sel, clicked) <= sel.range + (terrainAt(sel.x, sel.y).high ? 1 : 0)) {
    attack(sel, clicked); beep(220, 0.12); nextHero(); draw(); return;
  }
  if (MAP_ROWS[y][x] === 'B' && dist(sel, { x, y }) <= sel.range) { explodeBarrel(x, y); sel.acted = true; nextHero(); draw(); return; }
  if (reachableTiles(sel).some(t => t[0] === x && t[1] === y)) { moveUnit(sel, x, y); draw(); }
});
function nextHero() {
  const ready = alive('hero').find(h => !h.acted);
  if (ready) state.selected = ready;
  else if (!state.over) { say('All heroes acted — press SPACE / End turn.'); }
}
document.addEventListener('keydown', ev => {
  if (ev.key === ' ') { ev.preventDefault(); if (!state.over) enemyTurn(); }
  else if (ev.key === 'Tab') { ev.preventDefault(); const r = alive('hero').filter(h => !h.acted); if (r.length) state.selected = r[(r.indexOf(state.selected) + 1) % r.length]; }
  else if (ev.key === '2' && state.selected) { useAbility(state.selected, state.selected); nextHero(); }
  else if (ev.key === '3' && state.selected) { state.selected.acted = true; nextHero(); }
  else if (ev.key.toLowerCase() === 'r') newGame();
  draw();
});
function applyShotPreset(name) {
  newGame();
  if (name === 'play') {
    const mara = state.units[0]; mara.x = 4; mara.y = 3;
    const juno = state.units[1]; juno.x = 5; juno.y = 2;
    state.units[5].hp = 24; state.units[6].hp = 11; state.units[6].marked = true;
    state.turn = 3; state.selected = juno; state.hover = [7, 1];
    say('Juno on the high dock: +1 range, harpoon pierces reef cover.');
    say('Pip marked the crab ◎ — next hit +4 damage.');
  } else if (name === 'boss') {
    state.units[0].x = 6; state.units[0].y = 3;
    state.units[3].x = 7; state.units[3].y = 3;
    state.units[4].x = 6; state.units[4].y = 2;
    state.units[5].hp = 17; state.units[0].hp = 19;
    state.turn = 6; state.selected = state.units[3]; state.hover = [9, 3];
    say('Vexal at half HP summons a crab — burst him down now!');
    say('Bram splash + barrel 🧨 can clear the eels together.');
  } else if (name === 'victory') {
    state.units.forEach(u => { if (u.side === 'enemy') u.hp = 0; });
    state.turn = 8; state.over = 'VICTORY'; state.selected = state.units[0];
    say('VICTORY in 8 turns — harbour free, heroes standing.');
  } else {
    state.selected = state.units[0]; state.hover = [9, 3];
  }
  draw();
}
const shot = new URLSearchParams(location.search).get('shot');
applyShotPreset(shot || 'cover');
setInterval(() => { state.floats.forEach(f => f.t += 0.08); state.floats = state.floats.filter(f => f.t < 1.6); if (state.floats.length) draw(); }, 90);
