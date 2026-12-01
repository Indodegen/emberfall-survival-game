// EMBERFALL — render.js
// Everything the eye sees: golden-hour light and long shadows by day, a
// blue night cut by campfire glow and moonlight, the procedural forest,
// the hooded wanderer and the wolves, drawn on one canvas.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, CLEARING } from './config.js';
import { clamp, dist } from './random.js';
import { clockHours, daylight, isNight, isGoldenHour } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) { return a + (b - a) * t; }

// Sky colours by time of day: warm gold at dusk, deep blue at night.
function skyColors(world) {
  const h = clockHours(world);
  const dl = daylight(world);
  if (isGoldenHour(world)) return { top: '#e2701d', mid: '#f2a541', bot: '#f7cf7d', sun: true, sunX: 0.78, sunY: 0.24, light: dl };
  if (isNight(world)) return { top: '#0a1030', mid: '#141c44', bot: '#232c5c', sun: false, sunX: 0.2, sunY: 0.2, light: dl };
  return { top: '#7db8e8', mid: '#a8d0f0', bot: '#d8ecf7', sun: true, sunX: 0.72, sunY: 0.16, light: dl };
}

export function cameraFor(game) {
  const zoom = game.zoom || 1;
  const p = game.player;
  const cx = clamp(p.x - VIEW_W / (2 * zoom), 0, Math.max(0, WORLD_W - VIEW_W / zoom));
  const cy = clamp(p.y - VIEW_H / (2 * zoom), 0, Math.max(0, WORLD_H - VIEW_H / zoom));
  return { x: cx, y: cy, zoom };
}

export function drawWorld(ctx, game) {
  const world = game.world;
  const sky = skyColors(world);
  const cam = cameraFor(game);
  const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;

  ctx.save();
  // Sky wash over the whole frame (the ground is painted over it).
  const skyGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  skyGrad.addColorStop(0, sky.top);
  skyGrad.addColorStop(0.55, sky.mid);
  skyGrad.addColorStop(1, sky.bot);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.translate(-cam.x * cam.zoom + shakeX, -cam.y * cam.zoom + shakeY);
  ctx.scale(cam.zoom, cam.zoom);

  drawGround(ctx, game, sky);
  drawRiver(ctx, game);
  drawClearing(ctx, game);
  drawStructures(ctx, game, sky);
  drawNodes(ctx, game, sky);
  drawWolves(ctx, game, sky);
  drawPlayer(ctx, game, sky);
  drawParticles(ctx, game);
  drawGhost(ctx, game);
  drawNight(ctx, game, sky, cam);
  ctx.restore();
}

function drawGround(ctx, game, sky) {
  const night = isNight(game.world);
  ctx.fillStyle = night ? '#1d2b1e' : '#4d7a35';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // Mown grass patches for texture.
  for (const s of game.world.speckles) {
    const c = s.kind === 0 ? 'rgba(90,140,60,0.5)' : s.kind === 1 ? 'rgba(140,170,80,0.45)' : 'rgba(60,100,45,0.5)';
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.size * 2.4, s.size * 1.2, s.tint * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Golden-hour wash across the grass.
  if (isGoldenHour(game.world)) {
    ctx.fillStyle = 'rgba(242,150,40,0.17)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
}

function drawRiver(ctx, game) {
  const river = game.world.river;
  ctx.beginPath();
  ctx.moveTo(river[0].x - 75, river[0].y);
  for (const p of river) ctx.lineTo(p.x - 75, p.y);
  for (let i = river.length - 1; i >= 0; i -= 1) ctx.lineTo(river[i].x + 75, river[i].y);
  ctx.closePath();
  const night = isNight(game.world);
  ctx.fillStyle = night ? '#1a2c52' : '#5fa8d8';
  ctx.fill();
  ctx.strokeStyle = night ? 'rgba(140,180,240,0.25)' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Reeds along the banks.
  ctx.strokeStyle = night ? '#2c4a2c' : '#3f7a34';
  ctx.lineWidth = 2;
  for (let i = 0; i < river.length; i += 3) {
    const p = river[i];
    ctx.beginPath(); ctx.moveTo(p.x - 82, p.y); ctx.lineTo(p.x - 88, p.y - 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x + 84, p.y + 4); ctx.lineTo(p.x + 90, p.y - 14); ctx.stroke();
  }
}

function drawClearing(ctx, game) {
  ctx.fillStyle = isNight(game.world) ? '#4a3a28' : '#8a6f45';
  ctx.beginPath();
  ctx.ellipse(CLEARING.x, CLEARING.y, CLEARING.r, CLEARING.r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isNight(game.world) ? '#3d3122' : '#7a5f3a';
  ctx.beginPath();
  ctx.ellipse(CLEARING.x, CLEARING.y + 30, 150, 110, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStructures(ctx, game, sky) {
  for (const s of game.world.structures) {
    if (s.type === 'shelter') drawShelter(ctx, game, s, sky);
    else if (s.type === 'wall') drawWall(ctx, game, s, sky);
    else if (s.type === 'fire') drawCampfire(ctx, game, s, sky);
  }
}

function drawShelter(ctx, game, s, sky) {
  const night = isNight(game.world);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 26, 86, 20, 0, 0, Math.PI * 2); ctx.fill();
  // Lean-to: two posts, slanted plank roof, warm hide underneath.
  ctx.strokeStyle = night ? '#4a3018' : '#6b4423';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(s.x - 62, s.y + 22); ctx.lineTo(s.x - 58, s.y - 46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s.x + 62, s.y + 22); ctx.lineTo(s.x + 58, s.y - 46); ctx.stroke();
  ctx.fillStyle = night ? '#5d3d20' : '#8a5a2b';
  ctx.beginPath();
  ctx.moveTo(s.x - 84, s.y - 34); ctx.lineTo(s.x + 84, s.y - 34);
  ctx.lineTo(s.x + 66, s.y - 78); ctx.lineTo(s.x - 66, s.y - 78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = night ? '#7a4d26' : '#a97c46';
  for (let i = -2; i <= 2; i += 1) {
    ctx.fillRect(s.x + i * 30 - 3, s.y - 76, 6, 42);
  }
  ctx.fillStyle = night ? '#c98a3d' : '#e8b96a';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 8, 56, 20, 0, 0, Math.PI * 2); ctx.fill();
}

function drawWall(ctx, game, s, sky) {
  const night = isNight(game.world);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 26, 52, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = night ? '#5d3d20' : '#8a5a2b';
  ctx.fillRect(-52, -34, 104, 52);
  ctx.fillStyle = night ? '#7a4d26' : '#a97c46';
  for (let i = -2; i <= 2; i += 1) ctx.fillRect(i * 21 - 8, -34, 16, 52);
  ctx.strokeStyle = night ? '#3a2410' : '#5d3d20';
  ctx.lineWidth = 4;
  ctx.strokeRect(-52, -34, 104, 52);
  ctx.restore();
}

function drawCampfire(ctx, game, s, sky) {
  const t = game.world.time;
  const flick = Math.sin(t * 9) * 0.5 + Math.sin(t * 23) * 0.3 + Math.sin(t * 41) * 0.2;
  // Stone ring.
  ctx.fillStyle = '#7d838c';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 30, s.y + Math.sin(a) * 20, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Log teepee.
  ctx.strokeStyle = '#5d3d20';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(s.x - 18, s.y + 12); ctx.lineTo(s.x + 4, s.y - 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s.x + 18, s.y + 12); ctx.lineTo(s.x - 4, s.y - 14); ctx.stroke();
  // Flame: three tongues, animated.
  const flames = [
    { w: 26 + flick * 3, h: 52 + flick * 8, c: '#e2701d' },
    { w: 17 + flick * 2, h: 36 + flick * 6, c: '#f2a541' },
    { w: 9 + flick, h: 20 + flick * 4, c: '#ffe9a8' },
  ];
  for (const f of flames) {
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.moveTo(s.x - f.w / 2, s.y + 6);
    ctx.quadraticCurveTo(s.x - f.w * 0.7, s.y - f.h * 0.5, s.x, s.y - f.h);
    ctx.quadraticCurveTo(s.x + f.w * 0.7, s.y - f.h * 0.5, s.x + f.w / 2, s.y + 6);
    ctx.closePath();
    ctx.fill();
  }
  // Warm glow pool on the ground.
  const glow = ctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, 150);
  glow.addColorStop(0, 'rgba(242,150,40,0.30)');
  glow.addColorStop(1, 'rgba(242,150,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(s.x, s.y, 150, 0, Math.PI * 2); ctx.fill();
}

function drawNodes(ctx, game, sky) {
  const night = isNight(game.world);
  const golden = isGoldenHour(game.world);
  const list = [...game.world.nodes].sort((a, b) => a.y - b.y);
  for (const n of list) {
    if (n.hits <= 0) continue;
    // Long golden-hour shadow to the east.
    if (golden) {
      ctx.fillStyle = 'rgba(40,20,5,0.25)';
      ctx.beginPath();
      ctx.ellipse(n.x + n.size * 2.2, n.y + n.size * 0.5, n.size * 1.8, n.size * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (n.kind === 'tree') drawTree(ctx, n, night, game.world.time);
    else if (n.kind === 'rock') drawRock(ctx, n, night);
    else if (n.kind === 'bush') drawBush(ctx, n, night);
    else drawMushroom(ctx, n, night);
    // Hits left: small pips above a worked node.
    if (n.hits < n.maxHits) {
      ctx.fillStyle = '#ffe9a8';
      for (let i = 0; i < n.hits; i += 1) {
        ctx.beginPath(); ctx.arc(n.x - 10 + i * 10, n.y - n.size - 26, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawTree(ctx, n, night, t) {
  const sway = Math.sin(t * 0.8 + n.sway) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(n.x, n.y + 6, n.size * 0.8, n.size * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = night ? '#3d2a16' : '#6b4423';
  ctx.fillRect(n.x - 6, n.y - n.size * 0.7, 12, n.size * 0.8);
  const greens = night ? ['#1e3a1e', '#244a24', '#2c5a2c'] : ['#2c5a24', '#3a7a30', '#4d9440'];
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.ellipse(n.x + sway * (i + 1) * 0.3, n.y - n.size * (0.9 + i * 0.45), n.size * (1.05 - i * 0.2), n.size * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, n, night) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(n.x, n.y + 5, n.size, n.size * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = night ? '#4a4f57' : '#8d9299';
  ctx.beginPath();
  ctx.ellipse(n.x, n.y, n.size, n.size * 0.72, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = night ? '#5d636c' : '#a8adb4';
  ctx.beginPath();
  ctx.ellipse(n.x - n.size * 0.25, n.y - n.size * 0.25, n.size * 0.55, n.size * 0.4, -0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, n, night) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(n.x, n.y + 4, n.size, n.size * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = night ? '#1e3a1e' : '#3a7a30';
  ctx.beginPath(); ctx.ellipse(n.x, n.y - 4, n.size, n.size * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = night ? '#7a2a3e' : '#c93a5e';
  const berries = [[-8, -8], [6, -12], [10, -2], [-2, -14]];
  for (const [dx, dy] of berries) {
    ctx.beginPath(); ctx.arc(n.x + dx, n.y + dy, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMushroom(ctx, n, night) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(n.x, n.y + 3, n.size, n.size * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(n.x - 3, n.y - 8, 6, 10);
  ctx.fillStyle = night ? '#8a5a2c' : '#c94f2e';
  ctx.beginPath(); ctx.arc(n.x, n.y - 8, n.size * 0.8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(n.x - 4, n.y - 12, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(n.x + 4, n.y - 10, 2, 0, Math.PI * 2); ctx.fill();
}

function drawWolves(ctx, game, sky) {
  const night = isNight(game.world);
  for (const w of game.wolves) {
    if (w.hp <= 0) continue;
    const bob = Math.sin(w.stepPhase) * 2;
    const big = w.big ? 1.35 : 1;
    ctx.save();
    ctx.translate(w.x, w.y + bob * 0.4);
    ctx.scale(big, big);
    // Ground shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 14, 44, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(w.face);
    const fur = w.hitFlash > 0 ? '#d8d8d8' : night ? '#565b6e' : '#7d838d';
    const furLight = w.hitFlash > 0 ? '#eeeeee' : night ? '#6a7086' : '#9aa0a8';
    const dark = night ? '#333745' : '#565b66';
    // Tail: tapered, pointing back.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-38, -6); ctx.lineTo(-58, -2); ctx.lineTo(-38, 8);
    ctx.closePath(); ctx.fill();
    // Four paws, two each side of the body (top-down quadruped).
    ctx.fillStyle = dark;
    const lp = Math.sin(w.stepPhase) * 4;
    for (const [lx, ly] of [[-22, -16], [-22, 16], [20, -16], [20, 16]]) {
      ctx.beginPath(); ctx.arc(lx + (ly > 0 ? lp : -lp) * 0.4, ly, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    // Body with a darker dorsal stripe.
    ctx.fillStyle = fur;
    ctx.beginPath(); ctx.ellipse(0, 0, 44, 23, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(-4, -6, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
    // Neck ruff.
    ctx.fillStyle = furLight;
    ctx.beginPath(); ctx.ellipse(28, 0, 12, 15, 0, 0, Math.PI * 2); ctx.fill();
    // Head, clearly separate from the body.
    ctx.fillStyle = furLight;
    ctx.beginPath(); ctx.arc(44, -2, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Snout.
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(58, 0, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(66, 0, 3, 0, Math.PI * 2); ctx.fill();
    // Ears, tall and pointed.
    ctx.fillStyle = fur;
    ctx.beginPath(); ctx.moveTo(34, -16); ctx.lineTo(38, -32); ctx.lineTo(46, -16); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(50, -16); ctx.lineTo(54, -32); ctx.lineTo(62, -14); ctx.closePath(); ctx.fill();
    // Eyes: amber, glowing at night, on the head's flanks.
    ctx.fillStyle = night ? '#ffb52e' : '#e8a020';
    ctx.beginPath(); ctx.arc(48, -12, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(48, 8, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Health bar above the wolf.
    const bw = 64;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(w.x - bw / 2, w.y - 58, bw, 9);
    ctx.fillStyle = w.hp / w.maxHp > 0.5 ? '#e05252' : '#ff8a3d';
    ctx.fillRect(w.x - bw / 2 + 1, w.y - 57, (bw - 2) * Math.max(0, w.hp / w.maxHp), 7);
    if (w.howl > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('AWOOO!', w.x, w.y - 68);
    }
  }
}

function drawPlayer(ctx, game, sky) {
  const p = game.player;
  const night = isNight(game.world);
  // Top-down hooded wanderer: the robe stays upright and reads as a person
  // from above; only the hood's gaze and the tool turn toward the aim.
  const bob = p.moving ? Math.sin(p.stepPhase) * 2 : Math.sin(game.world.time * 2) * 1;
  const hx = Math.cos(p.face) * 6; // hood leans toward the aim
  const hy = Math.sin(p.face) * 6;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.3);
  // Staged cover shot only: draw the wanderer bigger so the character
  // reads in the frame. Live play always uses scale 1.
  const pscale = game.playerScale || 1;
  if (pscale !== 1) ctx.scale(pscale, pscale);
  if (p.hurtFlash > 0) ctx.globalAlpha = 0.55 + Math.sin(game.world.time * 30) * 0.25;
  // Ground shadow (stretched at golden hour).
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(isGoldenHour(game.world) ? 26 : 0, 26, isGoldenHour(game.world) ? 46 : 30, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  const cloak = night ? '#22452a' : '#2c5a34';
  const cloakDark = night ? '#162e1b' : '#1e4024';
  // Robe: a full circle with a lighter shoulder ring.
  ctx.fillStyle = cloak;
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = cloakDark;
  ctx.beginPath(); ctx.arc(0, 2, 18, 0, Math.PI * 2); ctx.fill();
  // Belt + satchel.
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 21, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.fillStyle = '#a97c46';
  ctx.beginPath(); ctx.arc(-16, 12, 6, 0, Math.PI * 2); ctx.fill();
  // Hood, leaning toward the aim, with the face in shadow and amber eyes.
  ctx.fillStyle = cloak;
  ctx.beginPath(); ctx.arc(hx, hy - 2, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#0e1a10';
  ctx.beginPath(); ctx.arc(hx, hy - 2, 10, 0, Math.PI * 2); ctx.fill();
  const ex = Math.cos(p.face);
  const ey = Math.sin(p.face);
  const px = -ey; // perpendicular, for the two eyes
  const py = ex;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(hx + ex * 4 + px * 3.5, hy - 2 + ey * 4 + py * 3.5, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + ex * 4 - px * 3.5, hy - 2 + ey * 4 - py * 3.5, 2.2, 0, Math.PI * 2); ctx.fill();
  // Tool in hand, turning with the aim: spear or axe, swinging.
  const swing = p.swing > 0 ? Math.sin((1 - p.swing / 0.32) * Math.PI) * 1.1 : 0;
  ctx.save();
  ctx.translate(Math.cos(p.face) * 24, Math.sin(p.face) * 24);
  ctx.rotate(p.face + Math.PI / 2 + swing);
  if (game.inv.spear > 0) {
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, 30); ctx.stroke();
    ctx.fillStyle = '#c9ccd2';
    ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(-6, -32); ctx.lineTo(6, -32); ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 28); ctx.stroke();
    ctx.fillStyle = game.inv.axe > 0 ? '#b8bec6' : '#8d9299';
    ctx.beginPath(); ctx.arc(0, -8, 11, Math.PI, 0); ctx.fill();
  }
  ctx.restore();
  ctx.restore();
  // Dodge roll ring.
  if (p.dodgeTime > 0) {
    ctx.strokeStyle = 'rgba(255,233,168,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 34, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawParticles(ctx, game) {
  const world = game.world;
  const night = isNight(world);
  for (const pt of world.particles) {
    if (pt.kind === 'ember') {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (pt.kind === 'leaf') {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = 0.75;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot || 0);
      ctx.fillRect(-pt.size, -pt.size / 2, pt.size * 2, pt.size);
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (pt.kind === 'firefly') {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(world.time * 3 + pt.seed));
      ctx.fillStyle = `rgba(190,255,120,${tw})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(190,255,120,${tw * 0.25})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'fog') {
      ctx.fillStyle = 'rgba(200,210,230,0.05)';
      ctx.beginPath(); ctx.ellipse(pt.x, pt.y, pt.size * 3, pt.size, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      // chip (gather burst)
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.globalAlpha = 1;
    }
  }
  // Floating pickup text.
  ctx.textAlign = 'center';
  for (const f of game.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}

function drawNight(ctx, game, sky, cam) {
  const world = game.world;
  const dl = daylight(world);
  const dark = clamp(1 - dl, 0, 1);
  if (dark <= 0.02) {
    drawSunMoon(ctx, game, sky, cam);
    return;
  }
  // Blue dark veil over the world.
  ctx.fillStyle = `rgba(8,12,40,${(dark * 0.62).toFixed(3)})`;
  ctx.fillRect(cam.x, cam.y, VIEW_W / cam.zoom, VIEW_H / cam.zoom);
  // Warm pools of light around every lit fire, drawn additively through the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of world.structures) {
    if (s.type !== 'fire' || !s.lit) continue;
    const r = 260;
    const g = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, r);
    g.addColorStop(0, 'rgba(255,170,60,0.34)');
    g.addColorStop(0.5, 'rgba(255,140,40,0.14)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
  }
  // A small lantern glow around the wanderer.
  const p = game.player;
  const g2 = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, 130);
  g2.addColorStop(0, 'rgba(255,220,140,0.20)');
  g2.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = g2;
  ctx.beginPath(); ctx.arc(p.x, p.y, 130, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawSunMoon(ctx, game, sky, cam);
}

function drawSunMoon(ctx, game, sky, cam) {
  const world = game.world;
  const h = clockHours(world);
  // Sun disc low in the sky at golden hour, moon at night. Screen-space so it
  // reads in every screenshot.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (isGoldenHour(world)) {
    const sx = VIEW_W * 0.8;
    const sy = VIEW_H * 0.2;
    const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, 120);
    g.addColorStop(0, 'rgba(255,220,140,0.9)');
    g.addColorStop(0.4, 'rgba(255,170,60,0.45)');
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, 120, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
  }
  if (isNight(world)) {
    // Stars.
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 60; i += 1) {
      const sx = ((i * 173) % VIEW_W);
      const sy = ((i * 97) % 240);
      ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(i * 1.7 + world.time * 0.5));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    const mx = VIEW_W * 0.84;
    const my = VIEW_H * 0.16;
    ctx.fillStyle = '#e8ecf7';
    ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9d2e8';
    ctx.beginPath(); ctx.arc(mx - 8, my - 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 9, my + 8, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Ghost placement preview for a wall or fire kit (drawn in world space).
// In a staged screenshot (game.staged) the wall ghost is drawn 2x size with
// three clear planks inside the bright dashed outline, so the build shot
// reads at once; live play keeps the true 1:1 wall size.
export function drawGhost(ctx, game) {
  if (!game.ghost || game.screen !== SCREEN_PLAY) return;
  const p = game.player;
  const staged = !!game.staged && game.ghost === 'wall';
  const dist = staged ? 150 : 96;
  const tx = p.x + Math.cos(p.face) * dist;
  const ty = p.y + Math.sin(p.face) * dist;
  ctx.save();
  ctx.translate(tx, ty);
  if (game.ghost === 'wall') {
    const W = staged ? 208 : 104;
    const H = staged ? 104 : 52;
    ctx.rotate(p.face);
    // Translucent wall body.
    ctx.fillStyle = 'rgba(138,90,43,0.55)';
    ctx.fillRect(-W / 2, -H / 2, W, H);
    if (staged) {
      // Three wide planks, clearly visible inside the outline.
      ctx.fillStyle = '#a97c46';
      for (let i = -1; i <= 1; i += 1) {
        ctx.fillRect(i * 66 - 26, -H / 2 + 4, 52, H - 8);
      }
      ctx.strokeStyle = 'rgba(93,61,32,0.95)';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.strokeRect(i * 66 - 26, -H / 2 + 4, 52, H - 8);
      }
    }
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = staged ? 4 : 3;
    ctx.setLineDash(staged ? [12, 8] : [8, 6]);
    ctx.strokeRect(-W / 2, -H / 2, W, H);
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = staged ? 'bold 18px Georgia, serif' : 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.rotate(-p.face);
    if (staged) {
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = 4;
      ctx.strokeText('WALL — click to place', 0, -H / 2 - 16);
    }
    ctx.fillText('WALL — click to place', 0, -H / 2 - 16);
  } else {
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(226,112,29,0.5)';
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('CAMPFIRE — click to place', 0, -46);
  }
  ctx.restore();
}
