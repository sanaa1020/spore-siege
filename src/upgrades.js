// XP gems, levels and cursed upgrade cards.
import { config } from './config.js';

const C = config.cards;
const pct = (m) => Math.round((m - 1) * 100);

export const CARDS = [
  {
    id: 'triple',
    name: 'Triple Shot',
    benefit: `Fires ${C.tripleExtraBullets + 1} seeds per volley`,
    curse: `Bullets ${pct(C.tripleBulletScale)}% bigger`,
    apply(s) { s.tripleShot = true; s.bulletRadius *= C.tripleBulletScale; },
  },
  {
    id: 'rapid',
    name: 'Rapid Fire',
    benefit: `Fire rate +${pct(C.rapidFireRate)}%`,
    curse: `Bullets move ${pct(C.rapidBulletSpeed)}% faster`,
    apply(s) { s.fireInterval /= C.rapidFireRate; s.bulletSpeed *= C.rapidBulletSpeed; },
  },
  {
    id: 'heavy',
    name: 'Heavy Seeds',
    benefit: `+${pct(C.heavyDamage)}% damage`,
    curse: `${C.heavyMaxHp} max HP`,
    apply(s, p) {
      s.damageMult *= C.heavyDamage;
      s.maxHp = Math.max(C.minMaxHp, s.maxHp + C.heavyMaxHp);
      if (p) p.hp = Math.max(1, Math.min(p.hp, s.maxHp));
    },
  },
  {
    id: 'split',
    name: 'Split on Bounce',
    benefit: 'Bullet splits in two once',
    curse: `+${pct(C.splitDamageTaken)}% damage taken from bullets`,
    apply(s) { s.splitOnBounce = true; s.bulletDamageTakenMult *= C.splitDamageTaken; },
  },
  {
    id: 'magnet',
    name: 'Gem Magnet',
    benefit: 'Larger gem pickup radius',
    curse: `Dash cooldown +${C.magnetDashCd}s`,
    apply(s) { s.pickupRadius *= C.magnetRadius; s.dashCooldown += C.magnetDashCd; },
  },
  {
    id: 'boots',
    name: 'Swift Boots',
    benefit: `+${pct(C.bootsSpeed)}% move speed`,
    curse: `Fire rate -${Math.round((1 - C.bootsFireRate) * 100)}%`,
    apply(s) { s.moveSpeed *= C.bootsSpeed; s.fireInterval /= C.bootsFireRate; },
  },
];

// Partial Fisher-Yates: n distinct cards.
export function offerCards(rng, n = C.offerCount) {
  const pool = CARDS.slice();
  const out = [];
  for (let i = 0; i < n && pool.length; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
    out.push(pool[i]);
  }
  return out;
}

export function applyCard(state, card) {
  card.apply(state.player.stats, state.player);
}

export function xpToNext(level) {
  return Math.round(config.xp.base * Math.pow(config.xp.growth, level - 1));
}

export function addXp(state, amount) {
  state.xp += amount;
  while (state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level++;
    state.pendingLevels++;
  }
}

// Owns the gem cap: extra gems merge into the nearest existing one.
export function spawnGem(state, x, y, value) {
  if (state.gems.length >= config.xp.gemMax) {
    let best = null;
    let bd = Infinity;
    for (const g of state.gems) {
      const d = (g.x - x) * (g.x - x) + (g.y - y) * (g.y - y);
      if (d < bd) { bd = d; best = g; }
    }
    if (best) best.value += value;
    return;
  }
  state.gems.push({ x, y, value });
}

export function updateGems(state, dt) {
  const p = state.player;
  const pr = p.stats.pickupRadius;
  const keep = [];
  for (const g of state.gems) {
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d <= config.xp.collectRadius + p.r) {
      addXp(state, g.value);
      state.events.push({ type: 'gem' });
      continue;
    }
    if (d < pr) {
      g.x += (dx / d) * config.xp.magnetSpeed * dt;
      g.y += (dy / d) * config.xp.magnetSpeed * dt;
    }
    keep.push(g);
  }
  state.gems = keep;
}

export function drawGems(ctx, state) {
  const r = config.xp.gemRadius;
  for (const g of state.gems) {
    ctx.fillStyle = config.palette.gem;
    ctx.strokeStyle = '#1b7a52';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y - r - 1);
    ctx.lineTo(g.x + r, g.y);
    ctx.lineTo(g.x, g.y + r + 1);
    ctx.lineTo(g.x - r, g.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
