# EMBERFALL: Survive the Long Night

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Indodegen/emberfall-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Indodegen/emberfall-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A top-down 2D survival game in a procedural ember forest. Gather by day,
build by dusk — the wolves own the night. Survive until dawn of Day 4.

## The game

- **Day:** golden-hour forest, safe gathering — chop pine trees for wood,
  crack boulders for stone, pick berries and mushrooms.
- **Night:** darkness, fireflies and fog; wolves stalk in from the treeline.
  They fear campfire light and circle it instead of entering.
- **Craft (Q):** wood axe (gather 2×), spear (longer reach, harder hits),
  campfire kit, wood wall, shelter. Walls block wolves; a shelter by the
  fire heals you faster.
- **Survival:** health and hunger bars with numbers, day/night clock,
  8-slot inventory, dodge roll, eating, and a win at dawn of Day 4.

## Controls

| Key | Action |
|---|---|
| WASD / Arrows | Move |
| Mouse | Aim |
| Click | Attack / gather |
| E | Gather / interact |
| F | Eat berry or mushroom |
| Q | Crafting menu (click a recipe or press 1–5) |
| 1–8 | Choose inventory slot |
| Space | Dodge roll |
| P | Pause |
| R | Restart (after win / loss) |
| Enter | Start |

## How to run

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome — no build step, no network, no files outside `game/`:

```sh
node tools/capture.mjs   # also serves the game locally for screenshots
```

Screenshots: `?shot=1..4` stages the four scenes (cover, gather, build,
night) from live game state.

## Structure

- `game/src/config.js` — all tunable numbers
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — forest generation, clock, structures
- `game/src/player.js` — movement, swing, gathering, eating
- `game/src/creatures.js` — wolf AI
- `game/src/crafting.js` — recipes, placement
- `game/src/render.js` — canvas drawing, light and night
- `game/src/hud.js` — bars, inventory, menus, screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — state, loop, rules
