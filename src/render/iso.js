// Изометрическая проекция 2:1 (docs/ARCHITECTURE.md §4). Владелец — TZ-A1.
// camera.x, camera.y — мировая точка (в клетках), которая стоит в центре экрана.
import { TILE_W, TILE_H, TILE_Z } from '../config.js';

/**
 * Мировая точка → экран (CSS-пиксели).
 * @param {number} wx клетки по x @param {number} wy клетки по y @param {number} wz единицы высоты
 * @param {{x:number,y:number,zoom:number}} camera @param {number} W ширина экрана @param {number} H высота
 */
export function toScreen(wx, wy, wz, camera, W, H) {
  const dx = wx - camera.x;
  const dy = wy - camera.y;
  const z = camera.zoom;
  return {
    sx: W / 2 + (dx - dy) * (TILE_W / 2) * z,
    sy: H / 2 + ((dx + dy) * (TILE_H / 2) - wz * TILE_Z) * z,
  };
}

/** Экран → мировая точка на плоскости z = 0 (дробные клетки). */
export function toWorld(sx, sy, camera, W, H) {
  const a = (sx - W / 2) / ((TILE_W / 2) * camera.zoom);
  const b = (sy - H / 2) / ((TILE_H / 2) * camera.zoom);
  return { wx: camera.x + (a + b) / 2, wy: camera.y + (b - a) / 2 };
}

/** Экран → клетка (целые координаты, плоскость z = 0). */
export function toGrid(sx, sy, camera, W, H) {
  const w = toWorld(sx, sy, camera, W, H);
  return { x: Math.floor(w.wx), y: Math.floor(w.wy) };
}
