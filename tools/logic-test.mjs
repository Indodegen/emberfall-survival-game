// Node-only logic test for EMBERFALL (no browser, no DOM).
// Drives createGame/stepGame directly: movement, gather, craft, eat,
// night wolf spawn, dawn clear, win, lose. Exits non-zero on any failure.
import { createGame, stepGame, selectedSlot } from '../game/src/main.js';
import { stageShot } from '../game/src/shots.js';
import { clockHours, dayNumber } from '../game/src/world.js';
import { craft } from '../game/src/crafting.js';

const results = [];
function check(name, ok, detail) {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}
function input() {
  return { up: false, down: false, left: false, right: false, dodge: false, aimX: 640, aimY: 200, aimAngle: -Math.PI / 2, clicked: false, clickX: 0, clickY: 0 };
}

const g = createGame();
g.screen = 'play';
const inp = input();

// 1. movement
const y0 = g.player.y;
inp.up = true;
for (let i = 0; i < 60; i += 1) stepGame(g, inp, 1 / 60);
inp.up = false;
check('movement W', g.player.y < y0 - 100, `y ${Math.round(y0)} -> ${Math.round(g.player.y)}`);

// 2. gather with E-equivalent: teleport next to a tree and swing-click
const tree = g.world.nodes.find((n) => n.kind === 'tree' && n.hits > 0);
g.player.x = tree.x + 50; g.player.y = tree.y;
g.player.face = Math.PI; // face the tree (tree is to the left)
inp.aimX = 100; inp.aimY = 360;
const wood0 = g.inv.wood;
inp.clicked = true; inp.clickX = 100; inp.clickY = 360;
stepGame(g, inp, 1 / 60);
check('gather wood by click', g.inv.wood > wood0, `wood ${wood0} -> ${g.inv.wood}`);

// 3. craft axe
g.inv.wood = 10; g.inv.stone = 10;
check('craft axe', craft(g, 'axe').startsWith('Crafted') && g.inv.axe === 1);
check('craft spear', craft(g, 'spear').startsWith('Crafted') && g.inv.spear === 1);

// 4. craft + place campfire
const fires0 = g.world.structures.filter((s) => s.type === 'fire').length;
g.inv.wood = 10; g.inv.stone = 10;
check('craft fire kit', craft(g, 'fire').startsWith('Crafted') && g.inv.fire === 1);
g.selected = 7; // slot 8 = fire
g.ghost = 'fire'; // Digit8 sets this in the real key handler
g.player.face = -Math.PI / 2;
inp.clicked = true;
stepGame(g, inp, 1 / 60);
const fires1 = g.world.structures.filter((s) => s.type === 'fire').length;
check('place campfire', fires1 === fires0 + 1, `fires ${fires0} -> ${fires1}`);

// 5. craft wall + shelter
g.inv.wood = 20; g.inv.stone = 10;
check('craft wall kit', craft(g, 'wall').startsWith('Crafted') && g.inv.wall === 1);
check('build shelter', craft(g, 'shelter').startsWith('Built'));

// 6. eat
g.inv.berry = 3; g.hunger = 50;
const { eatFood } = await import('../game/src/player.js');
const msg = eatFood(g, 'berry');
check('eat berry', msg !== null && g.hunger > 50, `hunger -> ${Math.round(g.hunger)}`);

// 7. night spawns wolves
g.world.time = 82.5; // 19:00 day 1
g.spawnTimer = 0.05;
for (let i = 0; i < 60 * 12; i += 1) stepGame(g, inp, 1 / 60);
check('night spawns wolves', g.wolves.length >= 1, `wolves=${g.wolves.length} clock=${clockHours(g.world).toFixed(2)}`);

// 8. wolf bites when close
const w0 = g.wolves[0];
w0.x = g.player.x + 40; w0.y = g.player.y;
g.health = 90;
for (let i = 0; i < 60 * 2; i += 1) stepGame(g, inp, 1 / 60);
check('wolf bites', g.health < 90, `health -> ${Math.round(g.health)}`);

// 9. dawn clears wolves (they flee and despawn once 900px away, ~5s at run speed)
g.world.time = 345; // day 2 06:00
for (let i = 0; i < 60 * 6; i += 1) stepGame(g, inp, 1 / 60);
check('dawn clears wolves', g.wolves.length === 0, `wolves=${g.wolves.length}`);

// 10. win at dawn day 4
g.world.time = (3 + 22 / 24) * 180 - 0.2;
g.health = 80; g.hunger = 80;
for (let i = 0; i < 60; i += 1) stepGame(g, inp, 1 / 60);
check('win at dawn day 4', g.screen === 'win', `screen=${g.screen}`);

// 11. restart + lose
const fresh = createGame();
Object.assign(g, fresh);
g.screen = 'play';
g.health = 1; g.hunger = 0;
for (let i = 0; i < 60 * 3; i += 1) stepGame(g, inp, 1 / 60);
check('lose at health 0', g.screen === 'over', `screen=${g.screen}`);

// 12. hunger drains faster at night than day
const g2 = createGame();
g2.screen = 'play';
g2.world.time = 0; // 08:00 day
const h0 = g2.hunger;
for (let i = 0; i < 600; i += 1) stepGame(g2, input(), 1 / 60);
const dayDrain = h0 - g2.hunger;
g2.world.time = 82.5; // 19:00
const h1 = g2.hunger;
for (let i = 0; i < 600; i += 1) stepGame(g2, input(), 1 / 60);
const nightDrain = h1 - g2.hunger;
check('hunger drains faster at night', nightDrain > dayDrain, `day ${dayDrain.toFixed(1)} vs night ${nightDrain.toFixed(1)} /10s`);

// 13-16. staged shots carry the right live state
for (const n of [1, 2, 3, 4]) {
  const gs = createGame();
  stageShot(n, gs);
  const ok = gs.screen === 'play' && gs.health > 0 && gs.hunger > 0
    && gs.wolves.length >= 1 && gs.inv.wood > 0 && gs.inv.axe === 1
    && gs.world.structures.some((s) => s.type === 'shelter')
    && gs.world.structures.some((s) => s.type === 'fire');
  check(`shot ${n} staged state`, ok,
    `day=${dayNumber(gs.world)} clock=${clockHours(gs.world).toFixed(2)} hp=${gs.health} hu=${gs.hunger} wolves=${gs.wolves.length} zoom=${gs.zoom} craft=${gs.craftOpen} ghost=${gs.ghost}`);
}
check('shot 1 is golden hour', Math.abs(clockHours((() => { const gs = createGame(); stageShot(1, gs); return gs.world; })()) - 16.92) < 0.01);
check('shot 4 is night', (() => { const gs = createGame(); stageShot(4, gs); return clockHours(gs.world) === 22; })());

const failed = results.filter((r) => !r).length;
console.log(`\nlogic test: ${results.length - failed}/${results.length} passed`);
if (failed > 0) process.exitCode = 1;
