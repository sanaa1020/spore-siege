// Canvas UI: HUD and screens.
import { config } from './config.js';
import { xpToNext } from './upgrades.js';

const W = config.canvas.w;
const H = config.canvas.h;
const FONT = 'sans-serif';

export function fmtTime(t) {
  const s = Math.floor(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function text(ctx, str, x, y, size, color = '#fff', align = 'center', bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function bar(ctx, x, y, w, h, frac, fill, back = 'rgba(0,0,0,0.5)') {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function dim(ctx, a = 0.6) {
  ctx.fillStyle = `rgba(15,25,15,${a})`;
  ctx.fillRect(0, 0, W, H);
}

export function drawHUD(ctx, state) {
  const p = state.player;
  const wall = config.arena.wall;
  const x0 = wall + 10;
  // HP
  bar(ctx, x0, wall + 8, 200, 18, p.hp / p.stats.maxHp, '#e8484f');
  text(ctx, `HP ${Math.ceil(p.hp)}/${p.stats.maxHp}`, x0 + 100, wall + 22, 13);
  // XP + level
  bar(ctx, x0, wall + 32, 200, 12, state.xp / xpToNext(state.level), '#4af0a0');
  text(ctx, `Level ${state.level}`, x0, wall + 62, 14, '#fff', 'left');
  // timer
  text(ctx, fmtTime(state.time), W / 2, wall + 28, 26, '#fff');
  text(ctx, `/ ${fmtTime(config.game.winTime)}`, W / 2 + 60, wall + 28, 14, '#e8f5e0', 'left');
  // kills
  text(ctx, `Kills ${state.kills}`, W - wall - 10, wall + 24, 18, '#fff', 'right');
  // dash
  const dcd = p.stats.dashCooldown;
  const dy = H - wall - 40;
  const ready = p.dashCd <= 0;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x0, dy, 120, 26);
  ctx.fillStyle = ready ? '#7be0ff' : '#3a7a99';
  ctx.fillRect(x0, dy, 120 * (ready ? 1 : 1 - p.dashCd / dcd), 26);
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, dy, 120, 26);
  text(ctx, ready ? 'DASH [Space]' : `DASH ${p.dashCd.toFixed(1)}s`, x0 + 60, dy + 18, 13);
  // shockwave charge
  const n = config.shockwave.absorbsNeeded;
  const pw = 18;
  const sx = W / 2 - (n * pw) / 2;
  const sy = H - wall - 30;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i < p.absorbs ? '#fff7a0' : 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(sx + i * pw + pw / 2, sy + 8, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  text(ctx, 'SHOCKWAVE (dash through bullets)', W / 2, sy - 6, 11, '#ffffff');
}

function bestLine(best) {
  if (!best || (best.time === 0 && best.kills === 0 && !best.won)) return 'Best: none yet';
  return `Best: ${best.won ? 'Victory! ' : 'Survived '}${fmtTime(best.time)}, ${best.kills} kills`;
}

export function drawStart(ctx, best) {
  dim(ctx, 0.75);
  text(ctx, 'Three Strikes: Spore Siege', W / 2, 82, 44, '#fff3a0');
  text(ctx, 'Pip the gardener vs. the angry mushrooms. Survive 3:00!', W / 2, 112, 18, '#e8f5e0');
  const lines = [
    'WASD / Arrows: move     Mouse: aim (Pip fires automatically)',
    'Space: dash (brief invulnerability, absorbs bullets)',
    'P / Esc: pause     R: restart',
  ];
  lines.forEach((l, i) => text(ctx, l, W / 2, 160 + i * 24, 17, '#ffffff', 'center', false));
  text(ctx, 'Your bullets ricochet, and they can hurt YOU:', W / 2, 252, 18, '#fff3a0');
  config.bounce.forEach((b, i) => {
    const cx = 150 + i * 190;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(cx, 290, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, `Bounce ${i}: ${b.dmgMult}x dmg`, cx + 18, 289, 14, '#fff', 'left');
    text(ctx, b.pipDamage ? `${b.pipDamage} damage to Pip` : 'safe for Pip', cx + 18, 306, 13, b.pipDamage ? '#ff9a9a' : '#9aff9a', 'left', false);
  });
  text(ctx, `Dash through ${config.shockwave.absorbsNeeded} bullets to charge a shockwave.`, W / 2, 346, 16, '#e8f5e0', 'center', false);
  text(ctx, 'Level up to pick cursed cards: every benefit has a curse.', W / 2, 370, 16, '#e8f5e0', 'center', false);
  const kh = config.player.killHeal;
  text(ctx, `Every ${kh.every} kills heals Pip for ${kh.amount} HP.`, W / 2, 394, 16, '#9aff9a', 'center', false);
  text(ctx, 'Click or press Enter to start', W / 2, 440, 28, '#ffffff');
  text(ctx, bestLine(best), W / 2, 480, 16, '#ffe14a');
}

export function drawPaused(ctx) {
  dim(ctx, 0.55);
  text(ctx, 'Paused', W / 2, H / 2 - 10, 48, '#fff');
  text(ctx, 'P / Esc to resume     R to restart', W / 2, H / 2 + 30, 18, '#e8f5e0', 'center', false);
}

const CARD_W = 260;
const CARD_H = 280;
const CARD_GAP = 30;

export function cardRects(n) {
  const total = n * CARD_W + (n - 1) * CARD_GAP;
  const x0 = (W - total) / 2;
  const rects = [];
  for (let i = 0; i < n; i++) rects.push({ x: x0 + i * (CARD_W + CARD_GAP), y: 150, w: CARD_W, h: CARD_H });
  return rects;
}

export function cardAt(n, x, y) {
  const rects = cardRects(n);
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

function wrap(ctx, str, x, y, maxW, lh, size, color) {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = w;
      yy += lh;
    } else line = test;
  }
  ctx.fillText(line, x, yy);
}

export function drawLevelUp(ctx, state, mouse) {
  dim(ctx, 0.7);
  text(ctx, `Level ${state.level}!`, W / 2, 80, 40, '#fff3a0');
  text(ctx, 'Choose a card (click or press 1-3). Every gift has a curse.', W / 2, 114, 18, '#e8f5e0', 'center', false);
  const rects = cardRects(state.cards.length);
  const hover = cardAt(state.cards.length, mouse.x, mouse.y);
  state.cards.forEach((c, i) => {
    const r = rects[i];
    ctx.fillStyle = i === hover ? '#fff8d8' : '#f3ecd0';
    ctx.strokeStyle = i === hover ? '#ffd23f' : '#6b4a22';
    ctx.lineWidth = i === hover ? 5 : 3;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    text(ctx, `[${i + 1}]`, r.x + 24, r.y + 28, 16, '#6b4a22');
    text(ctx, c.name, r.x + r.w / 2, r.y + 62, 26, '#3a2a14');
    text(ctx, 'BENEFIT', r.x + r.w / 2, r.y + 112, 13, '#2c8a3c');
    wrap(ctx, c.benefit, r.x + r.w / 2, r.y + 138, r.w - 30, 22, 18, '#1f9a35');
    text(ctx, 'CURSE', r.x + r.w / 2, r.y + 194, 13, '#b82424');
    wrap(ctx, c.curse, r.x + r.w / 2, r.y + 220, r.w - 30, 22, 18, '#d62828');
  });
}

export function drawEnd(ctx, state, best, won) {
  dim(ctx, 0.75);
  text(ctx, won ? 'Victory!' : 'Game Over', W / 2, 110, 56, won ? '#fff3a0' : '#ff6b6b');
  text(ctx, won ? 'Pip survived the spore siege!' : 'The mushrooms got Pip.', W / 2, 146, 20, '#e8f5e0', 'center', false);
  const rows = [
    ['Time survived', fmtTime(state.time)],
    ['Kills', String(state.kills)],
    ['Level reached', String(state.level)],
    ['Bullets absorbed', String(state.player.totalAbsorbs)],
  ];
  rows.forEach((r, i) => {
    text(ctx, r[0], W / 2 - 20, 210 + i * 32, 22, '#ffffff', 'right', false);
    text(ctx, r[1], W / 2 + 20, 210 + i * 32, 22, '#fff3a0', 'left');
  });
  if (state.newBest) text(ctx, 'New best score!', W / 2, 360, 24, '#4af0a0');
  text(ctx, bestLine(best), W / 2, 395, 18, '#ffe14a');
  text(ctx, 'Click, Enter or R to play again', W / 2, 460, 24, '#ffffff');
}
