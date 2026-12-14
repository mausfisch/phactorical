// Земля: клетки, руда, река, пристань, края поля, скалы. Цвета — из темы (render/theme.js).
// В проходе 'normal' рисует нормали поверхностей для шейдера освещения.
import { getTheme, shade } from './theme.js';
import { normalColor } from './painter.js';
import { drawBoundary, drawHorizon } from './horizon.js';
import { TILE_W, TILE_H } from '../config.js';
import { toWorld } from './iso.js';

const UP = normalColor(0, 0, 1);
const N_Y = normalColor(0, 1, 0);
const N_X = normalColor(1, 0, 0);

/** Детерминированный «шум» 0..1 от клетки и номера. */
function hash(x, y, k) {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Путь ромба клетки на высоте z. */
export function cellPath(ctx, view, x, y, z = 0, inset = 0) {
  const a = view.toScreen(x + inset, y + inset, z);
  const b = view.toScreen(x + 1 - inset, y + inset, z);
  const c = view.toScreen(x + 1 - inset, y + 1 - inset, z);
  const d = view.toScreen(x + inset, y + 1 - inset, z);
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.lineTo(c.sx, c.sy);
  ctx.lineTo(d.sx, d.sy);
  ctx.closePath();
}

function quad(ctx, p) {
  ctx.beginPath();
  ctx.moveTo(p[0].sx, p[0].sy);
  for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].sx, p[i].sy);
  ctx.closePath();
}

/**
 * Точки руды на клетке: решётка 2×2 в четвертях клетки (TZ-A6, docs/DESIGN.md §2.3).
 * Тот же ритм, что у точечной сетки поля, без случайного разброса.
 */
export function oreDots() {
  return [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
}

function drawOre(ctx, view, x, y, th) {
  ctx.fillStyle = th.terrain.ore.dot;
  const r = 0.075 * view.scale * 32;
  for (const [u, v] of oreDots(x, y)) {
    const p = view.toScreen(x + u, y + v, 0);
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRiver(ctx, view, x, y, time, th, across = false) {
  ctx.strokeStyle = th.terrain.river.streak;
  ctx.lineWidth = Math.max(1, 1.4 * view.scale);
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const u = 0.25 + i * 0.45 + (hash(x, y, i + 9) - 0.5) * 0.15;
    const off = (time * 0.35 + hash(x, y, i + 20)) % 1;
    const v0 = off - 0.15;
    const v1 = Math.min(1, v0 + 0.3);
    if (v1 <= 0) continue;
    const at = (v) => view.toScreen(x + (across ? v : u), y + (across ? u : v), 0.01);
    const a = at(Math.max(0, v0));
    const b = at(v1);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
}

function drawDock(ctx, view, x, y, th) {
  ctx.strokeStyle = th.terrain.dock.plank;
  ctx.lineWidth = Math.max(1, view.scale);
  for (let i = 1; i < 5; i++) {
    const a = view.toScreen(x + i / 5, y, 0.01);
    const b = view.toScreen(x + i / 5, y + 1, 0.01);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  }
}

function topColor(t, th) {
  if (t === 'river') return th.terrain.river.base;
  if (t === 'dock') return th.terrain.dock.base;
  if (t === 'ore' || t === 'cu' || t === 'al' || t === 'coalbed') return (th.terrain[t] || th.terrain.ore).base;
  if (t === 'rock') return shade(th.terrain.rock.top, 0.9);
  return th.ground.top;
}

/** Контур доски «Оп-арта»: прямые углы и один скруглённый (ближний к зрителю), как панель постера 1. */
// TZ-A10: скруглены все четыре угла одинаково (было — один, «оп-арт»-приём читался как случайность)
function boardPath(ctx, view, w, h, R) {
  const s = view.toScreen;
  const r = Math.min(R, w / 2, h / 2);
  const pts = [];
  const arc = (cx, cy, a0) => {
    for (let i = 0; i <= 6; i++) {
      const t = a0 + (i / 6) * (Math.PI / 2);
      pts.push(s(cx + Math.cos(t) * r, cy + Math.sin(t) * r, 0));
    }
  };
  arc(r, r, Math.PI); // (0,0)
  arc(w - r, r, -Math.PI / 2); // (w,0)
  arc(w - r, h - r, 0); // (w,h)
  arc(r, h - r, Math.PI / 2); // (0,h)
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
  ctx.closePath();
}

const groundDotPaths = new WeakMap();
const DOT_CHUNK = 16;
const ORE_MARKS = { ore: 0.1, cu: 0.13, al: 0.08, coalbed: 0.1 };

function fillDots(ctx, paths, colors) {
  for (let i = 0; i < paths.length; i++) {
    ctx.fillStyle = colors[i];
    ctx.fill(paths[i]);
  }
}

function rasterDots(paths, th, grid, x0, y0, x1, y1) {
  const x = (x0 - y1) * TILE_W / 2;
  const y = (x0 + y0) * TILE_H / 2;
  const w = (x1 - x0 + y1 - y0) * TILE_W / 2;
  const h = (x1 - x0 + y1 - y0) * TILE_H / 2;
  const bitmap = new OffscreenCanvas(w / 2, h / 2);
  const ctx = bitmap.getContext('2d');
  ctx.setTransform(0.5, 0, 0, 0.5, -x / 2, -y / 2);
  fillDots(ctx, paths, th.ground.dots);
  const view = {
    scale: 1,
    toScreen: (u, v) => ({ sx: (u - v) * TILE_W / 2, sy: (u + v) * TILE_H / 2 }),
  };
  for (let row = y0; row < y1; row++) for (let col = x0; col < x1; col++) {
    const kind = grid.terrain[row * grid.w + col];
    if (ORE_MARKS[kind]) drawOreOpart(ctx, view, col, row, th, 0, th.terrain[kind].dot, kind);
  }
  return { bitmap, th, x, y, w, h };
}

function drawGroundDots(ctx, view, grid, th, bounds) {
  const { w, h, terrain } = grid;
  let chunks = groundDotPaths.get(grid);
  if (!chunks) {
    chunks = new Map();
    groundDotPaths.set(grid, chunks);
  }
  const useRaster = w * h > 4096 && view.scale < 0.75 && typeof OffscreenCanvas !== 'undefined';
  const o = view.toScreen(0, 0, 0);
  ctx.save();
  ctx.translate(o.sx, o.sy);
  ctx.scale(view.scale, view.scale);
  for (let y0 = Math.floor(bounds.top / DOT_CHUNK) * DOT_CHUNK; y0 < bounds.bottom; y0 += DOT_CHUNK) {
    for (let x0 = Math.floor(bounds.left / DOT_CHUNK) * DOT_CHUNK; x0 < bounds.right; x0 += DOT_CHUNK) {
      const index = y0 * w + x0;
      const x1 = Math.min(w, x0 + DOT_CHUNK);
      const y1 = Math.min(h, y0 + DOT_CHUNK);
      let chunk = chunks.get(index);
      if (!chunk) {
        const paths = [new Path2D(), new Path2D()];
        const sizes = [0.07, 0.11, 0.15, 0.11];
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          if (terrain[y * w + x] !== 'ground') continue;
          const distance = Math.hypot(x + 0.5 - w / 2, (y + 0.5 - h / 2) * 1.15);
          const band = Math.floor(distance / 1.6) % sizes.length;
          const r = sizes[band] * TILE_W * 0.72;
          const sx = (x - y) * TILE_W / 2;
          const sy = (x + y + 1) * TILE_H / 2;
          const path = paths[band === 2 ? 1 : 0];
          path.moveTo(sx + r, sy);
          path.ellipse(sx, sy, r, r / 2, 0, 0, Math.PI * 2);
        }
        chunk = { paths };
        chunks.set(index, chunk);
      }
      if (useRaster) {
        if (chunk.raster?.th !== th) chunk.raster = rasterDots(chunk.paths, th, grid, x0, y0, x1, y1);
        const { bitmap, x, y, w, h } = chunk.raster;
        ctx.drawImage(bitmap, x, y, w, h);
      } else {
        fillDots(ctx, chunk.paths, th.ground.dots);
      }
    }
  }
  ctx.restore();
  return useRaster;
}

function visibleTerrain(state, view) {
  const { w, h } = state.grid;
  if (!view.W || !view.H || !state.camera) return { left: 0, right: w, top: 0, bottom: h };
  const corners = [[0, 0], [view.W, 0], [view.W, view.H], [0, view.H]]
    .map(([x, y]) => toWorld(x, y, state.camera, view.W, view.H));
  return {
    left: Math.max(0, Math.floor(Math.min(...corners.map((p) => p.wx))) - 2),
    right: Math.min(w, Math.ceil(Math.max(...corners.map((p) => p.wx))) + 2),
    top: Math.max(0, Math.floor(Math.min(...corners.map((p) => p.wy))) - 2),
    bottom: Math.min(h, Math.ceil(Math.max(...corners.map((p) => p.wy))) + 2),
  };
}

/**
 * Поле «Оп-арта» (TZ-A7 §2.9): плоскость без боковых граней с волосяной кромкой, полутоновая
 * решётка дисков концентрическими ступенями, волосяная линия раз в 4 клетки, руда — решётка дисков.
 */
function drawOpartTerrain(ctx, view, state, th) {
  const { w, h, terrain } = state.grid;
  const s = view.toScreen;
  const time = view.realTime || 0;
  boardPath(ctx, view, w, h, Math.min(0.6, th.ground.corner || 0.6));
  ctx.fillStyle = th.ground.top;
  ctx.fill();
  const bounds = visibleTerrain(state, view);
  const cachedOre = drawGroundDots(ctx, view, state.grid, th, bounds);
  for (let y = bounds.top; y < bounds.bottom; y++) {
    for (let x = bounds.left; x < bounds.right; x++) {
      const t = terrain[y * w + x];
      if (t === 'river') {
        cellPath(ctx, view, x, y, 0);
        ctx.fillStyle = th.terrain.river.base;
        ctx.fill();
      } else if (t === 'dock') {
        cellPath(ctx, view, x, y, 0, 0.04);
        ctx.fillStyle = th.terrain.dock.base;
        ctx.fill();
        drawDock(ctx, view, x, y, th);
      } else if (!cachedOre && ORE_MARKS[t]) {
        drawOreOpart(ctx, view, x, y, th, time, (th.terrain[t] || th.terrain.ore).dot, t);
      }
    }
  }
  drawOpartRiver(ctx, view, state, th, time, bounds);
  // волосяная сетка раз в 4 клетки
  ctx.strokeStyle = th.ground.line;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 4; x < w; x += 4) {
    const p0 = s(x, 0, 0);
    const p1 = s(x, h, 0);
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
  }
  for (let y = 4; y < h; y += 4) {
    const p0 = s(0, y, 0);
    const p1 = s(w, y, 0);
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * Вода «Оп-арта» (TZ-A11, правка человека): не яркие штрихи, а тёмная гладь с тонкими параллельными
 * линиями течения (как «Current» Бриджет Райли). Линии слегка волнятся и огибают то, что стоит в воде
 * (колесо), — расходятся перед ним и сходятся за ним. По течению медленно идёт светлая волна,
 * яркость линий — три ступени. Кромка русла — волосяная лавандовая линия.
 */
export const RIVER_LINES = 4;
export function riverOffset(X, Y, time, obstacles) {
  let u = 0.03 * Math.sin(Y * 1.7 + X * 2.3 - time * 0.6);
  for (const o of obstacles) {
    const dy = Y - o.y;
    const side = X - o.x;
    const a = Math.abs(side);
    if (a > 1 || Math.abs(dy) > 1.6) continue;
    const k = Math.exp(-(dy * dy) / 0.32) * (1 - a);
    u += (side >= 0 ? 1 : -1) * 0.3 * k;
  }
  return u;
}

function drawOpartRiver(ctx, view, state, th, time, bounds) {
  const { w, h, terrain, tiles } = state.grid;
  const isRiver = (x, y) => x >= 0 && y >= 0 && x < w && y < h && terrain[y * w + x] === 'river';
  const obstacles = [];
  for (let y = bounds.top; y < bounds.bottom; y++) for (let x = bounds.left; x < bounds.right; x++) if (isRiver(x, y) && tiles && tiles[y * w + x]) obstacles.push({ x: x + 0.5, y: y + 0.5 });
  const paths = [new Path2D(), new Path2D(), new Path2D()];
  const SEG = 5;
  // на мелком зуме линии ближе 5 px сливаются — вдвое реже
  const lines = view.scale < 0.7 ? RIVER_LINES / 2 : RIVER_LINES;
  for (let y = bounds.top; y < bounds.bottom; y++) {
    for (let x = bounds.left; x < bounds.right; x++) {
      if (!isRiver(x, y)) continue;
      for (let i = 0; i < lines; i++) {
        const X = x + (i + 0.5) / lines;
        for (let k = 0; k < SEG; k++) {
          const y0 = y + k / SEG;
          const y1 = y + (k + 1) / SEG;
          // светлая волна по течению: период ~12 с, три ступени яркости
          const b = 0.5 + 0.5 * Math.sin((y0 + 0.1) * 0.8 - time * 0.5 + X * 0.15);
          const p = paths[b < 0.55 ? 0 : b < 0.85 ? 1 : 2];
          const a = view.toScreen(X + riverOffset(X, y0, time, obstacles), y0, 0.005);
          const c = view.toScreen(X + riverOffset(X, y1, time, obstacles), y1, 0.005);
          p.moveTo(a.sx, a.sy);
          p.lineTo(c.sx, c.sy);
        }
      }
    }
  }
  ctx.lineWidth = Math.max(0.75, 0.9 * view.scale);
  ctx.lineCap = 'round';
  ctx.strokeStyle = th.terrain.river.streak;
  [0.12, 0.22, 0.4].forEach((al, i) => {
    ctx.globalAlpha = al;
    ctx.stroke(paths[i]);
  });
  // кромка русла
  const edge = new Path2D();
  for (let y = bounds.top; y < bounds.bottom; y++) {
    for (let x = bounds.left; x < bounds.right; x++) {
      if (!isRiver(x, y)) continue;
      const seg = (u0, v0, u1, v1) => {
        const a = view.toScreen(u0, v0, 0.005);
        const b = view.toScreen(u1, v1, 0.005);
        edge.moveTo(a.sx, a.sy);
        edge.lineTo(b.sx, b.sy);
      };
      if (!isRiver(x - 1, y) && x > 0) seg(x, y, x, y + 1);
      if (!isRiver(x + 1, y) && x < w - 1) seg(x + 1, y, x + 1, y + 1);
      if (!isRiver(x, y - 1) && y > 0) seg(x, y, x + 1, y);
      if (!isRiver(x, y + 1) && y < h - 1) seg(x, y + 1, x + 1, y + 1);
    }
  }
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = th.ground.edge;
  ctx.lineWidth = 1;
  ctx.stroke(edge);
  ctx.globalAlpha = 1;
}

/** Руда «Оп-арта»: решётка дисков, по которой бежит слабая волна размера (карта интенсивности, постер 3). */
function drawOreOpart(ctx, view, x, y, th, time, dot = th.terrain.ore.dot, kind = 'ore') {
  ctx.fillStyle = dot;
  // разные залежи — разный ритм: медь крупнее и реже, бокситы — мельче, пласт угля — ровный и тусклый
  const size = ORE_MARKS[kind];
  for (const [u, v] of oreDots(x, y)) {
    const k = kind === 'coalbed' ? 1 : 0.85 + 0.15 * Math.sin(time * 1.6 - (x + u + y + v) * 0.9);
    const r = size * k * view.scale * 32;
    const p = view.toScreen(x + u, y + v, 0);
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Декоративная клетка использует ту же геометрию и палитру, что игровая. */
function drawOuterCell(ctx, view, x, y, terrain, th, across) {
  cellPath(ctx, view, x, y);
  ctx.fillStyle = topColor(terrain, th);
  ctx.fill();
  if (terrain === 'ore') drawOre(ctx, view, x, y, th);
  if (terrain === 'river') {
    ctx.globalAlpha *= 0.5;
    drawRiver(ctx, view, x, y, 0, th, across);
  }
}

/** Плоский слой земли (скалы-блоки рисуются в проходе объектов — drawRock). */
export function drawTerrain(ctx, view, state) {
  const th = getTheme();
  if (view.pass !== 'normal') drawHorizon(ctx, view, state.grid, th, drawOuterCell);
  if (th.modelSet === 'opart') {
    if (view.pass !== 'normal') {
      drawOpartTerrain(ctx, view, state, th);
      drawBoundary(ctx, view, state.grid);
    }
    return;
  }
  const normal = view.pass === 'normal';
  const { w, h, terrain } = state.grid;
  const time = view.realTime || 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = terrain[y * w + x];
      cellPath(ctx, view, x, y, 0);
      ctx.fillStyle = normal ? UP : topColor(t, th);
      ctx.fill();
      if (normal) continue;
      if (th.ground.grid === 'lines') {
        ctx.strokeStyle = th.ground.line;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (t === 'ore' || t === 'cu' || t === 'al' || t === 'coalbed') drawOre(ctx, view, x, y, th);
      else if (t === 'river') drawRiver(ctx, view, x, y, time, th);
      else if (t === 'dock') drawDock(ctx, view, x, y, th);
    }
  }
  if (!normal && th.ground.grid === 'dots') {
    ctx.fillStyle = th.ground.line;
    const r = Math.max(0.8, 1.3 * view.scale);
    for (let y = 1; y < h; y++) {
      for (let x = 1; x < w; x++) {
        const p = view.toScreen(x, y, 0);
        ctx.fillRect(p.sx - r, p.sy - r / 2, r * 2, r);
      }
    }
  }
  if (!normal) drawBoundary(ctx, view, state.grid);
}

/** Скала — тёмный блок высотой 0.6. */
export function drawRock(ctx, view, x, y) {
  const th = getTheme();
  const normal = view.pass === 'normal';
  if (th.modelSet === 'opart') {
    // скала «Оп-арта» — не куб, а провал: пустота с концентрическими кольцами (постер 3)
    if (normal) return;
    cellPath(ctx, view, x, y, 0, 0.06);
    ctx.fillStyle = th.bg;
    ctx.fill();
    ctx.strokeStyle = th.ground.line;
    ctx.lineWidth = 1;
    for (const k of [0.32, 0.2]) {
      const c = view.toScreen(x + 0.5, y + 0.5, 0);
      const r = k * view.scale * 64;
      ctx.beginPath();
      ctx.ellipse(c.sx, c.sy, r * 0.72, r * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  const s = view.toScreen;
  const z = 0.6;
  ctx.fillStyle = normal ? N_Y : th.terrain.rock.side;
  quad(ctx, [s(x, y + 1, 0), s(x + 1, y + 1, 0), s(x + 1, y + 1, z), s(x, y + 1, z)]);
  ctx.fill();
  ctx.fillStyle = normal ? N_X : shade(th.terrain.rock.side, 0.85);
  quad(ctx, [s(x + 1, y, 0), s(x + 1, y + 1, 0), s(x + 1, y + 1, z), s(x + 1, y, z)]);
  ctx.fill();
  cellPath(ctx, view, x, y, z);
  ctx.fillStyle = normal ? UP : th.terrain.rock.top;
  ctx.fill();
}
