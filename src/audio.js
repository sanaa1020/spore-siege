// Web Audio synthesized sound effects. Created lazily after the first user gesture.
import { config } from './config.js';

let ctx = null;
let master = null;
let muted = false;
let broken = false;
const lastPlay = {};

export function unlock() {
  if (ctx || broken) {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { broken = true; return; }
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : config.audio.master;
    master.connect(ctx.destination);
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch (err) {
    broken = true;
    console.warn('Audio unavailable');
  }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : config.audio.master;
}

export function isMuted() {
  return muted;
}

function tone(type, f0, f1, dur, vol, delay = 0) {
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol, f0 = 2000, f1 = 300) {
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.setValueAtTime(f0, t);
  filt.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filt);
  filt.connect(g);
  g.connect(master);
  src.start(t);
}

const SOUNDS = {
  shoot: () => tone('square', 520, 300, 0.07, 0.12),
  bounce: (n) => tone('triangle', 400 + 150 * (n || 1), 500 + 200 * (n || 1), 0.1, 0.2),
  deflect: () => tone('square', 1400, 900, 0.08, 0.15),
  enemyHit: () => tone('sawtooth', 220, 140, 0.06, 0.12),
  enemyDie: () => noise(0.18, 0.25),
  hurt: () => tone('sawtooth', 160, 60, 0.3, 0.35),
  dash: () => tone('sine', 300, 900, 0.15, 0.25),
  absorb: () => tone('sine', 900, 1500, 0.08, 0.2),
  shockwave: () => noise(0.5, 0.5, 4000, 100),
  gem: () => tone('sine', 880, 1320, 0.06, 0.12),
  levelup: () => { [520, 660, 780, 1040].forEach((f, i) => tone('triangle', f, f, 0.14, 0.25, i * 0.09)); },
  pick: () => tone('triangle', 700, 1100, 0.12, 0.25),
  win: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone('triangle', f, f, 0.2, 0.3, i * 0.12)); },
  lose: () => { [400, 330, 262, 196].forEach((f, i) => tone('sawtooth', f, f * 0.9, 0.25, 0.25, i * 0.15)); },
};

export function play(name, arg) {
  if (!ctx || broken || muted) return;
  const now = ctx.currentTime;
  if (lastPlay[name] !== undefined && now - lastPlay[name] < config.audio.minGap) return;
  lastPlay[name] = now;
  try {
    SOUNDS[name](arg);
  } catch (err) {
    broken = true;
    console.warn('Audio failed');
  }
}
