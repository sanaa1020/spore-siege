// Arena drawing: garden floor, wooden fence walls, tree stumps.
import { config } from './config.js';

export function drawArena(ctx) {
  const { w, h } = config.canvas;
  const wall = config.arena.wall;
  const pal = config.palette;
  // checkered lawn
  const tile = 40;
  for (let y = 0; y < h; y += tile) {
    for (let x = 0; x < w; x += tile) {
      ctx.fillStyle = ((x / tile + y / tile) & 1) ? pal.grassA : pal.grassB;
      ctx.fillRect(x, y, tile, tile);
    }
  }
  // fence walls
  ctx.fillStyle = pal.wall;
  ctx.fillRect(0, 0, w, wall);
  ctx.fillRect(0, h - wall, w, wall);
  ctx.fillRect(0, 0, wall, h);
  ctx.fillRect(w - wall, 0, wall, h);
  ctx.strokeStyle = pal.wallTop;
  ctx.lineWidth = 3;
  ctx.strokeRect(wall - 1.5, wall - 1.5, w - 2 * wall + 3, h - 2 * wall + 3);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let x = 12; x < w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 2); ctx.lineTo(x, wall - 3);
    ctx.moveTo(x, h - wall + 3); ctx.lineTo(x, h - 2);
    ctx.stroke();
  }
  for (let y = 12; y < h; y += 24) {
    ctx.beginPath();
    ctx.moveTo(2, y); ctx.lineTo(wall - 3, y);
    ctx.moveTo(w - wall + 3, y); ctx.lineTo(w - 2, y);
    ctx.stroke();
  }
  // stumps
  for (const s of config.arena.stumps) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + s.r * 0.85, s.r, s.r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.stumpRing;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.stump;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.stumpRing;
    ctx.lineWidth = 1.5;
    for (const k of [0.35, 0.65]) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, (s.r - 4) * k, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
