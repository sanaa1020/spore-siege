// Bullets: creation (cap owner), swept stepping, split, drawing.
import { config } from './config.js';
import { stepBullet, playRect } from './collision.js';

// spec: {x, y, angle, speed, r, dmg, canSplit, hasSplit, bounce, age}
// Returns false when the live-bullet cap refuses the spawn.
export function spawnBullet(state, spec) {
  if (state.bullets.length >= config.bullet.maxLive) return false;
  const speed = spec.speed;
  state.bullets.push({
    x: spec.x,
    y: spec.y,
    vx: Math.cos(spec.angle) * speed,
    vy: Math.sin(spec.angle) * speed,
    r: spec.r,
    dmg: spec.dmg,
    bounce: spec.bounce || 0,
    age: spec.age || 0,
    canSplit: !!spec.canSplit,
    hasSplit: !!spec.hasSplit,
    ignoreId: 0,
    ignoreT: 0,
    dead: false,
    trail: [],
  });
  return true;
}

function rotate(b, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const vx = b.vx * c - b.vy * s;
  const vy = b.vx * s + b.vy * c;
  b.vx = vx;
  b.vy = vy;
}

// Called whenever a bullet's bounce count has just increased.
export function registerBounce(state, b) {
  state.events.push({ type: 'bounce', x: b.x, y: b.y, bounce: b.bounce });
  if (b.canSplit && !b.hasSplit) {
    b.hasSplit = true;
    const speed = Math.hypot(b.vx, b.vy);
    const ang = Math.atan2(b.vy, b.vx);
    const half = config.cards.splitAngle;
    spawnBullet(state, {
      x: b.x, y: b.y, angle: ang + half, speed, r: b.r, dmg: b.dmg,
      canSplit: true, hasSplit: true, bounce: b.bounce, age: b.age,
    });
    rotate(b, -half);
  }
}

export function updateBullets(state, dt) {
  const rect = playRect();
  const stumps = config.arena.stumps;
  const cfg = config.bullet;
  const count = state.bullets.length; // children spawned this frame are stepped next frame
  for (let i = 0; i < count; i++) {
    const b = state.bullets[i];
    if (b.dead) continue;
    b.age += dt;
    if (b.ignoreT > 0) b.ignoreT -= dt;
    if (b.age >= cfg.life) { b.dead = true; continue; }
    const dist = Math.hypot(b.vx, b.vy) * dt;
    const n = Math.min(cfg.maxSubsteps, Math.max(1, Math.ceil(dist / cfg.maxStep)));
    const h = dt / n;
    for (let k = 0; k < n && !b.dead; k++) {
      const res = stepBullet(b, h, rect, stumps);
      if (res.bounced) registerBounce(state, b);
    }
    if (b.dead) {
      state.events.push({ type: 'bulletBreak', x: b.x, y: b.y });
    } else {
      b.trail.push(b.x, b.y);
      if (b.trail.length > cfg.trailLen * 2) b.trail.splice(0, 2);
    }
  }
  state.bullets = state.bullets.filter((b) => !b.dead);
}

export function drawBullets(ctx, state) {
  ctx.lineCap = 'round';
  for (const b of state.bullets) {
    const col = config.bounce[b.bounce].color;
    const t = b.trail;
    const n = t.length / 2;
    ctx.strokeStyle = col;
    for (let i = 1; i < n; i++) {
      ctx.globalAlpha = (i / n) * 0.6;
      ctx.lineWidth = b.r * 2 * (i / n);
      ctx.beginPath();
      ctx.moveTo(t[(i - 1) * 2], t[(i - 1) * 2 + 1]);
      ctx.lineTo(t[i * 2], t[i * 2 + 1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,20,0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}
