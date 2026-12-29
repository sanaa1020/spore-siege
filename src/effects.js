// Particles, screen shake, hit flash and hint text. No DOM access.
import { config } from './config.js';

export function spawnParticle(state, p) {
  if (state.particles.length >= config.fx.maxParticles) return;
  state.particles.push(p);
}

export function burst(state, x, y, color, count, speed, life = 0.5, size = 3) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    spawnParticle(state, {
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: life * (0.6 + Math.random() * 0.4), maxLife: life, size, color,
    });
  }
}

export function shake(state, mag, dur) {
  const s = state.shake;
  if (s.t <= 0 || mag >= s.mag * (s.t / s.dur)) {
    s.mag = mag;
    s.dur = dur;
    s.t = dur;
  }
}

export function shakeOffset(state) {
  const s = state.shake;
  if (s.t <= 0) return { x: 0, y: 0 };
  const k = (s.t / s.dur) * s.mag;
  return { x: (Math.random() * 2 - 1) * k, y: (Math.random() * 2 - 1) * k };
}

export function showHint(state, text, dur) {
  state.hint = { text, t: dur, dur };
}

export function updateEffects(state, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - Math.min(1, 3 * dt);
    p.vy *= 1 - Math.min(1, 3 * dt);
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.shake.t > 0) state.shake.t -= dt;
  if (state.flash > 0) state.flash -= dt;
  if (state.hint) {
    state.hint.t -= dt;
    if (state.hint.t <= 0) state.hint = null;
  }
}

export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawFlash(ctx, state) {
  if (state.flash <= 0) return;
  ctx.fillStyle = `rgba(255,40,40,${config.fx.flashAlpha * (state.flash / config.fx.flashTime)})`;
  ctx.fillRect(0, 0, config.canvas.w, config.canvas.h);
}

export function drawHint(ctx, state) {
  const h = state.hint;
  if (!h) return;
  const fade = config.fx.hintFade;
  const a = Math.min(1, h.t / fade, (h.dur - h.t) / fade + 0.001);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(h.text).width + 28;
  const x = config.canvas.w / 2;
  ctx.fillStyle = 'rgba(30,20,50,0.85)';
  ctx.fillRect(x - w / 2, 70, w, 36);
  ctx.fillStyle = '#fff3a0';
  ctx.fillText(h.text, x, 94);
  ctx.restore();
}
