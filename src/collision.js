// Collision helpers (pure geometry) and cross-entity resolvers.
import { config } from './config.js';
import { damageEnemy } from './enemies.js';
import { registerBounce } from './bullets.js';
import { damagePlayer, addAbsorb } from './player.js';
import { burst } from './effects.js';

export function playRect(pad = 0) {
  const w = config.arena.wall + pad;
  return { minX: w, maxX: config.canvas.w - w, minY: w, maxY: config.canvas.h - w };
}

export function circleHit(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const rr = a.r + b.r;
  return dx * dx + dy * dy <= rr * rr;
}

// Reflect velocity (vx,vy) about unit normal (nx,ny).
export function reflect(vx, vy, nx, ny) {
  const d = vx * nx + vy * ny;
  return [vx - 2 * d * nx, vy - 2 * d * ny];
}

// Push entity {x,y,r} out of circle {x,y,r}; returns true if it moved.
export function pushOutOfCircle(e, c, eps = 0) {
  const dx = e.x - c.x;
  const dy = e.y - c.y;
  const rr = e.r + c.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return false;
  const d = Math.sqrt(d2);
  const nx = d > 1e-6 ? dx / d : 1;
  const ny = d > 1e-6 ? dy / d : 0;
  e.x = c.x + nx * (rr + eps);
  e.y = c.y + ny * (rr + eps);
  return true;
}

// Clamp entity {x,y,r} inside the playable rect; returns true if it moved.
export function clampToRect(e, rect) {
  const ox = e.x;
  const oy = e.y;
  e.x = Math.min(rect.maxX - e.r, Math.max(rect.minX + e.r, e.x));
  e.y = Math.min(rect.maxY - e.r, Math.max(rect.minY + e.r, e.y));
  return e.x !== ox || e.y !== oy;
}

// One substep of bullet motion. Owns bounce counting, the bounce cap and the arena clamp.
export function stepBullet(b, dt, rect, stumps) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  let hit = false;
  if (b.x < rect.minX + b.r) { b.x = rect.minX + b.r; b.vx = Math.abs(b.vx); hit = true; }
  else if (b.x > rect.maxX - b.r) { b.x = rect.maxX - b.r; b.vx = -Math.abs(b.vx); hit = true; }
  if (b.y < rect.minY + b.r) { b.y = rect.minY + b.r; b.vy = Math.abs(b.vy); hit = true; }
  else if (b.y > rect.maxY - b.r) { b.y = rect.maxY - b.r; b.vy = -Math.abs(b.vy); hit = true; }
  for (let i = 0; i < stumps.length; i++) {
    const s = stumps[i];
    const dx = b.x - s.x;
    const dy = b.y - s.y;
    const rr = s.r + b.r;
    if (dx * dx + dy * dy < rr * rr) {
      const d = Math.sqrt(dx * dx + dy * dy);
      let nx;
      let ny;
      if (d > 1e-6) { nx = dx / d; ny = dy / d; }
      else { const sp = Math.hypot(b.vx, b.vy) || 1; nx = -b.vx / sp; ny = -b.vy / sp; }
      b.x = s.x + nx * (rr + config.bullet.pushEpsilon);
      b.y = s.y + ny * (rr + config.bullet.pushEpsilon);
      if (b.vx * nx + b.vy * ny < 0) {
        const r = reflect(b.vx, b.vy, nx, ny);
        b.vx = r[0];
        b.vy = r[1];
      }
      hit = true;
    }
  }
  if (!hit) return { bounced: false, dead: false };
  // Pushing out of a stump may leave the bullet beyond a wall; keep it inside.
  b.x = Math.min(rect.maxX - b.r, Math.max(rect.minX + b.r, b.x));
  b.y = Math.min(rect.maxY - b.r, Math.max(rect.minY + b.r, b.y));
  if (b.bounce >= config.bullet.maxBounces) {
    b.dead = true;
    return { bounced: false, dead: true };
  }
  b.bounce++;
  return { bounced: true, dead: false };
}

export function resolveBulletsVsEnemies(state) {
  const shellDef = config.shellcap;
  for (const b of state.bullets) {
    if (b.dead) continue;
    for (const e of state.enemies) {
      if (e.dead || !circleHit(b, e)) continue;
      if (e.type === 'shellcap' && b.bounce === 0) {
        if (b.ignoreId === e.id && b.ignoreT > 0) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        const nx = dx / d;
        const ny = dy / d;
        let r = reflect(b.vx, b.vy, nx, ny);
        if (r[0] * nx + r[1] * ny <= 0) {
          // Bullet was already moving away; send it straight out so it leaves the shell.
          const sp = Math.hypot(b.vx, b.vy);
          r = [nx * sp, ny * sp];
        }
        b.vx = r[0];
        b.vy = r[1];
        b.x = e.x + nx * (e.r + b.r + config.bullet.pushEpsilon);
        b.y = e.y + ny * (e.r + b.r + config.bullet.pushEpsilon);
        b.bounce = 1;
        b.ignoreId = e.id;
        b.ignoreT = shellDef.deflectCooldown;
        e.flash = config.enemy.flashTime;
        burst(state, b.x, b.y, '#d8d8d8', 6, 120, 0.3, 2);
        state.events.push({ type: 'deflect', x: b.x, y: b.y });
        registerBounce(state, b);
        break;
      }
      const dmg = b.dmg * config.bounce[b.bounce].dmgMult;
      b.dead = true;
      burst(state, b.x, b.y, config.bounce[b.bounce].color, 5, 110, 0.3, 2);
      damageEnemy(state, e, dmg);
      break;
    }
  }
}

export function resolveBulletsVsPlayer(state) {
  const p = state.player;
  for (const b of state.bullets) {
    if (b.dead || b.bounce < 1 || b.age < config.bullet.selfSafeTime) continue;
    if (!circleHit(b, p)) continue;
    if (p.dashTimer > 0) {
      b.dead = true;
      burst(state, b.x, b.y, '#9ff', 6, 140, 0.3, 2);
      state.events.push({ type: 'absorb', x: b.x, y: b.y });
      addAbsorb(state);
      continue;
    }
    if (p.invuln > 0 || p.dashInv > 0) continue; // passes through
    const amount = config.bounce[b.bounce].pipDamage * p.stats.bulletDamageTakenMult;
    b.dead = true;
    damagePlayer(state, amount);
  }
}

export function resolveEnemyContact(state) {
  const p = state.player;
  for (const e of state.enemies) {
    if (e.dead || !circleHit(e, p)) continue;
    if (damagePlayer(state, e.dmg)) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      e.kx += (dx / d) * config.enemy.contactKnock;
      e.ky += (dy / d) * config.enemy.contactKnock;
    }
  }
}
