// EMBERFALL — player.js
// The hooded wanderer: movement, dodge roll, axe/spear swing, gathering,
// eating and the little floating pickups that make every hit read instantly.

import {
  PLAYER_SPEED, PLAYER_RADIUS, DODGE_SPEED, DODGE_TIME, DODGE_COOLDOWN,
  SWING_TIME, SWING_RANGE, SWING_ARC, GATHER_COOLDOWN, WORLD_W, WORLD_H,
  EAT_BERRY_HUNGER, EAT_BERRY_HEALTH, EAT_MUSHROOM_HUNGER, EAT_MUSHROOM_HEALTH,
} from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { nearestNode, nodeYield, nodeLabel } from './world.js';

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    face: -Math.PI / 2, // aim direction (radians), follows the mouse
    moveAngle: 0,
    moving: false,
    swing: 0, // swing timer, >0 while the axe/spear is mid-swing
    swingHitDone: false,
    gatherCd: 0,
    dodgeTime: 0,
    dodgeCd: 0,
    dodgeAngle: 0,
    stepPhase: 0, // walk bob
    hurtFlash: 0,
  };
}

// Move with WASD/arrows, dodge with Space. Returns nothing; mutates player.
export function updatePlayer(player, input, dt, world) {
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my) || 1;
  mx /= len;
  my /= len;
  player.moving = mx !== 0 || my !== 0;

  if (player.dodgeCd > 0) player.dodgeCd -= dt;
  if (player.swing > 0) player.swing -= dt;
  if (player.gatherCd > 0) player.gatherCd -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;

  if (input.dodge && player.dodgeCd <= 0 && player.dodgeTime <= 0 && player.moving) {
    player.dodgeTime = DODGE_TIME;
    player.dodgeCd = DODGE_COOLDOWN;
    player.dodgeAngle = Math.atan2(my, mx);
    input.dodge = false; // consume the press
  }

  let speed = PLAYER_SPEED;
  if (player.dodgeTime > 0) {
    player.dodgeTime -= dt;
    speed = DODGE_SPEED;
    mx = Math.cos(player.dodgeAngle);
    my = Math.sin(player.dodgeAngle);
  }
  player.vx = mx * speed;
  player.vy = my * speed;
  player.x = clamp(player.x + player.vx * dt, 40, WORLD_W - 40);
  player.y = clamp(player.y + player.vy * dt, 40, WORLD_H - 40);
  if (player.moving) {
    player.moveAngle = Math.atan2(my, mx);
    player.stepPhase += dt * 11;
  }
  // Face the mouse while idle or swinging; face movement while dodging.
  if (player.dodgeTime <= 0) player.face = input.aimAngle;
  else player.face = player.dodgeAngle;
}

// Start a swing (mouse click). The hit itself lands in resolveSwing, below.
export function startSwing(player) {
  if (player.swing > 0 || player.gatherCd > 0) return false;
  player.swing = SWING_TIME;
  player.swingHitDone = false;
  player.gatherCd = GATHER_COOLDOWN;
  return true;
}

// At the middle of the swing, hit one wolf in the arc and/or gather one node.
// Returns { hitWolf, gathered, log } for the HUD log and sounds.
export function resolveSwing(game, player) {
  const out = { hitWolf: null, gathered: null, log: null };
  if (player.swingHitDone) return out;
  player.swingHitDone = true;
  const hasAxe = game.inv.axe > 0;
  const hasSpear = game.inv.spear > 0;
  const reach = SWING_RANGE + (hasSpear ? 34 : 0);
  const dmg = hasSpear ? 22 : hasAxe ? 14 : 9;

  // Wolves first: the closest wolf inside the swing arc takes the hit.
  let bestWolf = null;
  let bestD = reach + 30;
  for (const w of game.wolves) {
    if (w.hp <= 0) continue;
    const d = dist(player.x, player.y, w.x, w.y);
    if (d > bestD) continue;
    let da = Math.abs(angleTo(player.x, player.y, w.x, w.y) - player.face);
    if (da > Math.PI) da = Math.PI * 2 - da;
    if (da < SWING_ARC) { bestWolf = w; bestD = d; }
  }
  if (bestWolf) {
    bestWolf.hp -= dmg;
    bestWolf.hitFlash = 0.25;
    bestWolf.fleeing = bestWolf.hp <= 13;
    bestWolf.x += Math.cos(angleTo(player.x, player.y, bestWolf.x, bestWolf.y)) * 26;
    bestWolf.y += Math.sin(angleTo(player.x, player.y, bestWolf.x, bestWolf.y)) * 26;
    out.hitWolf = bestWolf;
    if (bestWolf.hp <= 0) {
      game.kills += 1;
      out.log = 'Wolf driven off — it will not return tonight.';
      game.inv.berry += 0; // no loot: the win is the safety itself
    } else {
      out.log = 'You strike the wolf — it yelps and backs off.';
    }
    spawnFloat(game, bestWolf.x, bestWolf.y - 30, `-${dmg}`, '#ffd76a');
    return out;
  }

  // Otherwise gather the nearest node inside reach.
  const node = nearestNode(game.world, player.x, player.y, reach + 26);
  if (node) {
    node.hits -= 1;
    const gain = nodeYield(node.kind, hasAxe);
    for (const k of Object.keys(gain)) game.inv[k] = (game.inv[k] || 0) + gain[k];
    game.gathered += 1;
    const bits = Object.entries(gain).map(([k, v]) => `+${v} ${k}`).join(', ');
    spawnFloat(game, node.x, node.y - node.size - 8, bits, '#ffe9a8');
    spawnBurst(game, node.x, node.y, node.kind);
    out.gathered = { node, gain };
    out.log = node.hits > 0
      ? `Gathered ${bits} from the ${nodeLabel(node.kind)}.`
      : `The ${nodeLabel(node.kind)} is spent. ${bits}.`;
    return out;
  }
  return out;
}

export function eatFood(game, kind) {
  if (kind === 'berry' && game.inv.berry > 0) {
    game.inv.berry -= 1;
    game.hunger = Math.min(100, game.hunger + EAT_BERRY_HUNGER);
    game.health = Math.min(100, game.health + EAT_BERRY_HEALTH);
    spawnFloat(game, game.player.x, game.player.y - 46, '+berry', '#ff7d9c');
    return 'Ate a berry — sweet, a little tart. Hunger +16.';
  }
  if (kind === 'mushroom' && game.inv.mushroom > 0) {
    game.inv.mushroom -= 1;
    game.hunger = Math.min(100, game.hunger + EAT_MUSHROOM_HUNGER);
    game.health = Math.min(100, game.health + EAT_MUSHROOM_HEALTH);
    spawnFloat(game, game.player.x, game.player.y - 46, '+shroom', '#e8c96a');
    return 'Ate a mushroom — earthy. Hunger +9.';
  }
  return null;
}

export function spawnFloat(game, x, y, text, color) {
  game.floats.push({ x, y, text, color, life: 1.1 });
}

export function spawnBurst(game, x, y, kind) {
  const colors = kind === 'tree' ? ['#7fae4e', '#5d8a38', '#a8c66a'] : kind === 'rock' ? ['#9aa0a8', '#6f757d'] : ['#e0607f', '#7fae4e'];
  for (let i = 0; i < 8; i += 1) {
    const a = Math.random() * Math.PI * 2;
    game.world.particles.push({
      kind: 'chip', x, y,
      vx: Math.cos(a) * (30 + Math.random() * 60),
      vy: Math.sin(a) * (30 + Math.random() * 60) - 30,
      life: 0.6 + Math.random() * 0.3, max: 0.9,
      size: 3 + Math.random() * 4,
      color: colors[i % colors.length],
    });
  }
}
