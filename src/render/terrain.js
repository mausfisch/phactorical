// Земля: клетки, руда, река, пристань, края поля, скалы. Цвета — из темы (render/theme.js).
// В проходе 'normal' рисует нормали поверхностей для шейдера освещения.
import { getTheme, shade } from './theme.js';
import { normalColor } from './painter.js';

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

function drawBoardEdges(ctx, view, w, h, normal, th) {
  const t = -0.6;
  const s = view.toScreen;
  ctx.fillStyle = normal ? N_Y : th.ground.edgeLeft;
  quad(ctx, [s(0, h, 0), s(w, h, 0), s(w, h, t), s(0, h, t)]);
  ctx.fill();
  ctx.fillStyle = normal ? N_X : th.ground.edgeRight;
  quad(ctx, [s(w, 0, 0), s(w, h, 0), s(w, h, t), s(w, 0, t)]);
  ctx.fill();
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

function drawRiver(ctx, view, x, y, time, th) {
  ctx.strokeStyle = th.terrain.river.streak;
  ctx.lineWidth = Math.max(1, 1.4 * view.scale);
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const u = 0.25 + i * 0.45 + (hash(x, y, i + 9) - 0.5) * 0.15;
    const off = (time * 0.35 + hash(x, y, i + 20)) % 1;
    const v0 = off - 0.15;
    const v1 = Math.min(1, v0 + 0.3);
    if (v1 <= 0) continue;
    const a = view.toScreen(x + u, y + Math.max(0, v0), 0.01);
    const b = view.toScreen(x + u, y + v1, 0.01);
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
  if (t === 'ore') return th.terrain.ore.base;
  if (t === 'rock') return shade(th.terrain.rock.top, 0.9);
  return th.ground.top;
}

/** Плоский слой земли (скалы-блоки рисуются в проходе объектов — drawRock). */
export function drawTerrain(ctx, view, state) {
  const th = getTheme();
  const normal = view.pass === 'normal';
  const { w, h, terrain } = state.grid;
  // края поля в буфер нормалей не пишем: иначе они «отбрасывают» тени на землю у кромки
  if (!normal) drawBoardEdges(ctx, view, w, h, normal, th);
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
      if (t === 'ore') drawOre(ctx, view, x, y, th);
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
}

/** Скала — тёмный блок высотой 0.6. */
export function drawRock(ctx, view, x, y) {
  const th = getTheme();
  const normal = view.pass === 'normal';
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
