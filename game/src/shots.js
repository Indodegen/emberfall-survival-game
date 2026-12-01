// EMBERFALL — shots.js
// The four screenshot scenes behind ?shot=1..4. Each one starts from a fresh
// world and then sets the real state — clock, health, hunger, inventory,
// structures, wolves — so the frame is what the live game really looks like
// at that moment. No fake HUD: every bar and slot is live state.

import { DAY_SECONDS, CLEARING } from './config.js';
import { createWorld, addStructure, clockHours } from './world.js';
import { createPlayer } from './player.js';
import { createWolf } from './creatures.js';
import { SCREEN_PLAY } from './render.js';

function baseShot(game, day, clock, health, hunger) {
  const world = createWorld(20261130);
  game.world = world;
  game.screen = SCREEN_PLAY;
  game.staged = true;
  game.zoom = 1;
  game.craftOpen = false;
  game.ghost = null;
  game.playerScale = 1;
  game.wolves = [];
  game.floats = [];
  game.log = [];
  game.kills = 2;
  game.gathered = 14;
  game.built = 3;
  game.health = health;
  game.hunger = hunger;
  game.day = day;
  // world.time from day + clock: day 1 starts at 08:00.
  world.time = (day - 1) * DAY_SECONDS + (((clock - 8 + 24) % 24) / 24) * DAY_SECONDS;
  game.player = createPlayer(CLEARING.x, CLEARING.y + 120);
  game.inv = { wood: 12, stone: 8, berry: 6, mushroom: 4, axe: 1, spear: 1, wall: 2, fire: 1 };
  game.selected = 0;
  // A lived-in camp: shelter, a wall arc, and the starting fire already lit.
  addStructure(world, 'shelter', CLEARING.x - 150, CLEARING.y - 40, 0.4);
  addStructure(world, 'wall', CLEARING.x + 190, CLEARING.y + 150, 0.5);
  addStructure(world, 'wall', CLEARING.x - 40, CLEARING.y + 210, 0);
  addStructure(world, 'wall', CLEARING.x - 210, CLEARING.y + 140, -0.5);
  return world;
}

function placeWolf(game, x, y, day, big) {
  const w = createWolf(x, y, day);
  w.face = Math.atan2(game.player.y - y, game.player.x - x);
  w.big = !!big;
  w.howl = 0;
  game.wolves.push(w);
  return w;
}

// Move one berry bush next to the player so the gather scene reads at once.
function bushBesidePlayer(game, dx, dy) {
  const bush = game.world.nodes.find((n) => n.kind === 'bush');
  if (bush) { bush.x = game.player.x + dx; bush.y = game.player.y + dy; bush.hits = 2; }
}

export function stageShot(n, game) {
  if (n === 1) {
    // Cover: golden-hour evening, day 2, tight zoom, dense camp in the middle,
    // one BIG wolf on open ground right of the fire, facing the wanderer.
    const world = baseShot(game, 2, 16.92, 96, 88);
    game.zoom = 1.35;
    game.playerScale = 1.35; // cover: wanderer reads big next to the wolf
    game.player.x = CLEARING.x - 30;
    game.player.y = CLEARING.y + 110;
    game.player.face = 0.3;
    game.selected = 4; // axe in hand
    game.log = [
      'Dusk settles — the wolves will come soon.',
      'Gathered +6 wood from the pine tree.',
      'Built a Shelter — rest near the fire to heal faster.',
    ];
    placeWolf(game, CLEARING.x + 330, CLEARING.y + 130, 2, true);
    bushBesidePlayer(game, 150, 60);
  } else if (n === 2) {
    // Gather: bright midday, crafting menu open, berry gathering, one wolf
    // watching from the right treeline.
    const world = baseShot(game, 1, 11, 92, 85);
    game.craftOpen = true;
    game.player.x = CLEARING.x + 40;
    game.player.y = CLEARING.y + 120;
    game.player.face = 0.6;
    game.selected = 2; // berries
    game.log = [
      'Gathered +3 berry from the berry bush.',
      'The fire crackles — wolves fear its light.',
      'Press Q to craft. An axe doubles your gathering.',
    ];
    bushBesidePlayer(game, 120, 40);
    // Right side, below the crafting menu, fully on grass: the river bulges
    // left around y~500, so the wolf must sit well left of x~1000.
    placeWolf(game, CLEARING.x + 300, CLEARING.y + 300, 1, false);
  } else if (n === 3) {
    // Build: golden hour, a BIG ghost wall being placed, shelter + fire +
    // fence, a wolf watching from the right treeline.
    const world = baseShot(game, 2, 16.92, 90, 80);
    game.player.x = CLEARING.x - 60;
    game.player.y = CLEARING.y + 130;
    game.player.face = 0.15;
    game.selected = 6; // wall slot
    game.ghost = 'wall';
    game.log = [
      'Crafted a Wood Wall — select slot 7 and click to place it.',
      'The wall arc is almost closed. Dusk is coming.',
      'A wolf watches from the trees…',
    ];
    // Wolf on open grass right of the camp, fully inside the frame
    // (clear of the river that clipped it before).
    placeWolf(game, CLEARING.x + 350, CLEARING.y + 10, 2, false);
  } else if (n === 4) {
    // Night: 22:00, big fire glow, three wolves closing in with health bars,
    // moon out, spear selected, shelter and walls standing.
    const world = baseShot(game, 2, 22, 68, 42);
    game.player.x = CLEARING.x - 20;
    game.player.y = CLEARING.y + 120;
    game.player.face = 0.5;
    game.selected = 5; // spear in hand
    game.log = [
      'Night falls — the wolves are coming.',
      'Stay inside the firelight. The spear reaches further.',
      'A wolf bites you! (-12 health)',
    ];
    placeWolf(game, CLEARING.x + 260, CLEARING.y + 190, 2, false);
    placeWolf(game, CLEARING.x + 330, CLEARING.y + 40, 2, false);
    placeWolf(game, CLEARING.x + 180, CLEARING.y - 60, 2, false);
  } else {
    baseShot(game, 1, 11, 100, 100);
  }
  return { screen: SCREEN_PLAY };
}
