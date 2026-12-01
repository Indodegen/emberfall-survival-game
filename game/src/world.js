// EMBERFALL — world.js
// The forest clearing: procedural generation of trees, rocks, berry bushes,
// mushrooms and a winding river, plus the structures the player builds
// (campfires, walls, shelter) and the day/night clock that drives them.

import {
  WORLD_W, WORLD_H, CLEARING, DAY_SECONDS, NIGHT_START, NIGHT_END,
} from './config.js';
import { makeRng, range, rangeInt, clamp, dist } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_MUSHROOM = 'mushroom';

// A gatherable node: { kind, x, y, hits, maxHits, sway, size }
export function createWorld(seed) {
  const rng = makeRng(seed);
  const nodes = [];

  const farFromClearing = (x, y, pad) => dist(x, y, CLEARING.x, CLEARING.y) > CLEARING.r + pad;
  const inRiver = (x) => x > 1780 && x < 1930;

  function scatter(kind, count, minR, maxR) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = range(rng, 90, WORLD_W - 90);
      const y = range(rng, 90, WORLD_H - 90);
      if (!farFromClearing(x, y, 30) || inRiver(x)) continue;
      let crowded = false;
      for (let i = 0; i < nodes.length; i += 1) {
        if (dist(x, y, nodes[i].x, nodes[i].y) < 74) { crowded = true; break; }
      }
      if (crowded) continue;
      nodes.push({
        kind, x, y,
        hits: kind === KIND_TREE ? 3 : kind === KIND_ROCK ? 3 : kind === KIND_BUSH ? 2 : 1,
        maxHits: kind === KIND_TREE ? 3 : kind === KIND_ROCK ? 3 : kind === KIND_BUSH ? 2 : 1,
        size: range(rng, minR, maxR),
        sway: rng() * Math.PI * 2,
        tint: rng(),
      });
      placed += 1;
    }
  }

  scatter(KIND_TREE, 64, 26, 40);
  scatter(KIND_ROCK, 26, 16, 28);
  scatter(KIND_BUSH, 22, 15, 22);
  scatter(KIND_MUSHROOM, 16, 9, 13);

  // A few decorative pines hug the clearing edge so the camp feels sheltered.
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const r = CLEARING.r + range(rng, 26, 90);
    nodes.push({
      kind: KIND_TREE,
      x: CLEARING.x + Math.cos(a) * r,
      y: CLEARING.y + Math.sin(a) * r * 0.8,
      hits: 3, maxHits: 3, size: range(rng, 30, 40),
      sway: rng() * Math.PI * 2, tint: rng(),
    });
  }

  // The river: a list of x-offsets down the map so render can draw a winding band.
  const river = [];
  for (let y = 0; y <= WORLD_H; y += 60) {
    river.push({ y, x: 1855 + Math.sin(y / 260) * 55 + range(rng, -14, 14) });
  }

  // Ground speckles (grass tufts, pebbles, fallen leaves) for texture.
  const speckles = [];
  for (let i = 0; i < 420; i += 1) {
    speckles.push({
      x: range(rng, 20, WORLD_W - 20),
      y: range(rng, 20, WORLD_H - 20),
      kind: rangeInt(rng, 0, 2),
      size: range(rng, 2, 6),
      tint: rng(),
    });
  }

  return {
    seed,
    nodes,
    river,
    speckles,
    // Structures the player builds: { type: 'fire'|'wall'|'shelter', x, y, lit, hp, angle }
    structures: [
      { type: 'fire', x: CLEARING.x, y: CLEARING.y + 30, lit: true, hp: 999, angle: 0 },
    ],
    // Drifting particles: leaves, embers, fireflies, fog.
    particles: [],
    time: 0, // total seconds played
    fireflies: [],
  };
}

// ---- clock ----

// Hours 0..24 for the current day, from total seconds played.
export function clockHours(world) {
  return ((world.time / DAY_SECONDS) * 24 + 8) % 24; // day 1 starts 08:00
}

export function isNight(world) {
  const h = clockHours(world);
  return h >= NIGHT_START || h < NIGHT_END;
}

export function isGoldenHour(world) {
  const h = clockHours(world);
  return (h >= 16.2 && h < NIGHT_START) || (h >= 6 && h < 7.4);
}

// 0 = pitch dark, 1 = full daylight. Used by render and the HUD clock icon.
export function daylight(world) {
  const h = clockHours(world);
  if (h >= 7.4 && h < 16.2) return 1;
  if (h >= 16.2 && h < NIGHT_START) return 1 - (h - 16.2) / (NIGHT_START - 16.2) * 0.45;
  if (h >= NIGHT_START || h < 5) return 0.08;
  if (h >= 5 && h < 6) return 0.08 + ((h - 5) / 1) * 0.5;
  return 0.58 + ((h - 6) / 1.4) * 0.42;
}

export function dayNumber(world) {
  return Math.floor(world.time / DAY_SECONDS) + 1;
}

export function clockLabel(world) {
  const h = clockHours(world);
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// ---- nodes ----

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (let i = 0; i < world.nodes.length; i += 1) {
    const n = world.nodes[i];
    if (n.hits <= 0) continue;
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function nodeYield(kind, hasAxe) {
  const mult = hasAxe ? 2 : 1;
  if (kind === KIND_TREE) return { wood: 3 * mult };
  if (kind === KIND_ROCK) return { stone: 3 * mult };
  if (kind === KIND_BUSH) return { berry: 3 };
  return { mushroom: 2 };
}

export function nodeLabel(kind) {
  if (kind === KIND_TREE) return 'pine tree';
  if (kind === KIND_ROCK) return 'boulder';
  if (kind === KIND_BUSH) return 'berry bush';
  return 'mushroom patch';
}

// ---- structures ----

export function litFires(world) {
  return world.structures.filter((s) => s.type === 'fire' && s.lit);
}

export function nearestFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of litFires(world)) {
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best === null ? null : { fire: best, d: bestD };
}

export function hasShelter(world) {
  return world.structures.some((s) => s.type === 'shelter');
}

export function addStructure(world, type, x, y, angle) {
  const s = { type, x: clamp(x, 60, WORLD_W - 60), y: clamp(y, 60, WORLD_H - 60), lit: type === 'fire', hp: type === 'wall' ? 60 : 999, angle: angle || 0 };
  world.structures.push(s);
  return s;
}
