// audio.js — all sounds are synthesized with WebAudio: no audio files,
// no network. A tiny synth for chops, sizzles, dings and fanfares.
let ctx = null;
let muted = false;
let musicTimer = null;

export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
  return ctx;
}

export function setMuted(value) { muted = !!value; }
export function isMuted() { return muted; }

function tone(freq, duration, type, gain, when, slideTo) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain || 0.15, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + duration + 0.05);
}

function noise(duration, gain, filterFreq, when) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (when || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = filterFreq || 3000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  src.connect(filter); filter.connect(g); g.connect(ctx.destination);
  src.start(t0);
}

export const SOUNDS = {
  click() { tone(660, 0.07, 'triangle', 0.12); },
  add() { noise(0.09, 0.16, 2400); tone(520, 0.09, 'triangle', 0.1, 0.02); },
  wrong() { tone(160, 0.22, 'sawtooth', 0.14, 0, 110); },
  cookStart() { noise(0.5, 0.1, 5200); tone(220, 0.3, 'sine', 0.06, 0, 440); },
  cookedPerfect() { tone(880, 0.12, 'sine', 0.16); tone(1318, 0.2, 'sine', 0.16, 0.09); },
  cookedGood() { tone(784, 0.14, 'sine', 0.14); },
  burnt() { tone(140, 0.4, 'sawtooth', 0.16, 0, 70); noise(0.3, 0.1, 800); },
  ready() { tone(988, 0.12, 'sine', 0.15); tone(1175, 0.18, 'sine', 0.15, 0.08); },
  serve() {
    tone(523, 0.12, 'triangle', 0.16); tone(659, 0.12, 'triangle', 0.16, 0.09);
    tone(784, 0.16, 'triangle', 0.16, 0.18); tone(1047, 0.3, 'triangle', 0.18, 0.27);
  },
  order() { tone(440, 0.1, 'square', 0.06); tone(587, 0.12, 'square', 0.06, 0.09); },
  expire() { tone(330, 0.25, 'sawtooth', 0.12, 0, 220); tone(220, 0.35, 'sawtooth', 0.12, 0.15, 140); },
  dayComplete() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 'triangle', 0.16, i * 0.12));
  },
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.14, i * 0.16));
  },
};

export function playSound(name) {
  ensureAudio();
  if (SOUNDS[name]) SOUNDS[name]();
}

// A gentle gamelan-ish loop: soft plucked notes over a low drone. Runs on
// a timer while playing; stopped on pause / title / game over.
export function startMusic() {
  if (!ctx || musicTimer) return;
  const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  let step = 0;
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    if (step % 8 === 0) tone(130.81, 1.6, 'sine', 0.05);
    if (step % 2 === 0) {
      const f = scale[Math.floor(Math.random() * scale.length)];
      tone(f, 0.5, 'triangle', 0.045);
    }
    step++;
  }, 420);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
