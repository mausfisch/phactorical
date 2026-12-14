// Генератор карты свободной игры (TZ-B14). Координаты и радиусы — в клетках.
import { PLOT_W, PLOT_H } from '../sandboxEco.js';

function hash(seed, x, y) {
  let n = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

function octave(seed, x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const dx = smooth(x - ix);
  const dy = smooth(y - iy);
  return mix(mix(hash(seed, ix, iy), hash(seed, ix + 1, iy), dx),
    mix(hash(seed, ix, iy + 1), hash(seed, ix + 1, iy + 1), dx), dy);
}

/** Три октавы шума значений в диапазоне 0…1. */
export function noise2(seed, x, y) {
  return (4 * octave(seed, x, y) + 2 * octave(seed + 1, x * 2, y * 2) +
    octave(seed + 2, x * 4, y * 4)) / 7;
}

/** Детерминированная карта, коэффициенты добычи и стартовая точка. */
export function generateWorld(seed, w = 128, h = 96) {
  const map = Array.from({ length: h }, () => Array(w).fill('.'));
  const richness = new Float32Array(w * h).fill(1);
  const start = {
    x: Math.min(w - 1, Math.floor(w / (2 * PLOT_W)) * PLOT_W + PLOT_W / 2),
    y: Math.min(h - 1, Math.floor(h / (2 * PLOT_H)) * PLOT_H + PLOT_H / 2),
  };
  let turn = 0;
  const random = () => hash(seed, ++turn, 73);
  const near = (x, y) => Math.hypot(x - start.x, y - start.y);
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const rockAt = (x, y) => noise2(seed, x / 14, y / 14);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (near(x, y) > 10 && rockAt(x, y) > 0.72) map[y][x] = '#';
  }

  // Две реки идут с запада на восток, огибая стартовый участок.
  const channels = [clamp(start.y - 11, 2, h - 3), clamp(start.y + 17, 2, h - 3)];
  for (const base of channels) {
    let row = base;
    let drift = 0;
    const riverWidth = random() < 0.5 ? 2 : 3;
    for (let x = 0; x < w; x++) {
      drift = clamp(drift * 0.88 + (random() - 0.5) * 0.68, -0.75, 0.75);
      row = clamp(row + drift, Math.max(1, base - 3), Math.min(h - riverWidth, base + 3));
      const y = Math.round(row);
      for (let dy = 0; dy < riverWidth; dy++) if (inside(x, y + dy)) map[y + dy][x] = '~';
      if (x === Math.floor(w / 4) || x === Math.floor(w * 3 / 4)) {
        if (inside(x, y + riverWidth)) map[y + riverWidth][x] = base === channels[0] ? 'C' : 'D';
      }
    }
  }

  const deposit = (cx, cy, radius, type, guaranteed = false) => {
    for (let y = cy - radius; y <= cy + radius; y++) for (let x = cx - radius; x <= cx + radius; x++) {
      if (!inside(x, y) || Math.hypot(x - cx, y - cy) > radius || map[y][x] === '~') continue;
      if (!guaranteed && (map[y][x] !== '.' || near(x, y) < 10)) continue;
      if (map[y][x] === 'C' || map[y][x] === 'D') continue;
      map[y][x] = type;
      const edge = Math.max(Math.abs(x - start.x) / Math.max(1, w / 2), Math.abs(y - start.y) / Math.max(1, h / 2));
      richness[y * w + x] = clamp(0.62 + edge * 1.12 + hash(seed + 3, x, y) * 0.22, 0.5, 2);
    }
  };
  for (const type of ['o', 'k', 'c', 'b']) {
    const count = 6 + Math.floor(random() * 7);
    for (let i = 0; i < count; i++) {
      deposit(Math.floor(random() * w), Math.floor(random() * h), 2 + Math.floor(random() * 5), type);
    }
  }
  deposit(start.x - 3, start.y - 2, 2, 'o', true); // руда на самом первом участке
  deposit(start.x + 8, start.y, 3, 'o', true);
  deposit(start.x - 10, start.y, 2, 'k', true);
  deposit(start.x - 16, start.y + 2, 2, 'c', true);
  map[start.y][start.x] = 'S';
  richness[start.y * w + start.x] = 1;
  return { map: map.map((row) => row.join('')), richness, start };
}
