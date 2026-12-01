// EMBERFALL — crafting.js
// The Q menu: five recipes that turn gathered wood and stone into tools,
// light and shelter. Crafting spends one resource to answer one danger:
// an axe for faster gathering, a spear for wolves, a fire for the dark.

import { RECIPES, SLOTS } from './config.js';
import { addStructure, hasShelter, nearestFire } from './world.js';
import { dist } from './random.js';

export { RECIPES };

export function canCraft(game, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, reason: 'No such recipe.' };
  if (recipeId === 'axe' && game.inv.axe > 0) return { ok: false, reason: 'You already carry an axe.' };
  if (recipeId === 'spear' && game.inv.spear > 0) return { ok: false, reason: 'You already carry a spear.' };
  if (recipeId === 'shelter' && hasShelter(game.world)) return { ok: false, reason: 'Your shelter already stands.' };
  for (const [key, cost] of Object.entries(recipe.cost)) {
    if ((game.inv[key] || 0) < cost) return { ok: false, reason: `Need ${cost} ${key} (have ${game.inv[key] || 0}).` };
  }
  return { ok: true, recipe };
}

// Spend the cost and grant the result. Shelter builds at once beside the
// player; fire and wall become placeable kits in the inventory.
export function craft(game, recipeId) {
  const check = canCraft(game, recipeId);
  if (!check.ok) return check.reason;
  const recipe = check.recipe;
  for (const [key, cost] of Object.entries(recipe.cost)) game.inv[key] -= cost;
  game.built += 1;

  if (recipeId === 'axe') { game.inv.axe = 1; return 'Crafted a Wood Axe — gathering is twice as fast now.'; }
  if (recipeId === 'spear') { game.inv.spear = 1; return 'Crafted a Spear — longer reach, harder hits.'; }
  if (recipeId === 'fire') { game.inv.fire += 1; return 'Crafted a Campfire Kit — select slot 8 and click to place it.'; }
  if (recipeId === 'wall') { game.inv.wall += 1; return 'Crafted a Wood Wall — select slot 7 and click to place it.'; }
  if (recipeId === 'shelter') {
    const p = game.player;
    const a = p.face;
    addStructure(game.world, 'shelter', p.x + Math.cos(a) * 110, p.y + Math.sin(a) * 110, a);
    return 'Built a Shelter — rest near the fire to heal faster.';
  }
  return 'Crafted.';
}

// Place a wall or fire kit from the selected inventory slot at the aim point.
export function placeSelected(game) {
  const slot = SLOTS[game.selected].key;
  const p = game.player;
  const tx = p.x + Math.cos(p.face) * 96;
  const ty = p.y + Math.sin(p.face) * 96;
  if (slot === 'wall' && game.inv.wall > 0) {
    // Walls cannot overlap the campfire or another wall.
    for (const s of game.world.structures) {
      if (dist(tx, ty, s.x, s.y) < 70) return 'Too close to another structure.';
    }
    game.inv.wall -= 1;
    addStructure(game.world, 'wall', tx, ty, p.face);
    game.built += 1;
    return 'Placed a wooden wall.';
  }
  if (slot === 'fire' && game.inv.fire > 0) {
    for (const s of game.world.structures) {
      if (s.type === 'fire' && dist(tx, ty, s.x, s.y) < 120) return 'Too close to another campfire.';
    }
    game.inv.fire -= 1;
    addStructure(game.world, 'fire', tx, ty, 0);
    game.built += 1;
    return 'Lit a new campfire — its glow keeps wolves at bay.';
  }
  return null;
}

// Is the player close enough to a lit fire to count as "by the fire"?
export function nearFire(game) {
  const f = nearestFire(game.world, game.player.x, game.player.y);
  return f !== null && f.d < 190;
}

// Resting by the fire inside a shelter heals faster still.
export function restBonus(game) {
  return nearFire(game) && hasShelter(game.world) ? 1.6 : 1;
}
