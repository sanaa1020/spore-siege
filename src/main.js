// Bootstrap, game loop, state machine, canvas scaling and wiring.
import { config } from './config.js';
import { input, initInput, moveVector, wasPressed, endFrame } from './input.js';
import { drawArena } from './arena.js';
import { createPlayer, updatePlayer, drawPlayer } from './player.js';
import { updateBullets, drawBullets } from './bullets.js';
import {
  updateEnemies, updateSpawner, updateShockwaves, drawEnemies, drawWarnings, drawShockwaves,
} from './enemies.js';
import { resolveBulletsVsEnemies, resolveBulletsVsPlayer, resolveEnemyContact } from './collision.js';
import { offerCards, applyCard, updateGems, drawGems } from './upgrades.js';
import {
  updateEffects, drawParticles, drawFlash, drawHint, shakeOffset,
} from './effects.js';
import {
  drawHUD, drawStart, drawPaused, drawLevelUp, drawEnd, cardAt,
} from './ui.js';
import { loadBest, saveBest, isBetter } from './storage.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const wrapEl = document.getElementById('game-wrap');
const gate = document.getElementById('gate');
const muteBtn = document.getElementById('mute-btn');
const fsBtn = document.getElementById('fs-btn');

let best = loadBest();
let state = createState('start');
const reported = new Set();

function createState(mode) {
  return {
    mode,
    time: 0,
    player: createPlayer(),
    bullets: [],
    enemies: [],
    warnings: [],
    gems: [],
    shockwaves: [],
    particles: [],
    events: [],
    cards: [],
    kills: 0,
    level: 1,
    xp: 0,
    pendingLevels: 0,
    spawnTimer: config.spawn.firstDelay,
    shellHintShown: false,
    nextId: 1,
    shake: { t: 0, dur: 1, mag: 0 },
    flash: 0,
    hint: null,
    newBest: false,
  };
}

function restart() {
  state = createState('playing');
}

// --- Canvas scaling ---

function resize() {
  const iw = window.innerWidth;
  const ih = window.innerHeight;
  const scale = Math.min(iw / config.canvas.w, ih / config.canvas.h);
  wrapEl.style.width = `${Math.floor(config.canvas.w * scale)}px`;
  wrapEl.style.height = `${Math.floor(config.canvas.h * scale)}px`;
}
window.addEventListener('resize', resize);
document.addEventListener('fullscreenchange', resize);
document.addEventListener('webkitfullscreenchange', resize);
resize();

// --- Page wiring ---

initInput(canvas);

function startPlaying() {
  gate.style.display = 'none';
  audio.unlock();
  canvas.focus();
}
gate.addEventListener('click', startPlaying);
canvas.addEventListener('mousedown', () => audio.unlock());
window.addEventListener('keydown', () => audio.unlock());

for (const btn of [muteBtn, fsBtn]) {
  btn.tabIndex = -1;
  btn.addEventListener('mousedown', (e) => e.preventDefault());
}
muteBtn.addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  muteBtn.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';
  canvas.focus();
});
if (!(wrapEl.requestFullscreen || wrapEl.webkitRequestFullscreen)) {
  fsBtn.disabled = true;
}
fsBtn.addEventListener('click', () => {
  try {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (fsEl) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      const req = wrapEl.requestFullscreen || wrapEl.webkitRequestFullscreen;
      const res = req.call(wrapEl);
      if (res && res.catch) res.catch(() => {});
    }
  } catch (err) {
    /* fullscreen not available; ignore */
  }
  canvas.focus();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'playing') state.mode = 'paused';
});

// --- Game flow ---

function endRun(won) {
  state.mode = won ? 'victory' : 'gameover';
  const rec = { time: state.time, kills: state.kills, won };
  if (isBetter(rec, best)) {
    state.newBest = true;
    best = rec;
    saveBest(rec);
  }
  audio.play(won ? 'win' : 'lose');
}

function enterLevelUp() {
  state.cards = offerCards(Math.random);
  state.mode = 'levelup';
  audio.play('levelup');
}

function pickCard(i) {
  const card = state.cards[i];
  if (!card) return;
  applyCard(state, card);
  state.pendingLevels--;
  audio.play('pick');
  if (state.pendingLevels > 0) state.cards = offerCards(Math.random);
  else state.mode = 'playing';
}

function handleInput() {
  const s = state;
  if (wasPressed('KeyR') && s.mode !== 'start') { restart(); return; }
  switch (s.mode) {
    case 'start':
      if (wasPressed('Enter') || wasPressed('Space') || input.clicks.length) {
        restart();
        input.pressed.delete('Space'); // do not dash on the starting keypress
      }
      break;
    case 'playing':
      if (wasPressed('KeyP') || wasPressed('Escape')) s.mode = 'paused';
      break;
    case 'paused':
      if (wasPressed('KeyP') || wasPressed('Escape')) s.mode = 'playing';
      break;
    case 'levelup': {
      for (let i = 0; i < s.cards.length; i++) {
        if (wasPressed(`Digit${i + 1}`) || wasPressed(`Numpad${i + 1}`)) { pickCard(i); return; }
      }
      for (const c of input.clicks) {
        const i = cardAt(s.cards.length, c.x, c.y);
        if (i >= 0) { pickCard(i); return; }
      }
      break;
    }
    case 'gameover':
    case 'victory':
      if (wasPressed('Enter') || input.clicks.length) restart();
      break;
    default:
  }
}

function drainEvents() {
  for (const ev of state.events) {
    switch (ev.type) {
      case 'bounce': audio.play('bounce', ev.bounce); break;
      case 'shoot': audio.play('shoot'); break;
      case 'deflect': audio.play('deflect'); break;
      case 'enemyHit': audio.play('enemyHit'); break;
      case 'enemyDie': audio.play('enemyDie'); break;
      case 'hurt': audio.play('hurt'); break;
      case 'dash': audio.play('dash'); break;
      case 'absorb': audio.play('absorb'); break;
      case 'shockwave': audio.play('shockwave'); break;
      case 'gem': audio.play('gem'); break;
      default:
    }
  }
  state.events.length = 0;
}

function simulate(dt) {
  const s = state;
  s.time += dt;
  const mv = moveVector();
  updatePlayer(s, dt, {
    mx: mv.mx, my: mv.my, aimX: input.mouse.x, aimY: input.mouse.y, dash: wasPressed('Space'),
  });
  updateSpawner(s, dt, Math.random);
  updateEnemies(s, dt);
  updateBullets(s, dt);
  resolveBulletsVsEnemies(s);
  resolveBulletsVsPlayer(s);
  resolveEnemyContact(s);
  updateShockwaves(s, dt);
  updateGems(s, dt);
  updateEffects(s, dt);
  if (s.player.hp <= 0) endRun(false);
  else if (s.time >= config.game.winTime) endRun(true);
  else if (s.pendingLevels > 0) enterLevelUp();
}

// --- Render ---

function render() {
  const s = state;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, config.canvas.w, config.canvas.h);
  ctx.save();
  const off = shakeOffset(s);
  ctx.translate(off.x, off.y);
  drawArena(ctx);
  drawGems(ctx, s);
  drawWarnings(ctx, s);
  drawEnemies(ctx, s);
  drawBullets(ctx, s);
  drawPlayer(ctx, s);
  drawShockwaves(ctx, s);
  drawParticles(ctx, s);
  ctx.restore();
  drawFlash(ctx, s);
  if (s.mode !== 'start') drawHUD(ctx, s);
  drawHint(ctx, s);
  switch (s.mode) {
    case 'start': drawStart(ctx, best); break;
    case 'paused': drawPaused(ctx); break;
    case 'levelup': drawLevelUp(ctx, s, input.mouse); break;
    case 'gameover': drawEnd(ctx, s, best, false); break;
    case 'victory': drawEnd(ctx, s, best, true); break;
    default:
  }
}

// --- Loop ---

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, config.game.maxDt);
  last = now;
  try {
    handleInput();
    if (state.mode === 'playing') simulate(dt);
    else if (state.mode === 'gameover' || state.mode === 'victory') updateEffects(state, dt);
    drainEvents();
    render();
  } catch (err) {
    if (!reported.has(err.message)) {
      reported.add(err.message);
      console.error(err);
    }
  }
  endFrame();
}
requestAnimationFrame(frame);
