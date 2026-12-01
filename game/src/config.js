// EMBERFALL — config.js
// Every tunable number for the game lives here: canvas, world, clock, survival
// rates, gathering, combat and crafting. Nothing here touches the DOM.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// World is bigger than one screen; the camera follows the wanderer.
export const WORLD_W = 2600;
export const WORLD_H = 1900;
export const CLEARING = { x: 1300, y: 950, r: 260 };

// One full in-game day lasts this many real seconds.
export const DAY_SECONDS = 180;
export const NIGHT_START = 19; // 19:00 the light starts to die
export const NIGHT_END = 6; // 06:00 dawn chases the wolves off
export const WIN_DAY = 4; // survive until dawn of day 4

export const PLAYER_SPEED = 235;
export const PLAYER_RADIUS = 26;
export const DODGE_SPEED = 560;
export const DODGE_TIME = 0.22;
export const DODGE_COOLDOWN = 1.1;

export const SWING_TIME = 0.32;
export const SWING_RANGE = 92;
export const SWING_ARC = 1.5; // radians either side of the aim
export const GATHER_COOLDOWN = 0.34;

export const WOLF_SPEED = 148;
export const WOLF_RADIUS = 30;
export const WOLF_HP = 42;
export const WOLF_BITE = 12;
export const WOLF_BITE_COOLDOWN = 1.4;
export const FIRE_FEAR_RADIUS = 215;
export const WOLF_FLEE_HP = 13;
// Threat tuning: one more wolf each night, up to four; the fire's glow is
// the only safe line until the player builds walls and a shelter.

// Survival drains, per real second.
export const HUNGER_DAY = 0.32;
export const HUNGER_NIGHT = 0.55;
export const STARVE_HP = 1.1;
export const FIRE_REGEN = 1.1; // health per second near a lit fire, hunger > 50
export const FIRE_HEAL_RADIUS = 190;

// Gathering yields. An axe doubles wood and stone.
export const YIELD = {
  tree: { wood: 3, hits: 3 },
  rock: { stone: 3, hits: 3 },
  bush: { berry: 3, hits: 2 },
  mushroom: { mushroom: 2, hits: 1 },
};

// Inventory slots, in HUD order. Axe and spear are 0/1 tools; the rest stack.
export const SLOTS = [
  { key: 'wood', label: 'Wood', color: '#8a5a2b' },
  { key: 'stone', label: 'Stone', color: '#8d9299' },
  { key: 'berry', label: 'Berry', color: '#c93a5e' },
  { key: 'mushroom', label: 'Shroom', color: '#d8b25c' },
  { key: 'axe', label: 'Axe', color: '#b08954' },
  { key: 'spear', label: 'Spear', color: '#c9a35a' },
  { key: 'wall', label: 'Wall', color: '#a97c46' },
  { key: 'fire', label: 'Fire kit', color: '#e2701d' },
];

// Crafting recipes shown in the Q menu.
export const RECIPES = [
  { id: 'axe', name: 'Wood Axe', cost: { wood: 3, stone: 2 }, desc: 'Gather wood & stone 2x faster' },
  { id: 'spear', name: 'Spear', cost: { wood: 4, stone: 2 }, desc: 'Longer reach, +damage vs wolves' },
  { id: 'fire', name: 'Campfire Kit', cost: { wood: 5, stone: 3 }, desc: 'Place with slot 8: light + wolves fear it' },
  { id: 'wall', name: 'Wood Wall', cost: { wood: 4 }, desc: 'Place with slot 7: blocks wolves' },
  { id: 'shelter', name: 'Shelter', cost: { wood: 8, stone: 4 }, desc: 'Builds beside you: rest heals faster' },
];

export const EAT_BERRY_HUNGER = 16;
export const EAT_BERRY_HEALTH = 5;
export const EAT_MUSHROOM_HUNGER = 9;
export const EAT_MUSHROOM_HEALTH = 2;

export const DAY_NAMES = ['Day 1', 'Day 2', 'Day 3', 'Day 4'];
