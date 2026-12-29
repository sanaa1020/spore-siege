// Best score in localStorage. Every access is wrapped in try/catch.
import { config } from './config.js';

export function defaultBest() {
  return { time: 0, kills: 0, won: false };
}

function valid(r) {
  return r && typeof r === 'object' && Number.isFinite(r.time) && Number.isFinite(r.kills) && typeof r.won === 'boolean';
}

export function loadBest() {
  try {
    const raw = window.localStorage.getItem(config.storageKey);
    if (!raw) return defaultBest();
    const r = JSON.parse(raw);
    return valid(r) ? { time: r.time, kills: r.kills, won: r.won } : defaultBest();
  } catch (err) {
    return defaultBest();
  }
}

// Won beats not won, then longer time, then more kills.
export function isBetter(a, b) {
  if (a.won !== b.won) return a.won;
  if (a.time !== b.time) return a.time > b.time;
  return a.kills > b.kills;
}

export function saveBest(rec) {
  try {
    window.localStorage.setItem(config.storageKey, JSON.stringify(rec));
    return true;
  } catch (err) {
    return false;
  }
}
