// Procedural sound: every splash, pluck and jingle is synthesized with
// WebAudio at runtime — the game ships no audio files. Ambient water is
// filtered noise that swells like small waves; the music is a slow pentatonic
// pluck line that follows the time of day.

let ctx = null;
let master = null;
let musicGain = null;
let sfxGain = null;
let ambientNodes = null;
let musicTimer = 0;
let noteIndex = 0;

export const audioSettings = { sound: true, music: true, volume: 0.8 };

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = audioSettings.volume;
  master.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.34; musicGain.connect(master);
  startAmbient();
}

export function setVolume(v) {
  audioSettings.volume = v;
  if (master) master.gain.value = v;
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function startAmbient() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(4);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.028;
  lfo.connect(lfoGain); lfoGain.connect(gain.gain);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(); lfo.start();
  ambientNodes = { gain, filter };
}

export function setAmbientMood(rainAmount, nightAmount) {
  if (!ambientNodes) return;
  ambientNodes.gain.gain.value = 0.04 + rainAmount * 0.09;
  ambientNodes.filter.frequency.value = 420 + rainAmount * 900 - nightAmount * 140;
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0, dest = null } = {}) {
  if (!ctx || !audioSettings.sound) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(dest || sfxGain);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function splashNoise(dur, gain, freq) {
  if (!ctx || !audioSettings.sound) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
  const g = ctx.createGain();
  const t0 = ctx.currentTime;
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter); filter.connect(g); g.connect(sfxGain);
  src.start(t0);
}

export const sfx = {
  cast() { tone(900, 0.28, { type: 'sine', gain: 0.05, slideTo: 240 }); },
  plop() { splashNoise(0.22, 0.22, 700); tone(320, 0.16, { gain: 0.1, slideTo: 140 }); },
  nibble() { tone(660, 0.07, { type: 'triangle', gain: 0.06 }); },
  bite() { splashNoise(0.3, 0.3, 1100); tone(1180, 0.14, { type: 'triangle', gain: 0.14 }); tone(1560, 0.2, { type: 'triangle', gain: 0.1, delay: 0.07 }); },
  hookPerfect() { tone(880, 0.12, { type: 'triangle', gain: 0.16 }); tone(1320, 0.22, { type: 'triangle', gain: 0.16, delay: 0.08 }); },
  reelClick() { tone(1900 + Math.random() * 500, 0.03, { type: 'square', gain: 0.018 }); },
  strain() { tone(140, 0.18, { type: 'sawtooth', gain: 0.05, slideTo: 190 }); },
  snap() { splashNoise(0.18, 0.28, 2400); tone(1500, 0.25, { gain: 0.1, slideTo: 300 }); },
  escape() { splashNoise(0.4, 0.2, 900); tone(520, 0.4, { gain: 0.08, slideTo: 220 }); },
  catchJingle(rarityIndex) {
    const base = [523, 587, 659, 784, 1046];
    const notes = rarityIndex >= 3 ? [523, 659, 784, 1046, 1318] : base.slice(0, 3 + Math.min(2, rarityIndex));
    notes.forEach((f, i) => tone(f, 0.42, { type: 'triangle', gain: 0.15, delay: i * 0.09 }));
    splashNoise(0.35, 0.16, 1000);
  },
  coin() { tone(1568, 0.1, { type: 'square', gain: 0.05 }); tone(2093, 0.22, { type: 'square', gain: 0.05, delay: 0.06 }); },
  buy() { tone(784, 0.12, { type: 'triangle', gain: 0.12 }); tone(1046, 0.2, { type: 'triangle', gain: 0.12, delay: 0.07 }); },
  denied() { tone(220, 0.16, { type: 'triangle', gain: 0.1 }); tone(185, 0.22, { type: 'triangle', gain: 0.1, delay: 0.1 }); },
  questDone() { [659, 784, 988, 1318].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.13, delay: i * 0.11 })); },
  levelUp() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.13, delay: i * 0.1 })); },
  uiClick() { tone(740, 0.05, { type: 'triangle', gain: 0.05 }); },
  thunder() { splashNoise(1.4, 0.32, 140); },
  birdChirp() { const f = 2400 + Math.random() * 900; tone(f, 0.09, { gain: 0.03, slideTo: f * 1.3 }); tone(f * 1.1, 0.08, { gain: 0.025, delay: 0.13, slideTo: f * 0.9 }); },
};

// Slow pentatonic plucks; call every frame with dt and a 0..1 night factor.
const SCALE_DAY = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3];
const SCALE_NIGHT = [220.0, 261.6, 293.7, 329.6, 392.0, 440.0];
export function updateMusic(dt, nightAmount) {
  if (!ctx || !audioSettings.music || !audioSettings.sound) return;
  musicTimer -= dt;
  if (musicTimer > 0) return;
  musicTimer = 1.6 + Math.random() * 2.4;
  const scale = nightAmount > 0.5 ? SCALE_NIGHT : SCALE_DAY;
  noteIndex = Math.max(0, Math.min(scale.length - 1, noteIndex + [ -2, -1, -1, 0, 1, 1, 2 ][Math.floor(Math.random() * 7)]));
  tone(scale[noteIndex], 1.8, { type: 'triangle', gain: 0.1, dest: musicGain });
  if (Math.random() < 0.3) tone(scale[noteIndex] / 2, 2.6, { type: 'sine', gain: 0.07, dest: musicGain });
}
