// Продолжение мира за игровой сеткой (TZ-A19). Декорации не входят в grid.
import { TILE_W, TILE_H } from '../config.js';
import { mark, measure } from '../perf.js';

const RING = 12;
const FADE = [0.6, 0.3, 0.1];
const HALF_W = TILE_W / 2;
const HALF_H = TILE_H / 2;
const MAX_RASTER_WIDTH = 2048;
const PARALLAX = 0.3;
const LAVENDER = '#9d8cff';
const LIGHTS = ['#ff687d', '#6ee7d8'];

function edgeDistance(v, size) {
  return Math.max(0, -v, v - size + 1);
}

function noise(x, y, seed = 0) {
  const n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041) | 0;
  const h = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function riverReachesEdge(grid, x, y, alongX) {
  const { w, h, terrain } = grid;
  const isRiver = (x, y) => x >= 0 && x < w && y >= 0 && y < h && terrain[y * w + x] === 'river';
  if (!isRiver(x, y)) return false;
  let across = 1;
  let along = 1;
  for (const sign of [-1, 1]) {
    const dx = alongX ? sign : 0;
    const dy = alongX ? 0 : sign;
    for (let i = 1; isRiver(x + i * dx, y + i * dy); i++) along++;
    for (let i = 1; isRiver(x + i * dy, y + i * dx); i++) across++;
  }
  // Протяжённая вдоль границы река не разливается за всю её длину.
  return along >= across;
}

/**
 * Декоративный рельеф за полем. Координаты (x, y) целые, в клетках.
 * @returns {'river'|'ore'|'ground'|null} null внутри поля и дальше 12 клеток от него.
 */
export function outerTerrain(grid, x, y, seed = 0) {
  const { w, h } = grid;
  const dx = edgeDistance(x, w);
  const dy = edgeDistance(y, h);
  const distance = Math.max(dx, dy);
  if (distance === 0 || distance > RING) return null;
  if (!dy && riverReachesEdge(grid, x < 0 ? 0 : w - 1, y, true)) return 'river';
  if (!dx && riverReachesEdge(grid, x, y < 0 ? 0 : h - 1, false)) return 'river';
  return noise(x, y, seed) < 0.018 ? 'ore' : 'ground';
}

let cache = null;

function makeRaster(grid, theme, zoom, paintCell) {
  const { w, h } = grid;
  const left = -((h + 2 * RING) * HALF_W);
  const top = -(2 * RING * HALF_H);
  const width = (w + h + 4 * RING) * HALF_W;
  const height = (w + h + 4 * RING) * HALF_H;
  const scale = Math.min(zoom, MAX_RASTER_WIDTH / width);
  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(Math.ceil(width * scale), Math.ceil(height * scale))
    : document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
  const unitView = { scale: 1, toScreen: (x, y) => ({ sx: (x - y) * HALF_W, sy: (x + y) * HALF_H }) };
  for (let y = -RING; y < h + RING; y++) {
    for (let x = -RING; x < w + RING; x++) {
      const terrain = outerTerrain(grid, x, y);
      if (terrain == null) continue;
      const distance = Math.max(edgeDistance(x, w), edgeDistance(y, h));
      ctx.globalAlpha = FADE[Math.floor((distance - 1) / 4)];
      paintCell(ctx, unitView, x, y, terrain, theme, x < 0 || x >= w);
    }
  }
  return { grid, theme, zoom, left, top, scale, canvas };
}

function drawSkyline(ctx, view, origin, theme) {
  const { W, H } = view;
  const side = Math.min(W, H);
  const base = Math.min(origin.sy, H * 0.24 + (origin.sy - H * 0.3) * PARALLAX);
  if (!(side > 0) || base < 2) return;
  const drift = (origin.sx - W / 2) * PARALLAX;
  const step = side / 8;
  const first = Math.floor(-drift / step) - 1;
  const last = Math.ceil((W - drift) / step) + 1;
  const time = view.realTime || 0;
  const start = Math.max(0, base - side * 0.2);
  const fog = ctx.createLinearGradient(0, start, 0, base + side * 0.1);
  fog.addColorStop(0, 'transparent');
  fog.addColorStop(0.6, theme.bg);
  fog.addColorStop(1, 'transparent');

  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = LAVENDER;
  for (let layer = 0; layer < 3; layer++) {
    ctx.globalAlpha = 0.13 + layer * 0.045;
    ctx.beginPath();
    for (let i = first; i <= last; i++) {
      const x = i * step + drift;
      const y = base + layer * side * 0.036 - noise(i, layer, 4) * side * (0.14 - layer * 0.022);
      if (i === first) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = fog;
  ctx.fillRect(0, start, W, base + side * 0.1 - start);
  for (let i = first; i <= last; i++) {
    const phase = noise(i, 5);
    if (phase < 0.3) continue;
    const period = 4 + 3 * phase;
    ctx.globalAlpha = 0.1 + 0.32 * (0.5 + 0.5 * Math.sin(time * 2 * Math.PI / period + i));
    ctx.fillStyle = LIGHTS[i & 1];
    ctx.fillRect((i + phase) * step + drift, base + side * (phase - 0.65) * 0.09, 1.5, 1.5);
  }
  ctx.restore();
}

/** Рисует кэш кольца рельефа под полем; view.scale — зум в CSS-пикселях. */
export function drawHorizon(ctx, view, grid, theme, paintCell) {
  mark('render.horizon');
  const zoom = Math.min(1, Math.ceil(view.scale * 2) / 2);
  if (!cache || cache.grid !== grid || cache.theme !== theme || cache.zoom !== zoom) {
    cache = makeRaster(grid, theme, zoom, paintCell);
  }
  const origin = view.toScreen(0, 0, 0);
  drawSkyline(ctx, view, origin, theme);
  const factor = view.scale / cache.scale;
  ctx.drawImage(cache.canvas, origin.sx + cache.left * view.scale, origin.sy + cache.top * view.scale,
    cache.canvas.width * factor, cache.canvas.height * factor);
  measure('render.horizon');
}

/** Тонкая граница доступной сетки. Риски через 4 клетки, подписи при зуме больше 1. */
export function drawBoundary(ctx, view, { w, h }) {
  const project = view.toScreen;
  const corners = [project(0, 0, 0), project(w, 0, 0), project(w, h, 0), project(0, h, 0)];
  ctx.save();
  ctx.strokeStyle = LAVENDER;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.36;
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(corners[0].sx, corners[0].sy);
  for (const { sx, sy } of corners.slice(1)) ctx.lineTo(sx, sy);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = LAVENDER;
  ctx.font = '12px Futura, "Futura PT", "Century Gothic", "Plex Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const tick = (x, y, dx, dy, label) => {
    const a = project(x - dx * 0.07, y - dy * 0.07, 0);
    const b = project(x + dx * 0.19, y + dy * 0.19, 0);
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    if (view.scale > 1 && label != null) {
      const p = project(x + dx * 0.47, y + dy * 0.47, 0);
      ctx.fillText(String(label), p.sx, p.sy);
    }
  };
  ctx.globalAlpha = 0.53;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 4) {
    tick(x, 0, 0, -1);
    tick(x, h, 0, 1, x);
  }
  for (let y = 0; y <= h; y += 4) {
    tick(0, y, -1, 0);
    tick(w, y, 1, 0, y);
  }
  ctx.stroke();
  ctx.restore();
}
