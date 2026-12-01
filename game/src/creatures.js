// EMBERFALL — creatures.js
// The wolves: the game's threat. They only come out after dark: they stalk
// the wanderer from the treeline, circle a lit campfire's glow instead of
// entering it, lunge when close, and break off at dawn or when badly hurt.

import { WOLF_SPEED, WOLF_RADIUS, WOLF_HP, WOLF_BITE, WOLF_BITE_COOLDOWN, FIRE_FEAR_RADIUS, WORLD_W, WORLD_H } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { nearestFire } from './world.js';

export function createWolf(x, y, day) {
  return {
    x, y,
    hp: WOLF_HP + (day - 1) * 6,
    maxHp: WOLF_HP + (day - 1) * 6,
    speed: WOLF_SPEED + (day - 1) * 8,
    face: 0,
    biteCd: 0,
    fleeing: false,
    hitFlash: 0,
    stepPhase: Math.random() * 6,
    lunge: 0,
    howl: 0,
  };
}

// How many wolves the night should hold, by day.
export function wolvesWanted(day) {
  return Math.min(2 + day - 1, 4);
}

// Spawn one wolf at the treeline, off-screen from the player if possible.
export function spawnWolf(game) {
  const p = game.player;
  const a = Math.random() * Math.PI * 2;
  const r = 620 + Math.random() * 260;
  const x = clamp(p.x + Math.cos(a) * r, 60, WORLD_W - 60);
  const y = clamp(p.y + Math.sin(a) * r, 60, WORLD_H - 60);
  const w = createWolf(x, y, game.day);
  w.howl = 1.2;
  game.wolves.push(w);
  return w;
}

// One wolf's brain, one tick. Mutates the wolf; returns a log line or null.
export function updateWolf(game, w, dt) {
  const p = game.player;
  if (w.biteCd > 0) w.biteCd -= dt;
  if (w.hitFlash > 0) w.hitFlash -= dt;
  if (w.howl > 0) w.howl -= dt;
  if (w.lunge > 0) w.lunge -= dt;
  w.stepPhase += dt * 9;

  const d = dist(w.x, w.y, p.x, p.y);
  const fire = nearestFire(game.world, w.x, w.y);

  // Dawn or a bad wound: run for the trees and despawn off-screen.
  if (w.fleeing) {
    const a = angleTo(p.x, p.y, w.x, w.y);
    w.x += Math.cos(a) * w.speed * 1.5 * dt;
    w.y += Math.sin(a) * w.speed * 1.5 * dt;
    w.face = a;
    return null;
  }

  // A lit fire holds the line: circle its edge, never step inside the glow.
  if (fire && fire.d < FIRE_FEAR_RADIUS && d > 130) {
    const a = angleTo(fire.fire.x, fire.fire.y, w.x, w.y);
    const tangent = a + Math.PI / 2;
    const want = FIRE_FEAR_RADIUS + 12;
    const radial = fire.d < want ? 1 : -0.4;
    w.x += (Math.cos(tangent) * 0.8 + Math.cos(a) * radial) * w.speed * 0.7 * dt;
    w.y += (Math.sin(tangent) * 0.8 + Math.sin(a) * radial) * w.speed * 0.7 * dt;
    w.face = angleTo(w.x, w.y, p.x, p.y);
    return null;
  }

  // Stalk: close in, faster the nearer they get.
  const a = angleTo(w.x, w.y, p.x, p.y);
  const speed = w.speed * (d < 260 ? 1.25 : 0.9);
  w.x += Math.cos(a) * speed * dt;
  w.y += Math.sin(a) * speed * dt;
  w.face = a;

  // A wooden wall in the way slows the wolf to a crawl while it claws through.
  for (const s of game.world.structures) {
    if (s.type !== 'wall') continue;
    if (dist(w.x, w.y, s.x, s.y) < 44) {
      s.hp -= 26 * dt;
      w.x -= Math.cos(a) * speed * dt * 0.85;
      w.y -= Math.sin(a) * speed * dt * 0.85;
      if (s.hp <= 0) {
        game.world.structures = game.world.structures.filter((o) => o !== s);
        return 'A wolf tore through your wooden wall!';
      }
    }
  }

  // Bite when close.
  if (d < WOLF_RADIUS + 26 && w.biteCd <= 0) {
    w.biteCd = WOLF_BITE_COOLDOWN;
    w.lunge = 0.3;
    game.health -= WOLF_BITE;
    p.hurtFlash = 0.5;
    game.shake = 9;
    return 'A wolf bites you! (-12 health)';
  }
  return null;
}

// Remove wolves that fled far away or died; count the night's stragglers.
export function pruneWolves(game) {
  const p = game.player;
  game.wolves = game.wolves.filter((w) => {
    if (w.hp <= 0) return false;
    if (w.fleeing && dist(w.x, w.y, p.x, p.y) > 900) return false;
    return true;
  });
}
