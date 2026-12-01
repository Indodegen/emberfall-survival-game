// EMBERFALL — main.js
// The game itself: state, the loop, and every rule that ties the modules
// together — day/night survival, hunger, wolves, crafting, win and loss.
// ?shot=1..4 stages a screenshot scene instead of starting a fresh game.

import { VIEW_W, VIEW_H, DAY_SECONDS, NIGHT_START, NIGHT_END, HUNGER_DAY, HUNGER_NIGHT, STARVE_HP, FIRE_REGEN, SLOTS, RECIPES, WORLD_W, WORLD_H, CLEARING } from './config.js';
import { clamp } from './random.js';
import { createWorld, clockHours, dayNumber, isNight, nearestNode, nodeYield, nodeLabel, litFires } from './world.js';
import { createPlayer, updatePlayer, startSwing, resolveSwing, eatFood, spawnFloat } from './player.js';
import { createWolf, spawnWolf, updateWolf, pruneWolves, wolvesWanted } from './creatures.js';
import { canCraft, craft, placeSelected, nearFire, restBonus } from './crafting.js';
import { drawWorld, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_WIN, SCREEN_OVER, cameraFor } from './render.js';
import { drawHud, drawTitle, drawPause, drawWin, drawOver } from './hud.js';
import { createInput, attachInput } from './input.js';
import { createAudio, unlockAudio, sfx, updateAmbience } from './audio.js';
import { stageShot } from './shots.js';

const WIN_AT_SECONDS = (3 + 22 / 24) * DAY_SECONDS; // dawn of day 4
const SEED = 20261130;

export function createGame() {
  const world = createWorld(SEED);
  return {
    world,
    screen: SCREEN_TITLE,
    day: 1,
    health: 100,
    hunger: 100,
    inv: { wood: 0, stone: 0, berry: 2, mushroom: 0, axe: 0, spear: 0, wall: 0, fire: 0 },
    selected: 0,
    player: createPlayer(CLEARING.x, CLEARING.y + 120),
    wolves: [],
    floats: [],
    log: ['You wake in the ember forest. Gather wood and stone before dark.'],
    craftOpen: false,
    ghost: null,
    zoom: 1,
    shake: 0,
    kills: 0,
    gathered: 0,
    built: 0,
    spawnTimer: 4,
    staged: false,
    won: false,
    over: false,
    audio: createAudio(),
  };
}

export function selectedSlot(game) {
  return SLOTS[game.selected].key;
}
export function log(game, line) {
  game.log.push(line);
  if (game.log.length > 8) game.log.shift();
}

// ---- one simulation tick; pure enough for the playtest to drive it ----
export function stepGame(game, input, dt) {
  if (game.screen !== SCREEN_PLAY) return;
  const world = game.world;
  const p = game.player;

  // Aim: mouse position in screen space -> world angle from the player.
  const cam = cameraFor(game);
  const px = (p.x - cam.x) * cam.zoom;
  const py = (p.y - cam.y) * cam.zoom;
  input.aimAngle = Math.atan2(input.aimY - py, input.aimX - px);

  // Click: swing, or place a ghost wall/fire, or use the craft menu.
  if (input.clicked) {
    input.clicked = false;
    if (game.craftOpen) {
      const hit = craftMenuHit(input.clickX, input.clickY);
      if (hit >= 0) {
        const msg = craft(game, RECIPES[hit].id);
        log(game, msg);
        if (msg.startsWith('Crafted') || msg.startsWith('Built')) sfx.craft(game.audio);
      }
    } else if (game.ghost) {
      const msg = placeSelected(game);
      if (msg) { log(game, msg); if (msg.startsWith('Placed') || msg.startsWith('Lit')) sfx.craft(game.audio); }
      updateGhost(game);
    } else {
      if (startSwing(p)) {
        const out = resolveSwing(game, p);
        if (out.hitWolf) sfx.hit(game.audio);
        else if (out.gathered) { sfx.chop(game.audio); }
        if (out.log) log(game, out.log);
        if (out.hitWolf && out.hitWolf.hp <= 0) sfx.howl(game.audio);
      }
    }
  }

  updatePlayer(p, input, dt, world);
  world.time += dt;
  game.day = dayNumber(world);

  // Hunger drains all day, faster at night; starving hurts.
  const night = isNight(world);
  game.hunger = clamp(game.hunger - (night ? HUNGER_NIGHT : HUNGER_DAY) * dt, 0, 100);
  if (game.hunger <= 0) game.health -= STARVE_HP * dt;
  // Resting by a lit fire heals while fed; a shelter heals faster still.
  if (nearFire(game) && game.hunger > 50 && game.health < 100) {
    game.health = clamp(game.health + FIRE_REGEN * restBonus(game) * dt, 0, 100);
  }

  // Wolves: spawn after dark, flee at dawn.
  const hour = clockHours(world);
  if (night) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0 && game.wolves.length < wolvesWanted(game.day)) {
      game.spawnTimer = 5 + Math.random() * 4;
      const w = spawnWolf(game);
      log(game, 'A wolf howls from the treeline…');
      sfx.howl(game.audio);
    }
  } else if (hour >= NIGHT_END && hour < 8) {
    for (const w of game.wolves) w.fleeing = true;
    if (game.wolves.length > 0) log(game, 'Dawn breaks — the wolves melt into the trees.');
  }
  for (const w of [...game.wolves]) {
    const msg = updateWolf(game, w, dt);
    if (msg) { log(game, msg); if (msg.includes('bites')) sfx.bite(game.audio); }
  }
  pruneWolves(game);

  // Ambient particles: embers over fires, leaves by day, fireflies + fog by night.
  spawnAmbient(game, dt, night);
  updateParticles(game, dt);
  for (const f of game.floats) { f.y -= 34 * dt; f.life -= dt; }
  game.floats = game.floats.filter((f) => f.life > 0);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 26);

  // Win: dawn of day 4. Lose: health hits zero.
  if (!game.won && world.time >= WIN_AT_SECONDS) {
    game.won = true;
    game.screen = SCREEN_WIN;
    sfx.win(game.audio);
    log(game, 'Dawn of Day 4 — you survived the Long Night!');
  }
  if (!game.over && game.health <= 0) {
    game.health = 0;
    game.over = true;
    game.screen = SCREEN_OVER;
    sfx.lose(game.audio);
  }
  updateAmbience(game.audio, game, dt);
}

function spawnAmbient(game, dt, night) {
  const world = game.world;
  // Embers above every lit fire.
  for (const s of litFires(world)) {
    if (Math.random() < dt * 14) {
      world.particles.push({
        kind: 'ember', x: s.x + (Math.random() - 0.5) * 22, y: s.y - 14,
        vx: (Math.random() - 0.5) * 12, vy: -34 - Math.random() * 40,
        life: 0.9 + Math.random() * 0.7, max: 1.6,
        size: 1.5 + Math.random() * 2.5, color: Math.random() < 0.5 ? '#ffb52e' : '#ff7a2e',
      });
    }
  }
  // Drifting leaves by day.
  if (!night && Math.random() < dt * 3) {
    const cam = cameraFor(game);
    world.particles.push({
      kind: 'leaf',
      x: cam.x + Math.random() * (VIEW_W / cam.zoom), y: cam.y - 10,
      vx: -14 - Math.random() * 20, vy: 22 + Math.random() * 18,
      life: 6, max: 6, size: 3 + Math.random() * 3,
      color: ['#c9a35a', '#a8c66a', '#d8b25c'][Math.floor(Math.random() * 3)],
      rot: Math.random() * 6,
    });
  }
  // Fireflies + fog after dark.
  if (night) {
    if (world.fireflies.length < 26 && Math.random() < dt * 4) {
      const cam = cameraFor(game);
      world.fireflies.push({
        x: cam.x + Math.random() * (VIEW_W / cam.zoom),
        y: cam.y + Math.random() * (VIEW_H / cam.zoom),
        seed: Math.random() * 10,
      });
    }
    for (const f of world.fireflies) {
      f.x += Math.sin(world.time * 0.7 + f.seed) * 12 * dt;
      f.y += Math.cos(world.time * 0.5 + f.seed) * 9 * dt;
      if (Math.random() < dt * 0.2) world.particles.push({ kind: 'firefly', x: f.x, y: f.y, life: 0.4, max: 0.4, size: 3, seed: f.seed });
    }
    if (Math.random() < dt * 0.8) {
      const cam = cameraFor(game);
      world.particles.push({
        kind: 'fog',
        x: cam.x + Math.random() * (VIEW_W / cam.zoom), y: cam.y + Math.random() * (VIEW_H / cam.zoom),
        vx: 8, vy: 0, life: 5, max: 5, size: 40 + Math.random() * 40,
      });
    }
  }
}

function updateParticles(game, dt) {
  const ps = game.world.particles;
  for (const pt of ps) {
    pt.x += (pt.vx || 0) * dt;
    pt.y += (pt.vy || 0) * dt;
    pt.life -= dt;
    if (pt.kind === 'leaf') pt.rot = (pt.rot || 0) + dt * 2;
  }
  game.world.particles = ps.filter((pt) => pt.life > 0);
  if (game.world.particles.length > 420) game.world.particles.splice(0, game.world.particles.length - 420);
}

function updateGhost(game) {
  const slot = selectedSlot(game);
  game.ghost = (slot === 'wall' && game.inv.wall > 0) || (slot === 'fire' && game.inv.fire > 0) ? slot : null;
}

// Craft menu hit-test: must match hud.js drawCraftMenu layout exactly.
export function craftMenuHit(mx, my) {
  const w = 430;
  const h = 34 + RECIPES.length * 52 + 30;
  const x = VIEW_W - w - 18;
  const y = 84;
  if (mx < x || mx > x + w || my < y || my > y + h) return -1;
  for (let i = 0; i < RECIPES.length; i += 1) {
    const ry = y + 40 + i * 52;
    if (my >= ry && my <= ry + 46) return i;
  }
  return -1;
}

// Gather with E: one hit on the nearest node in reach.
function gatherKey(game) {
  const p = game.player;
  if (p.gatherCd > 0) return;
  const node = nearestNode(game.world, p.x, p.y, 118);
  if (!node) { log(game, 'Nothing to gather here — move closer to a tree, rock or bush.'); return; }
  p.gatherCd = 0.34;
  p.swing = 0.32;
  node.hits -= 1;
  const gain = nodeYield(node.kind, game.inv.axe > 0);
  for (const k of Object.keys(gain)) game.inv[k] = (game.inv[k] || 0) + gain[k];
  game.gathered += 1;
  const bits = Object.entries(gain).map(([k, v]) => `+${v} ${k}`).join(', ');
  spawnFloat(game, node.x, node.y - node.size - 8, bits, '#ffe9a8');
  log(game, node.hits > 0 ? `Gathered ${bits} from the ${nodeLabel(node.kind)}.` : `The ${nodeLabel(node.kind)} is spent. ${bits}.`);
  sfx.chop(game.audio);
}

// ---- boot ----

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const game = createGame();
  const input = createInput();

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    stageShot(Number(shot), game);
  }

  attachInput(input, canvas, {
    onKey: (code, down) => {
      if (!down) return;
      unlockAudio(game.audio);
      if ((code === 'Enter' || code === 'NumpadEnter') && game.screen === SCREEN_TITLE) { game.screen = SCREEN_PLAY; return; }
      if (code === 'KeyR' && (game.screen === SCREEN_WIN || game.screen === SCREEN_OVER)) {
        const fresh = createGame();
        Object.assign(game, fresh);
        game.screen = SCREEN_PLAY;
        return;
      }
      if (code === 'KeyP' && (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSE)) {
        game.screen = game.screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
        return;
      }
      if (game.screen !== SCREEN_PLAY) return;
      if (code === 'KeyE') gatherKey(game);
      if (code === 'KeyF') {
        const msg = game.inv.berry > 0 ? eatFood(game, 'berry') : game.inv.mushroom > 0 ? eatFood(game, 'mushroom') : null;
        if (msg) { log(game, msg); sfx.eat(game.audio); }
        else log(game, 'Nothing to eat — gather berries first.');
      }
      if (code === 'KeyQ') { game.craftOpen = !game.craftOpen; return; }
      if (game.craftOpen && /^Digit[1-5]$/.test(code)) {
        const msg = craft(game, RECIPES[Number(code.slice(5)) - 1].id);
        log(game, msg);
        if (msg.startsWith('Crafted') || msg.startsWith('Built')) sfx.craft(game.audio);
        return;
      }
      if (!game.craftOpen && /^Digit[1-8]$/.test(code)) {
        game.selected = Number(code.slice(5)) - 1;
        updateGhost(game);
      }
    },
    onClick: (x, y) => {
      unlockAudio(game.audio);
      if (game.screen === SCREEN_TITLE) { game.screen = SCREEN_PLAY; return; }
      if (game.screen === SCREEN_PAUSE) { game.screen = SCREEN_PLAY; }
    },
  });

  // Keep the ghost preview in sync when the selection changes by click.
  const origSelect = (i) => { game.selected = i; updateGhost(game); };
  game.selectSlot = origSelect;

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!game.staged) stepGame(game, input, dt);
    drawWorld(ctx, game);
    if (game.screen === SCREEN_TITLE) drawTitle(ctx, game);
    else {
      drawHud(ctx, game);
      if (game.screen === SCREEN_PAUSE) drawPause(ctx, game);
      else if (game.screen === SCREEN_WIN) drawWin(ctx, game);
      else if (game.screen === SCREEN_OVER) drawOver(ctx, game);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Hooks for the headless playtest: drive the real loop from outside.
  window.__emberfall = {
    game,
    input,
    step: (dt) => stepGame(game, input, dt),
    newGame: () => { const f = createGame(); Object.assign(game, f); game.screen = SCREEN_PLAY; },
    stage: (n) => stageShot(n, game),
  };
}

if (typeof document !== 'undefined') boot();
