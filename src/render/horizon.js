// Продолжение мира за игровой сеткой (TZ-A19). Декорации не входят в grid.
import { TILE_W, TILE_H } from '../config.js';
import { mark, measure } from '../perf.js';

const RING = 12;
const FADE = [0.6, 0.3, 0.1];
const HALF_W = TILE_W / 2;
const HALF_H = TILE_H / 2;
const MAX_RASTER_WIDTH = 2048;

function edgeDistance(v, size) {
  return Math.max(0, -v, v - size + 1);
}

function noise(x, y, seed = 0) {
  const n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041) | 0;
  const h = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Декоративный рельеф за полем. Координаты (x, y) целые, в клетках.
 * @returns {'river'|'ore'|'ground'|null} null внутри поля и дальше 12 клеток от него.
 */
export function outerTerrain(grid, x, y, seed = 0) {
  const { w, h, terrain } = grid;
  const dx = edgeDistance(x, w);
  const dy = edgeDistance(y, h);
  const distance = Math.max(dx, dy);
  if (distance === 0 || distance > RING) return null;
  if (!dy && terrain[y * w + (x < 0 ? 0 : w - 1)] === 'river') return 'river';
  if (!dx && terrain[(y < 0 ? 0 : h - 1) * w + x] === 'river') return 'river';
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

/** Рисует кэш кольца рельефа под полем; view.scale — зум в CSS-пикселях. */
export function drawHorizon(ctx, view, grid, theme, paintCell) {
  mark('render.horizon');
  const zoom = Math.min(1, Math.ceil(view.scale * 2) / 2);
  if (!cache || cache.grid !== grid || cache.theme !== theme || cache.zoom !== zoom) {
    cache = makeRaster(grid, theme, zoom, paintCell);
  }
  const origin = view.toScreen(0, 0, 0);
  const factor = view.scale / cache.scale;
  ctx.drawImage(cache.canvas, origin.sx + cache.left * view.scale, origin.sy + cache.top * view.scale,
    cache.canvas.width * factor, cache.canvas.height * factor);
  measure('render.horizon');
}
