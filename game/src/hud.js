// EMBERFALL — hud.js
// The HUD, drawn in screen space in the same art as the world: health and
// hunger bars with numbers, day and clock, the 8-slot inventory, one-line
// objective, event log, the crafting menu, and the title / pause / win /
// lose screens. Nothing here is fake: every number comes from live state.

import { VIEW_W, VIEW_H, SLOTS, RECIPES } from './config.js';
import { clockHours, clockLabel, dayNumber, isNight } from './world.js';

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 3;
  ctx.fillText(label, x + 8, y + h / 2 + 5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2 + 5);
  ctx.shadowBlur = 0;
}

export function drawHud(ctx, game) {
  const world = game.world;
  // Top-left: health + hunger, always visible, with numbers.
  bar(ctx, 18, 16, 250, 24, game.health / 100, game.health < 30 ? '#d83a2e' : '#4caf50', '❤ HEALTH', `${Math.ceil(game.health)}`);
  bar(ctx, 18, 46, 250, 24, game.hunger / 100, game.hunger < 30 ? '#d88a2e' : '#e8a020', '🍖 HUNGER', `${Math.ceil(game.hunger)}`);

  // Top-centre: day counter + clock + sun/moon.
  const day = dayNumber(world);
  const night = isNight(world);
  const label = `DAY ${day} / 3  •  ${clockLabel(world)}  ${night ? '☾ NIGHT' : '☀ DAY'}`;
  ctx.font = 'bold 21px Georgia, serif';
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.fillRect(VIEW_W / 2 - tw / 2 - 14, 12, tw + 28, 34);
  ctx.fillStyle = night ? '#bcd0ff' : '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(label, VIEW_W / 2, 36);

  // Objective, one line under the clock.
  const obj = game.screen === 'win'
    ? 'You survived the Long Night!'
    : game.day >= 4 ? 'Dawn breaks — you made it!'
      : game.health <= 0 ? 'The night claimed you…'
        : night ? 'Survive the night — stay near the fire, drive wolves off!'
          : `Gather wood & stone, craft, build — night falls at 19:00.`;
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 3;
  ctx.textAlign = 'center';
  ctx.fillText(obj, VIEW_W / 2, 66);
  ctx.shadowBlur = 0;

  // Top-right: wolves tonight + kills.
  const right = `Wolves: ${game.wolves.length}   Driven off: ${game.kills}`;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 3;
  ctx.fillText(right, VIEW_W - 18, 30);
  ctx.shadowBlur = 0;

  drawInventory(ctx, game);
  drawLog(ctx, game);
  drawHints(ctx, game);
  if (game.craftOpen) drawCraftMenu(ctx, game);
}

function drawInventory(ctx, game) {
  const slotW = 72;
  const slotH = 62;
  const gap = 8;
  const total = SLOTS.length * slotW + (SLOTS.length - 1) * gap;
  let x = (VIEW_W - total) / 2;
  const y = VIEW_H - slotH - 14;
  ctx.textAlign = 'center';
  for (let i = 0; i < SLOTS.length; i += 1) {
    const slot = SLOTS[i];
    const count = game.inv[slot.key] || 0;
    const selected = game.selected === i;
    ctx.fillStyle = selected ? 'rgba(255,214,106,0.92)' : 'rgba(10,14,10,0.78)';
    ctx.fillRect(x, y, slotW, slotH);
    ctx.strokeStyle = selected ? '#ffd76a' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(x, y, slotW, slotH);
    drawSlotIcon(ctx, slot.key, x + slotW / 2, y + 22, count);
    ctx.fillStyle = selected ? '#1a1206' : '#fff';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(slot.label, x + slotW / 2, y + 42);
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillStyle = selected ? '#1a1206' : '#ffe9a8';
    ctx.fillText(count > 0 ? String(count) : '–', x + slotW / 2, y + 58);
    ctx.fillStyle = selected ? '#1a1206' : 'rgba(255,255,255,0.6)';
    ctx.font = '12px Georgia, serif';
    ctx.fillText(String(i + 1), x + 9, y + 13);
    x += slotW + gap;
  }
}

function drawSlotIcon(ctx, key, cx, cy, count) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 3;
  if (key === 'wood') {
    ctx.strokeStyle = '#8a5a2b';
    ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(10, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(8, 6); ctx.stroke();
  } else if (key === 'stone') {
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'berry') {
    ctx.fillStyle = '#c93a5e';
    ctx.beginPath(); ctx.arc(-5, 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5, -1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a7a30';
    ctx.fillRect(-2, -11, 8, 3);
  } else if (key === 'mushroom') {
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-2, -2, 4, 9);
    ctx.fillStyle = '#c94f2e';
    ctx.beginPath(); ctx.arc(0, -2, 9, Math.PI, 0); ctx.fill();
  } else if (key === 'axe') {
    ctx.strokeStyle = '#8a6a3a';
    ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(6, -8); ctx.stroke();
    ctx.fillStyle = count > 0 ? '#c9ccd2' : '#555';
    ctx.beginPath(); ctx.arc(7, -9, 7, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'spear') {
    ctx.strokeStyle = '#c9a35a';
    ctx.beginPath(); ctx.moveTo(-10, 10); ctx.lineTo(8, -8); ctx.stroke();
    ctx.fillStyle = count > 0 ? '#d8dce2' : '#555';
    ctx.beginPath(); ctx.moveTo(10, -12); ctx.lineTo(5, -4); ctx.lineTo(13, -4); ctx.closePath(); ctx.fill();
  } else if (key === 'wall') {
    ctx.fillStyle = '#a97c46';
    ctx.fillRect(-11, -7, 22, 14);
    ctx.strokeStyle = '#5d3d20';
    ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(-4, 7); ctx.moveTo(4, -7); ctx.lineTo(4, 7); ctx.stroke();
  } else if (key === 'fire') {
    ctx.fillStyle = '#e2701d';
    ctx.beginPath();
    ctx.moveTo(-8, 8); ctx.quadraticCurveTo(-10, -4, 0, -11);
    ctx.quadraticCurveTo(10, -4, 8, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(0, 3, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawLog(ctx, game) {
  ctx.textAlign = 'left';
  ctx.font = '14px Georgia, serif';
  const lines = game.log.slice(-4);
  lines.forEach((line, i) => {
    const y = VIEW_H - 96 - (lines.length - 1 - i) * 20;
    ctx.fillStyle = 'rgba(10,14,10,0.6)';
    const w = ctx.measureText(line).width;
    ctx.fillRect(16, y - 13, w + 12, 18);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(line, 22, y);
  });
}

function drawHints(ctx, game) {
  ctx.textAlign = 'right';
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 3;
  ctx.fillText('WASD move • Click attack/gather • E gather • F eat • Q craft • Space dodge • P pause', VIEW_W - 18, VIEW_H - 92);
  ctx.shadowBlur = 0;
}

function drawCraftMenu(ctx, game) {
  const w = 430;
  const h = 34 + RECIPES.length * 52 + 30;
  const x = VIEW_W - w - 18;
  const y = 84;
  ctx.fillStyle = 'rgba(12,16,12,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('⚒ CRAFTING  (Q to close)', x + 16, y + 26);
  RECIPES.forEach((r, i) => {
    const ry = y + 40 + i * 52;
    const afford = Object.entries(r.cost).every(([k, c]) => (game.inv[k] || 0) >= c);
    const owned = (r.id === 'axe' && game.inv.axe > 0) || (r.id === 'spear' && game.inv.spear > 0);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.0)';
    ctx.fillRect(x + 8, ry, w - 16, 46);
    ctx.fillStyle = owned ? '#888' : afford ? '#ffe9a8' : '#fff';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(`${i + 1}. ${r.name}`, x + 16, ry + 18);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = '#cfe0c0';
    ctx.fillText(r.desc, x + 16, ry + 36);
    const cost = Object.entries(r.cost).map(([k, c]) => `${c} ${k}`).join(' + ');
    ctx.textAlign = 'right';
    ctx.fillStyle = afford ? '#8fd07a' : '#e07a5a';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(owned ? 'OWNED' : cost, x + w - 16, ry + 18);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#cfe0c0';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('Click a recipe or press 1–5 to craft. Wood  ' + (game.inv.wood || 0) + '  •  Stone  ' + (game.inv.stone || 0), x + 16, y + h - 12);
}

// ---- full-screen states ----

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(6,10,8,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 12;
  ctx.fillText(title, VIEW_W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f5ead0';
  ctx.font = '20px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 270 + i * 32));
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = '#1a1206';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Ember glow behind the title.
  const g = ctx.createRadialGradient(VIEW_W / 2, 300, 10, VIEW_W / 2, 300, 420);
  g.addColorStop(0, 'rgba(242,150,40,0.5)');
  g.addColorStop(1, 'rgba(242,150,40,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  overlay(ctx, 'EMBERFALL', [
    'Survive the Long Night — 3 days in the ember-lit forest',
    '',
    'Gather by day. Build by dusk. The wolves own the night.',
    'Survive until dawn of Day 4 to win.',
    '',
    'WASD / Arrows — move      Mouse — aim      Click — attack / gather',
    'E — gather      F — eat berry      Q — crafting      Space — dodge',
    '1–8 — choose inventory slot      P — pause',
    '',
    'Click or press Enter to begin',
  ], '#ffb52e');
  // A little campfire under the title.
  ctx.fillStyle = '#e2701d';
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 22, 560); ctx.quadraticCurveTo(VIEW_W / 2 - 26, 510, VIEW_W / 2, 492);
  ctx.quadraticCurveTo(VIEW_W / 2 + 26, 510, VIEW_W / 2 + 22, 560); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(VIEW_W / 2, 548, 9, 0, Math.PI * 2); ctx.fill();
}

export function drawPause(ctx, game) {
  overlay(ctx, 'PAUSED', [
    'The forest waits. The fire does not.',
    '',
    'Press P or click to keep surviving.',
  ], '#ffe9a8');
}

export function drawWin(ctx, game) {
  overlay(ctx, 'DAWN BREAKS — YOU SURVIVED', [
    `You outlasted 3 nights in the ember forest.`,
    `Wolves driven off: ${game.kills}   •   Gathered: ${game.gathered}   •   Built: ${game.built}`,
    '',
    'The Long Night is over. EMBERFALL is yours.',
    '',
    'Press R to play again',
  ], '#ffd76a');
}

export function drawOver(ctx, game) {
  overlay(ctx, 'THE NIGHT CLAIMED YOU', [
    `You fell on Day ${game.day} at ${clockLabel(game.world)}.`,
    `Wolves driven off: ${game.kills}   •   Gathered: ${game.gathered}   •   Built: ${game.built}`,
    '',
    'The embers fade… but the forest is still there.',
    '',
    'Press R to try again',
  ], '#e05252');
}
