// EMBERFALL — audio.js
// All sound is synthesized with the Web Audio API — oscillators and noise,
// no sound files, no network. A tiny fire crackle, chops, bites and chimes.

export function createAudio() {
  return { ctx: null, master: null, muted: false, crackleTimer: 0 };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.25;
    audio.master.connect(audio.ctx.destination);
    return audio.ctx;
  } catch {
    return null;
  }
}

export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(audio, freq, dur, type, vol, slideTo) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol || 0.2, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(audio, dur, vol, lowpass) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass || 1200;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol || 0.2, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start(t);
}

export const sfx = {
  chop(audio) { tone(audio, 180, 0.09, 'square', 0.16, 90); noiseBurst(audio, 0.06, 0.12, 900); },
  pickup(audio) { tone(audio, 660, 0.1, 'sine', 0.16, 990); },
  craft(audio) { tone(audio, 440, 0.12, 'triangle', 0.18); tone(audio, 660, 0.14, 'triangle', 0.14); },
  bite(audio) { noiseBurst(audio, 0.18, 0.3, 500); tone(audio, 120, 0.2, 'sawtooth', 0.2, 60); },
  hit(audio) { tone(audio, 220, 0.1, 'square', 0.2, 110); },
  howl(audio) { tone(audio, 520, 0.9, 'sine', 0.1, 780); tone(audio, 780, 0.9, 'sine', 0.05, 1040); },
  eat(audio) { tone(audio, 330, 0.08, 'sine', 0.15, 440); },
  win(audio) { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(audio, f, 0.35, 'triangle', 0.18), i * 140)); },
  lose(audio) { tone(audio, 220, 0.8, 'sawtooth', 0.14, 55); },
  dawn(audio) { tone(audio, 392, 0.5, 'sine', 0.12, 587); },
};

// Occasional fire crackle while near a lit campfire.
export function updateAmbience(audio, game, dt) {
  if (!audio.ctx || audio.muted) return;
  audio.crackleTimer -= dt;
  if (audio.crackleTimer > 0) return;
  audio.crackleTimer = 0.25 + Math.random() * 0.5;
  const near = game.world.structures.some((s) => s.type === 'fire' && s.lit
    && Math.hypot(s.x - game.player.x, s.y - game.player.y) < 320);
  if (near && Math.random() < 0.5) noiseBurst(audio, 0.05, 0.05 + Math.random() * 0.06, 2400);
}
