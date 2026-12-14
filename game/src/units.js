// Tidebound Command — roster, terrain and the harbour map.
// Bright daylight reef tactics: every rule is meant to be readable at a glance.
'use strict';
const COLS = 10, ROWS = 7, TILE = 56, OX = 20, OY = 70;
const TERRAIN = {
  '.': { name: 'Sand', move: 1, cover: 0, glyph: '' },
  'R': { name: 'Reef cover', move: 2, cover: 2, glyph: '🪸' },
  'H': { name: 'High dock', move: 1, cover: 0, high: true, glyph: '⬆' },
  '~': { name: 'Tide current', move: 1, cover: 0, current: [1, 0], glyph: '➜' },
  'B': { name: 'Powder barrel', move: 99, cover: 0, barrel: true, glyph: '🧨' },
  'S': { name: 'Tide shrine', move: 1, cover: 1, shrine: true, glyph: '✦' },
  '#': { name: 'Rock wall', move: 99, cover: 0, wall: true, glyph: '🪨' },
};
const MAP_ROWS = [
  '..R..~~.R.',
  '.H..#B...H',
  '....#..R..',
  '.R..S...B.',
  '....#..R..',
  '.H..#B...H',
  '..R..~~.R.',
];
function heroRoster() {
  return [
    makeUnit('Mara', 'Captain', 'hero', 1, 3, 26, 4, 1, 8, '#e63946', '🏴‍☠️', 'Rally: +2 dmg to adjacent allies'),
    makeUnit('Juno', 'Harpooner', 'hero', 0, 1, 20, 4, 3, 7, '#f77f00', '🎯', 'Pierce: harpoon hits through cover'),
    makeUnit('Sef', 'Tidecaller', 'hero', 0, 5, 18, 3, 2, 5, '#4361ee', '🌊', 'Wave: push enemy 2 tiles + heal ally'),
    makeUnit('Bram', 'Cannoneer', 'hero', 1, 5, 22, 3, 3, 9, '#7209b7', '💣', 'Splash: cannon bursts in a cross'),
    makeUnit('Pip', 'Scout', 'hero', 2, 2, 17, 6, 1, 6, '#06d6a0', '🦊', 'Mark: next hit on target +4 dmg'),
  ];
}
function enemyForce() {
  return [
    makeUnit('Vexal', 'Reef Tyrant', 'enemy', 9, 3, 38, 3, 2, 10, '#9d0208', '👑', 'Boss: summons a crab at half HP'),
    makeUnit('Krab', 'Reef Crab', 'enemy', 7, 1, 20, 3, 1, 7, '#d00000', '🦀', 'Armour: -2 damage taken'),
    makeUnit('Krab', 'Reef Crab', 'enemy', 7, 5, 20, 3, 1, 7, '#d00000', '🦀', 'Armour: -2 damage taken'),
    makeUnit('Eel', 'Volt Eel', 'enemy', 8, 2, 15, 5, 2, 6, '#6a040f', '⚡', 'Chain zap to a second hero'),
    makeUnit('Eel', 'Volt Eel', 'enemy', 8, 4, 15, 5, 2, 6, '#6a040f', '⚡', 'Chain zap to a second hero'),
    makeUnit('Cult', 'Tide Cultist', 'enemy', 9, 1, 16, 4, 3, 6, '#370617', '🔮', 'Hex: -2 move next turn'),
    makeUnit('Cult', 'Tide Cultist', 'enemy', 9, 5, 16, 4, 3, 6, '#370617', '🔮', 'Hex: -2 move next turn'),
  ];
}
let nextId = 1;
function makeUnit(name, role, side, x, y, hp, move, range, dmg, color, icon, ability) {
  return { id: nextId++, name, role, side, x, y, hp, maxHp: hp, move, range, dmg,
           color, icon, ability, acted: false, marked: false, hexed: false, summoned: false };
}
function terrainAt(x, y) { return TERRAIN[MAP_ROWS[y][x]]; }
function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
