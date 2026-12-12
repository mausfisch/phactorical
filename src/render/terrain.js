// Земля: клетки, руда, река, пристань, края поля, скалы. Владелец — TZ-A1.
import { COLORS } from '../config.js';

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

/** Края поля — «плита» толщиной 0.6 единицы высоты. */
function drawBoardEdges(ctx, view, w, h) {
  const t = -0.6;
  const s = view.toScreen;
  ctx.fillStyle = '#26282c';
  quad(ctx, [s(0, h, 0), s(w, h, 0), s(w, h, t), s(0, h, t)]);
  ctx.fill();
  ctx.fillStyle = '#212327';
  quad(ctx, [s(w, 0, 0), s(w, h, 0), s(w, h, t), s(w, 0, t)]);
  ctx.fill();
}

function drawOre(ctx, view, x, y) {
  const n = 5 + Math.floor(hash(x, y, 1) * 3);
  ctx.fillStyle = COLORS.ore;
  for (let i = 0; i < n; i++) {
    const u = 0.15 + hash(x, y, i * 3 + 2) * 0.7;
    const v = 0.15 + hash(x, y, i * 3 + 3) * 0.7;
    const r = (0.035 + hash(x, y, i * 3 + 4) * 0.05) * view.scale * 32;
    const p = view.toScreen(x + u, y + v, 0);
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRiver(ctx, view, x, y, time) {
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = Math.max(1, view.scale);
  for (let i = 0; i < 2; i++) {
    const u = 0.25 + i * 0.45 + (hash(x, y, i + 9) - 0.5) * 0.15;
    const off = ((time * 0.35 + hash(x, y, i + 20)) % 1);
    const v0 = off * 1.0 - 0.15;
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

function drawDock(ctx, view, x, y) {
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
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

const TOP = {
  ground: COLORS.groundTop,
  ore: COLORS.groundTop,
  river: COLORS.river,
  rock: '#2c2e33',
  dock: COLORS.dock,
};

/** Плоский слой земли (скалы-блоки рисуются в проходе объектов — drawRock). */
export function drawTerrain(ctx, view, state) {
  const { w, h, terrain } = state.grid;
  drawBoardEdges(ctx, view, w, h);
  const time = view.realTime || 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = terrain[y * w + x];
      cellPath(ctx, view, x, y, 0);
      ctx.fillStyle = TOP[t] || COLORS.groundTop;
      ctx.fill();
      ctx.strokeStyle = COLORS.gridLine;
      ctx.lineWidth = 1;
      ctx.stroke();
      if (t === 'ore') drawOre(ctx, view, x, y);
      else if (t === 'river') drawRiver(ctx, view, x, y, time);
      else if (t === 'dock') drawDock(ctx, view, x, y);
    }
  }
}

/** Скала — тёмный блок высотой 0.6. */
export function drawRock(ctx, view, x, y) {
  const s = view.toScreen;
  const z = 0.6;
  ctx.fillStyle = '#1f2124';
  quad(ctx, [s(x, y + 1, 0), s(x + 1, y + 1, 0), s(x + 1, y + 1, z), s(x, y + 1, z)]);
  ctx.fill();
  ctx.fillStyle = '#1b1c1f';
  quad(ctx, [s(x + 1, y, 0), s(x + 1, y + 1, 0), s(x + 1, y + 1, z), s(x + 1, y, z)]);
  ctx.fill();
  cellPath(ctx, view, x, y, z);
  ctx.fillStyle = COLORS.rockTop;
  ctx.fill();
}
