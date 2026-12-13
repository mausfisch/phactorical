// Камера: панорама, зум к курсору, ограничение полем. Владелец — TZ-A1.
import { TILE_W, TILE_H, TILE_Z } from '../config.js';
import { toWorld } from './iso.js';

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2.0;
const EDGE_MARGIN = 6; // клетки вне игровой сетки (TZ-A19)

/**
 * Сдвиг камеры так, чтобы мир поехал вслед за мышью на (dsx, dsy) экранных пикселей.
 * @param {{x:number,y:number,zoom:number}} camera
 */
export function panBy(camera, dsx, dsy) {
  camera.fly = null; // ввод перебивает перелёт
  const a = dsx / ((TILE_W / 2) * camera.zoom);
  const b = dsy / ((TILE_H / 2) * camera.zoom);
  camera.x -= (a + b) / 2;
  camera.y -= (b - a) / 2;
}

/** Умножает зум на factor (с зажимом), сохраняя мировую точку под курсором (sx, sy). */
export function zoomAt(camera, factor, sx, sy, W, H) {
  camera.fly = null;
  const before = toWorld(sx, sy, camera, W, H);
  camera.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom * factor));
  const after = toWorld(sx, sy, camera, W, H);
  camera.x += before.wx - after.wx;
  camera.y += before.wy - after.wy;
}

/**
 * Центрирует камеру на поле и подбирает зум, чтобы поле (с запасом на высокие машины)
 * заняло ~90 % экрана. Вызывается при загрузке уровня.
 */
export function fitCamera(camera, grid, W, H) {
  const bw = (grid.w + grid.h) * (TILE_W / 2);
  const bh = (grid.w + grid.h) * (TILE_H / 2) + 3 * TILE_Z;
  camera.x = grid.w / 2;
  camera.y = grid.h / 2;
  camera.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, 0.9 * Math.min(W / bw, H / bh)));
}

/** Ограничивает центр полосой в шесть клеток за полем, зум — диапазоном [0.5, 2]. */
export function clampCamera(camera, grid) {
  const x = Math.min(grid.w + EDGE_MARGIN, Math.max(-EDGE_MARGIN, camera.x));
  const y = Math.min(grid.h + EDGE_MARGIN, Math.max(-EDGE_MARGIN, camera.y));
  if (camera.x !== x && camera.vx) camera.vx = 0;
  if (camera.y !== y && camera.vy) camera.vy = 0;
  camera.x = x;
  camera.y = y;
  camera.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom));
}

// ── Инерция и «резинка» (TZ-A10): после броска камера едет дальше со скоростью отпускания и плавно
//    затухает; за краем поля — сопротивление, растущее с расстоянием, затем пружина назад без отскока. ──

export const PAN_TAU = 0.32; // с: постоянная затухания инерции (без отскока)
export const RUBBER_DIM = 4; // клеток: масштаб сопротивления за краем
const SPRING_W = (2 * Math.PI) / 0.5; // рад/с: пружина возврата ≈ 0,5 с, критическое затухание (bounce 0)

/** Сопротивление за краем, как у прокрутки Apple: (1 − 1/(x·c/d + 1))·d — растёт всё медленнее. */
export function rubber(over, dim = RUBBER_DIM, c = 0.55) {
  if (!(over > 0)) return 0;
  return (1 - 1 / ((over * c) / dim + 1)) * dim;
}

/** Положение с резинкой: внутри [lo, hi] — как есть, за краем — сжато. */
export function rubberClamp(v, lo, hi, dim = RUBBER_DIM) {
  if (v < lo) return lo - rubber(lo - v, dim);
  if (v > hi) return hi + rubber(v - hi, dim);
  return v;
}

function axisStep(x, v, lo, hi, dt) {
  const b = x < lo ? lo : x > hi ? hi : null;
  if (b === null) {
    // свободная инерция: x(t) = x₀ + v·τ·(1 − e^(−t/τ))
    const k = Math.exp(-dt / PAN_TAU);
    x += v * PAN_TAU * (1 - k);
    v *= k;
    if (Math.abs(v) < 0.02) v = 0;
    return [x, v];
  }
  // за краем: критически затухающая пружина к краю с текущей скоростью (точное решение за шаг)
  const w = SPRING_W;
  const d0 = x - b;
  const c2 = v + w * d0;
  const e = Math.exp(-w * dt);
  const d = (d0 + c2 * dt) * e;
  v = (c2 - w * (d0 + c2 * dt)) * e;
  if (Math.abs(d) < 1e-3 && Math.abs(v) < 0.02) return [b, 0];
  return [b + d, v];
}

/**
 * Плавный перелёт к центру клетки (TZ-A14: щелчок по событию; A18 расширит до flyTo с зумом).
 * Доигрывает stepCamera: 450 мс, замедление к концу. Любой ввод камеры его отменяет.
 */
export function focusCell(camera, x, y, ms = 450) {
  camera.fly = { x0: camera.x, y0: camera.y, x1: x + 0.5, y1: y + 0.5, t: 0, ms };
  camera.vx = 0;
  camera.vy = 0;
}

/** Перелёт к точке мира (x, y — клетки) с зумом (TZ-A18): ease-out, ввод камеры перебивает. */
export function flyTo(camera, x, y, zoom = camera.zoom, ms = 450) {
  camera.fly = { x0: camera.x, y0: camera.y, x1: x, y1: y, z0: camera.zoom, z1: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)), t: 0, ms };
  camera.vx = 0;
  camera.vy = 0;
}

function stepFly(camera, dt) {
  const f = camera.fly;
  f.t += dt * 1000;
  const u = Math.min(1, f.t / f.ms);
  const e = 1 - (1 - u) ** 3; // ease-out
  camera.x = f.x0 + (f.x1 - f.x0) * e;
  camera.y = f.y0 + (f.y1 - f.y0) * e;
  if (f.z1 != null) camera.zoom = f.z0 * (f.z1 / f.z0) ** e; // зум — по логарифму, ровно на глаз
  if (u >= 1) camera.fly = null;
}

/** Шаг камеры без перетаскивания: перелёт, инерция и возврат за край. camera.vx, vy — клеток/с. */
export function stepCamera(camera, grid, dt) {
  if (camera.fly) {
    stepFly(camera, dt);
    return;
  }
  const vx = camera.vx || 0;
  const vy = camera.vy || 0;
  const out = camera.x < 0 || camera.x > grid.w || camera.y < 0 || camera.y > grid.h;
  if (!vx && !vy && !out) return;
  [camera.x, camera.vx] = axisStep(camera.x, vx, 0, grid.w, dt);
  [camera.y, camera.vy] = axisStep(camera.y, vy, 0, grid.h, dt);
  clampCamera(camera, grid);
}
