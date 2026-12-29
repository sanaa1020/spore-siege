// Enemies: types, AI, shell, spawner with warnings, shockwave, drawing.
import { config } from './config.js';
import { pushOutOfCircle, clampToRect, playRect } from './collision.js';
import { burst, shake, showHint } from './effects.js';
import { spawnGem } from './upgrades.js';

export function createEnemy(state, type, x, y) {
  const def = config.enemies[type];
  const hp = def.hp * (1 + config.spawn.hpRampPerMin * (state.time / 60));
  return {
    id: state.nextId++, type, x, y, r: def.r, hp, maxHp: hp, speed: def.speed,
    dmg: def.dmg, xp: def.xp, flash: 0, kx: 0, ky: 0, facing: 0, bob: Math.random() * 6, dead: false,
  };
}

export function damageEnemy(state, e, amount) {
  if (e.dead) return false;
  e.hp -= amount;
  e.flash = config.enemy.flashTime;
  if (e.hp > 0) {
    state.events.push({ type: 'enemyHit', x: e.x, y: e.y });
    return false;
  }
  e.dead = true;
  state.kills++;
  const heal = config.player.killHeal;
  const pl = state.player;
  if (state.kills % heal.every === 0 && pl.hp > 0) {
    pl.hp = Math.min(pl.stats.maxHp, pl.hp + heal.amount);
    burst(state, pl.x, pl.y, '#4af0a0', 10, 90, 0.5, 3);
  }
  spawnGem(state, e.x, e.y, e.xp);
  burst(state, e.x, e.y, config.enemies[e.type].color, 12, 170, 0.5, 3);
  shake(state, config.fx.killShake.mag, config.fx.killShake.dur);
  state.events.push({ type: 'enemyDie', x: e.x, y: e.y });
  return true;
}

export function updateEnemies(state, dt) {
  state.enemies = state.enemies.filter((e) => !e.dead);
  const p = state.player;
  const cell = config.enemy.separationCell;
  const grid = new Map();
  for (const e of state.enemies) {
    const key = Math.floor(e.x / cell) * 1000 + Math.floor(e.y / cell);
    let a = grid.get(key);
    if (!a) { a = []; grid.set(key, a); }
    a.push(e);
  }
  const rect = playRect();
  const decay = Math.max(0, 1 - config.enemy.knockDecay * dt);
  for (const e of state.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.facing = Math.atan2(dy, dx);
    let vx = (dx / d) * e.speed;
    let vy = (dy / d) * e.speed;
    const cx = Math.floor(e.x / cell);
    const cy = Math.floor(e.y / cell);
    for (let ix = cx - 1; ix <= cx + 1; ix++) {
      for (let iy = cy - 1; iy <= cy + 1; iy++) {
        const list = grid.get(ix * 1000 + iy);
        if (!list) continue;
        for (const o of list) {
          if (o === e) continue;
          const ox = e.x - o.x;
          const oy = e.y - o.y;
          const od = Math.hypot(ox, oy);
          const min = e.r + o.r;
          if (od < min && od > 1e-6) {
            vx += (ox / od) * config.enemy.separationPush;
            vy += (oy / od) * config.enemy.separationPush;
          }
        }
      }
    }
    vx += e.kx;
    vy += e.ky;
    e.kx *= decay;
    e.ky *= decay;
    e.x += vx * dt;
    e.y += vy * dt;
    for (const st of config.arena.stumps) pushOutOfCircle(e, st);
    clampToRect(e, rect);
    if (e.flash > 0) e.flash -= dt;
  }
}

// --- Spawner ---

export function pickType(t, rng) {
  const types = Object.keys(config.enemies).filter((k) => t >= config.enemies[k].unlock);
  let total = 0;
  for (const k of types) total += config.enemies[k].weight;
  let r = rng() * total;
  for (const k of types) {
    r -= config.enemies[k].weight;
    if (r <= 0) return k;
  }
  return types[types.length - 1];
}

export function spawnInterval(t) {
  const s = config.spawn;
  return Math.max(s.minInterval, s.startInterval - s.ramp * t);
}

export function groupSize(t) {
  return 1 + Math.floor((t / 60) * config.spawn.groupGrowthPerMin);
}

function edgePoint(state, rng) {
  const rect = playRect(config.enemy.spawnInset);
  let x = 0;
  let y = 0;
  for (let i = 0; i <= config.spawn.rerolls; i++) {
    const side = Math.floor(rng() * 4);
    const u = rng();
    if (side === 0) { x = rect.minX + u * (rect.maxX - rect.minX); y = rect.minY; }
    else if (side === 1) { x = rect.minX + u * (rect.maxX - rect.minX); y = rect.maxY; }
    else if (side === 2) { x = rect.minX; y = rect.minY + u * (rect.maxY - rect.minY); }
    else { x = rect.maxX; y = rect.minY + u * (rect.maxY - rect.minY); }
    if (Math.hypot(x - state.player.x, y - state.player.y) > config.enemy.minSpawnDistFromPip) break;
  }
  return { x, y };
}

export function updateSpawner(state, dt, rng) {
  const t = state.time;
  if (!state.shellHintShown && t >= config.shellcap.startTime) {
    state.shellHintShown = true;
    showHint(state, config.shellcap.hint, config.shellcap.hintTime);
  }
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    state.spawnTimer += spawnInterval(t);
    const n = groupSize(t);
    for (let i = 0; i < n; i++) {
      if (state.enemies.length + state.warnings.length >= config.spawn.maxAlive) break;
      const pt = edgePoint(state, rng);
      state.warnings.push({ x: pt.x, y: pt.y, type: pickType(t, rng), t: config.spawn.warnTime });
    }
  }
  const keep = [];
  for (const w of state.warnings) {
    w.t -= dt;
    if (w.t <= 0) state.enemies.push(createEnemy(state, w.type, w.x, w.y));
    else keep.push(w);
  }
  state.warnings = keep;
}

// --- Shockwave ---

export function updateShockwaves(state, dt) {
  const sw = config.shockwave;
  for (const w of state.shockwaves) {
    w.t += dt;
    const radius = sw.radius * Math.min(1, w.t / sw.time);
    for (const e of state.enemies) {
      if (e.dead || w.hit.has(e.id)) continue;
      const dx = e.x - w.x;
      const dy = e.y - w.y;
      const d = Math.hypot(dx, dy);
      if (d <= radius + e.r) {
        w.hit.add(e.id);
        const n = d || 1;
        e.kx += (dx / n) * sw.knockback;
        e.ky += (dy / n) * sw.knockback;
        damageEnemy(state, e, sw.damage);
      }
    }
  }
  state.shockwaves = state.shockwaves.filter((w) => w.t < sw.time);
}

export function drawShockwaves(ctx, state) {
  const sw = config.shockwave;
  for (const w of state.shockwaves) {
    const k = Math.min(1, w.t / sw.time);
    ctx.strokeStyle = `rgba(255,255,255,${1 - k})`;
    ctx.lineWidth = 10 * (1 - k) + 2;
    ctx.beginPath();
    ctx.arc(w.x, w.y, sw.radius * k, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// --- Drawing ---

export function drawWarnings(ctx, state) {
  for (const w of state.warnings) {
    const k = 1 - w.t / config.spawn.warnTime;
    const pulse = 10 + 6 * Math.sin(k * 18);
    ctx.strokeStyle = '#ff4d4d';
    ctx.fillStyle = `rgba(255,77,77,${0.25 + 0.3 * k})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w.x, w.y, pulse + 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', w.x, w.y + 6);
  }
}

function capColor(e) {
  return e.flash > 0 ? '#ffffff' : config.enemies[e.type].color;
}

export function drawEnemies(ctx, state) {
  for (const e of state.enemies) drawMushroom(ctx, e, state.time);
}

function drawMushroom(ctx, e, time) {
  const r = e.r;
  const wob = Math.sin(time * 8 + e.bob) * 1.5;
  const x = e.x;
  const y = e.y + wob * 0.3;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, e.y + r * 0.9, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  // stem
  ctx.fillStyle = config.palette.stem;
  ctx.strokeStyle = '#8a7a5a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.35, r * 0.55, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // cap
  ctx.fillStyle = capColor(e);
  ctx.strokeStyle = 'rgba(30,10,40,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.9, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // spots
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const spots = e.type === 'puffball' ? 2 : 3;
  for (let i = 0; i < spots; i++) {
    ctx.beginPath();
    ctx.arc(x + (i - (spots - 1) / 2) * r * 0.5, y - r * (0.35 + (i % 2) * 0.2), r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.type === 'puffball') {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i / 4) * Math.PI;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 0.95, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.type === 'boulder') {
    ctx.fillStyle = '#6b4526';
    for (const [ox, oy] of [[-0.5, -0.1], [0.45, -0.2], [0, -0.6]]) {
      ctx.beginPath();
      ctx.arc(x + ox * r, y + oy * r, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // angry eyes
  const ey = y + r * 0.25;
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(x + sx * r * 0.3, ey, r * 0.2, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(x + sx * r * 0.3 + Math.cos(e.facing) * 1.5, ey + Math.sin(e.facing) * 1.5, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + sx * r * 0.55, ey - r * 0.38);
    ctx.lineTo(x + sx * r * 0.1, ey - r * 0.2);
    ctx.stroke();
  }
  if (e.type === 'shellcap') {
    // hard shell plate around the cap, drawn thick and grey
    ctx.strokeStyle = '#7d8590';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y + r * 0.1, r + 3, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c8cfd8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + r * 0.1, r + 3, Math.PI * 1.1, Math.PI * 1.6);
    ctx.stroke();
    ctx.strokeStyle = '#5a6068';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y + r * 0.1, r + 6, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  // hp bar for tougher enemies
  if (e.hp < e.maxHp && (e.type === 'boulder' || e.type === 'shellcap')) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - r, e.y - r - 10, r * 2, 4);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(x - r, e.y - r - 10, r * 2 * Math.max(0, e.hp / e.maxHp), 4);
  }
}
