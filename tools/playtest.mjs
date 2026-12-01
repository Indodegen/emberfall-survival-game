// EMBERFALL — tools/playtest.mjs
// Headless playtest over Firefox WebDriver BiDi (no dependencies). Drives
// the real game with real key/mouse input and checks 14 behaviours.
// Prints PASS/FAIL per check and exits non-zero on any failure.
// Usage: node tools/playtest.mjs

import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Bidi, serveGame, sleep } from './bidi.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME_DIR = join(ROOT, 'game');
const PORT = 8124;
const BIDI_PORT = 9331;

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const { server, url } = await serveGame(GAME_DIR, PORT);
const bidi = new Bidi(BIDI_PORT, join(ROOT, '.local', 'ff-playtest-profile'));
try {
  await bidi.launch();
  await bidi.navigate(`${url}/`);
  await sleep(2000);

  const G = (expr) => bidi.eval(`window.__emberfall.game.${expr}`);
  const E = (expr) => bidi.eval(expr);

  // 1. Game boots, title screen shows.
  check('1 boot + title screen', (await E(`!!window.__emberfall && window.__emberfall.game.screen === 'title'`)) === true);

  // 2. Enter starts the game.
  await bidi.tapKey('Enter');
  await sleep(400);
  check('2 start game', (await G(`screen`)) === 'play');

  // 3. Movement: hold W, player moves up.
  const y0 = await G(`player.y`);
  await bidi.holdKey('w', 900);
  const y1 = await G(`player.y`);
  check('3 movement (W)', y1 < y0 - 30, `y ${Math.round(y0)} -> ${Math.round(y1)}`);

  // 4. Gather with E next to a tree.
  await E(`(() => { const g = window.__emberfall.game; const n = g.world.nodes.find(n => n.kind === 'tree' && n.hits > 0); g.player.x = n.x + 50; g.player.y = n.y; })()`);
  const wood0 = await G(`inv.wood`);
  await bidi.tapKey('e');
  await sleep(300);
  const wood1 = await G(`inv.wood`);
  check('4 gather wood (E)', wood1 > wood0, `wood ${wood0} -> ${wood1}`);

  // 5. Craft an axe: give resources, open Q, press 1.
  await E(`(() => { const g = window.__emberfall.game; g.inv.wood = 10; g.inv.stone = 10; })()`);
  await bidi.tapKey('q');
  await sleep(200);
  check('5a craft menu opens', (await G(`craftOpen`)) === true);
  await bidi.tapKey('1');
  await sleep(200);
  check('5b craft axe', (await G(`inv.axe`)) === 1, `axe=${await G('inv.axe')}`);
  await bidi.tapKey('q');
  await sleep(150);

  // 6. Craft a campfire kit (recipe 3) and place it with slot 8 + click.
  await E(`(() => { const g = window.__emberfall.game; g.inv.wood = 10; g.inv.stone = 10; })()`);
  await bidi.tapKey('q');
  await sleep(150);
  await bidi.tapKey('3');
  await sleep(200);
  const fires0 = await E(`window.__emberfall.game.world.structures.filter(s => s.type === 'fire').length`);
  await bidi.tapKey('q');
  await sleep(150);
  await bidi.tapKey('8');
  await sleep(150);
  check('6a campfire kit crafted', (await G(`inv.fire`)) === 1);
  await bidi.click(640, 300); // aim up, place the ghost fire
  await sleep(300);
  const fires1 = await E(`window.__emberfall.game.world.structures.filter(s => s.type === 'fire').length`);
  check('6b place campfire', fires1 === fires0 + 1, `fires ${fires0} -> ${fires1}`);

  // 7. Eat a berry with F.
  await E(`(() => { const g = window.__emberfall.game; g.inv.berry = 3; g.hunger = 50; })()`);
  await bidi.tapKey('f');
  await sleep(200);
  const hunger = await G(`hunger`);
  check('7 eat berry (F)', hunger > 50, `hunger -> ${Math.round(hunger)}`);

  // 8. Night spawns wolves.
  await E(`(() => { const g = window.__emberfall.game; g.world.time = 82.5; g.spawnTimer = 0.1; })()`); // 19:00
  await sleep(7000);
  const wolves = await G(`wolves.length`);
  check('8 night spawns wolves', wolves >= 1, `wolves=${wolves}`);

  // 9. Dawn clears the wolves (they flee).
  await E(`(() => { const g = window.__emberfall.game; g.world.time = 345; })()`); // day 2, 06:00
  await sleep(3000);
  const wolvesAfter = await G(`wolves.length`);
  const fleeing = await E(`window.__emberfall.game.wolves.every(w => w.fleeing)`);
  check('9 dawn clears wolves', wolvesAfter === 0 || fleeing === true, `wolves=${wolvesAfter} fleeing=${fleeing}`);

  // 10. Win at dawn of day 4.
  await E(`(() => { const g = window.__emberfall.game; g.world.time = ${(3 + 22 / 24) * 180 - 0.4}; g.health = 80; g.hunger = 80; })()`);
  await sleep(1500);
  check('10 win at dawn day 4', (await G(`screen`)) === 'win', `screen=${await G('screen')}`);

  // 11. Restart with R, then lose by health 0.
  await bidi.tapKey('r');
  await sleep(400);
  check('11a restart (R)', (await G(`screen`)) === 'play');
  await E(`(() => { const g = window.__emberfall.game; g.health = 1; g.hunger = 0; })()`);
  await sleep(2500);
  check('11b lose at health 0', (await G(`screen`)) === 'over', `screen=${await G('screen')}`);

  // 12. No console errors.
  const errors = bidi.consoleErrors();
  check('12 zero console errors', errors.length === 0, `errors=${errors.length}`);
  for (const e of errors) console.log('  ERROR:', JSON.stringify(e.params).slice(0, 300));

  // 13. No external requests.
  const external = bidi.externalRequests(url);
  check('13 zero external requests', external.length === 0, `external=${external.length}`);
  for (const e of external) console.log('  EXTERNAL:', e.params.request.url);

  // 14. HUD state is real: health/hunger/inventory/day all present and numeric.
  const hudOk = await E(`(() => { const g = window.__emberfall.game; return Number.isFinite(g.health) && Number.isFinite(g.hunger) && typeof g.inv.wood === 'number' && g.day >= 1; })()`);
  check('14 HUD state live', hudOk === true);
} finally {
  await bidi.close();
  server.close();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\nplaytest: ${results.length - failed}/${results.length} passed`);
if (failed > 0) process.exitCode = 1;
