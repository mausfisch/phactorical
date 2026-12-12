// Камера: панорама, зум к курсору, ограничение полем. Владелец — TZ-A1.
import { TILE_W, TILE_H } from '../config.js';
import { toWorld } from './iso.js';

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2.0;

/**
 * Сдвиг камеры так, чтобы мир поехал вслед за мышью на (dsx, dsy) экранных пикселей.
 * @param {{x:number,y:number,zoom:number}} camera
 */
export function panBy(camera, dsx, dsy) {
  const a = dsx / ((TILE_W / 2) * camera.zoom);
  const b = dsy / ((TILE_H / 2) * camera.zoom);
  camera.x -= (a + b) / 2;
  camera.y -= (b - a) / 2;
}

/** Умножает зум на factor (с зажимом), сохраняя мировую точку под курсором (sx, sy). */
export function zoomAt(camera, factor, sx, sy, W, H) {
  const before = toWorld(sx, sy, camera, W, H);
  camera.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom * factor));
  const after = toWorld(sx, sy, camera, W, H);
  camera.x += before.wx - after.wx;
  camera.y += before.wy - after.wy;
}

/** Держит центр камеры в пределах поля, зум — в [0.5, 2]. */
export function clampCamera(camera, grid) {
  camera.x = Math.min(grid.w, Math.max(0, camera.x));
  camera.y = Math.min(grid.h, Math.max(0, camera.y));
  camera.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom));
}
