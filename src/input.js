// Keyboard and mouse state. Keys matched by event.code.
import { config } from './config.js';

const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export const input = {
  keys: new Set(),
  pressed: new Set(),
  mouse: { x: config.canvas.w / 2, y: config.canvas.h / 2 },
  clicks: [],
};

function mapMouse(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const x = ((e.clientX - rect.left) * config.canvas.w) / rect.width;
  const y = ((e.clientY - rect.top) * config.canvas.h) / rect.height;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return {
    x: Math.min(config.canvas.w, Math.max(0, x)),
    y: Math.min(config.canvas.h, Math.max(0, y)),
  };
}

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (BLOCK.has(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (BLOCK.has(e.code)) e.preventDefault();
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const m = mapMouse(canvas, e);
    if (m) { input.mouse.x = m.x; input.mouse.y = m.y; }
  });
  canvas.addEventListener('mousedown', (e) => {
    const m = mapMouse(canvas, e);
    if (m) { input.mouse.x = m.x; input.mouse.y = m.y; input.clicks.push(m); }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function moveVector() {
  const k = input.keys;
  let mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  let my = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
  if (mx !== 0 && my !== 0) {
    const inv = 1 / Math.SQRT2;
    mx *= inv;
    my *= inv;
  }
  return { mx, my };
}

export function wasPressed(code) {
  return input.pressed.has(code);
}

export function endFrame() {
  input.pressed.clear();
  input.clicks.length = 0;
}
