// Pip: movement, dash, HP, firing, stats, drawing.
import { config } from './config.js';
import { spawnBullet } from './bullets.js';
import { pushOutOfCircle, clampToRect, playRect } from './collision.js';
import { burst, shake } from './effects.js';

export function createPlayer() {
  const c = config.player;
  return {
    x: config.canvas.w / 2,
    y: config.canvas.h / 2,
    r: c.radius,
    hp: c.hp,
    aim: 0,
    invuln: 0,
    dashTimer: 0,
    dashInv: 0,
    dashCd: 0,
    dashDX: 1,
    dashDY: 0,
    fireTimer: 0.2,
    hitFlash: 0,
    absorbs: 0,
    totalAbsorbs: 0,
    stats: {
      moveSpeed: c.speed,
      maxHp: c.hp,
      fireInterval: c.fireInterval,
      bulletSpeed: config.bullet.speed,
      bulletRadius: config.bullet.radius,
      damageMult: 1,
      bulletDamageTakenMult: 1,
      dashCooldown: c.dash.cooldown,
      pickupRadius: c.pickupRadius,
      tripleShot: false,
      splitOnBounce: false,
    },
  };
}

// ctrl: {mx, my (normalized move), aimX, aimY, dash}
export function updatePlayer(state, dt, ctrl) {
  const p = state.player;
  const s = p.stats;
  p.invuln = Math.max(0, p.invuln - dt);
  p.dashInv = Math.max(0, p.dashInv - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.aim = Math.atan2(ctrl.aimY - p.y, ctrl.aimX - p.x);

  if (ctrl.dash && p.dashCd <= 0 && p.dashTimer <= 0) {
    let dx = ctrl.mx;
    let dy = ctrl.my;
    if (dx === 0 && dy === 0) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
    p.dashDX = dx;
    p.dashDY = dy;
    p.dashTimer = config.player.dash.time;
    p.dashInv = config.player.dash.invuln;
    p.dashCd = s.dashCooldown;
    state.events.push({ type: 'dash' });
    burst(state, p.x, p.y, '#ffffff', 8, 120, 0.3, 3);
  }

  const dashing = p.dashTimer > 0;
  let vx;
  let vy;
  if (dashing) {
    vx = p.dashDX * config.player.dash.speed;
    vy = p.dashDY * config.player.dash.speed;
    p.dashTimer = Math.max(0, p.dashTimer - dt);
  } else {
    vx = ctrl.mx * s.moveSpeed;
    vy = ctrl.my * s.moveSpeed;
  }
  p.x += vx * dt;
  p.y += vy * dt;
  let blocked = false;
  for (const st of config.arena.stumps) {
    if (pushOutOfCircle(p, st)) blocked = true;
  }
  if (clampToRect(p, playRect())) blocked = true;
  if (dashing && blocked) p.dashTimer = 0; // dash ends on contact

  p.fireTimer -= dt;
  if (p.fireTimer <= 0) {
    p.fireTimer += s.fireInterval;
    if (p.fireTimer < 0) p.fireTimer = 0;
    fire(state);
  }
}

function fire(state) {
  const p = state.player;
  const s = p.stats;
  const angles = [p.aim];
  if (s.tripleShot) {
    const sp = config.player.tripleSpread;
    angles.length = 0;
    angles.push(p.aim - sp, p.aim, p.aim + sp);
  }
  let fired = false;
  for (const a of angles) {
    const ok = spawnBullet(state, {
      x: p.x + Math.cos(a) * config.player.muzzle,
      y: p.y + Math.sin(a) * config.player.muzzle,
      angle: a,
      speed: s.bulletSpeed,
      r: s.bulletRadius,
      dmg: config.player.bulletDamage * s.damageMult,
      canSplit: s.splitOnBounce,
    });
    fired = fired || ok;
  }
  if (fired) state.events.push({ type: 'shoot' });
}

// All damage to Pip goes through here. Returns true if damage was applied.
export function damagePlayer(state, amount) {
  const p = state.player;
  if (amount <= 0 || p.invuln > 0 || p.dashInv > 0 || p.hp <= 0) return false;
  p.hp = Math.max(0, Math.min(p.stats.maxHp, p.hp - amount));
  p.invuln = config.player.hitInvuln;
  p.hitFlash = config.fx.flashTime;
  state.flash = config.fx.flashTime;
  shake(state, config.fx.hurtShake.mag, config.fx.hurtShake.dur);
  burst(state, p.x, p.y, '#ff6b6b', 10, 160, 0.4, 3);
  state.events.push({ type: 'hurt' });
  return true;
}

// Owns the absorb counter. Starts a shockwave and resets at the threshold.
export function addAbsorb(state) {
  const p = state.player;
  p.absorbs++;
  p.totalAbsorbs++;
  if (p.absorbs >= config.shockwave.absorbsNeeded) {
    p.absorbs = 0;
    state.shockwaves.push({ x: p.x, y: p.y, t: 0, hit: new Set() });
    shake(state, config.fx.shockShake.mag, config.fx.shockShake.dur);
    state.events.push({ type: 'shockwave' });
    return true;
  }
  return false;
}

export function drawPlayer(ctx, state) {
  const p = state.player;
  if (p.invuln > 0 && Math.floor(state.time * 20) % 2 === 0) ctx.globalAlpha = 0.45;
  const dashing = p.dashTimer > 0;
  const x = p.x;
  const y = p.y;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + p.r, p.r, p.r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (dashing) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x - p.dashDX * 14, y - p.dashDY * 14, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // blaster
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.aim);
  ctx.fillStyle = '#4a4a5a';
  ctx.fillRect(4, -3, 16, 6);
  ctx.fillStyle = '#e0594a';
  ctx.fillRect(16, -4, 5, 8);
  ctx.restore();
  // body (overalls)
  ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : '#3f8f4a';
  ctx.beginPath();
  ctx.arc(x, y + 2, p.r - 1, 0, Math.PI * 2);
  ctx.fill();
  // head
  ctx.fillStyle = config.palette.pipSkin;
  ctx.beginPath();
  ctx.arc(x, y - 3, 8, 0, Math.PI * 2);
  ctx.fill();
  // goggles
  ctx.fillStyle = config.palette.pipGoggle;
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 1.5;
  for (const dx of [-3.5, 3.5]) {
    ctx.beginPath();
    ctx.arc(x + dx, y - 3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // straw hat
  ctx.fillStyle = config.palette.pipHat;
  ctx.strokeStyle = '#a07a22';
  ctx.beginPath();
  ctx.ellipse(x, y - 8, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y - 11, 8, 6, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d9534f';
  ctx.fillRect(x - 8, y - 12, 16, 2);
  ctx.globalAlpha = 1;
}
