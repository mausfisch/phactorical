// Компоненты в изометрии: белые блоки + акцент категории, анимация по ω (TZ-A1, задача 4).
// Параметр t в drawTile/getAnchors — фаза анимации тайла: число (рад) или объект
// { phase, belt, strike } из animPhase(state, key).
import { COLORS } from '../config.js';
import { DIRS, opposite } from '../dirs.js';
import { COMPONENTS, defaultParams, itemPorts } from '../components.js';
import { key } from '../state.js';
import { C } from '../physics.js';

const TAU = Math.PI * 2;
const RED = new Set(['stalled', 'jammed', 'conflict']);
const WARN = new Set(['blocked', 'overloaded', 'starved', 'coal_limited']);

const PAL = { top: COLORS.faceTop, left: COLORS.faceLeft, right: COLORS.faceRight };
const PAL_OFF = { top: '#a9a9a5', left: '#92928f', right: '#7f7f7c' };
const PAL_DARK = { top: '#4a4d53', left: '#3b3d42', right: '#33353a' };
const ITEM_COLOR = { ore: '#c07040', coal: '#111111', parts: '#ffffff' };

const tileM = () => C.TILE_M || 5;
const strikesPerPart = () => C.STRIKES_PER_PART || 4;

// ───────────────────────── анимация ─────────────────────────

/**
 * Плавно догоняет ω и скорость лент, крутит фазы. Вызывается рендером раз в кадр.
 * @param {object} state @param {number} dt реальное время кадра, с
 */
export function advanceAnim(state, dt) {
  const prev = (state.ui.anim = state.ui.anim || {});
  const next = {};
  const { w, h, tiles } = state.grid;
  const k = 1 - Math.exp(-dt / 0.3);
  const run = state.paused ? 0 : dt * (state.speed || 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tile = tiles[y * w + x];
      if (!tile) continue;
      const id = key(x, y);
      const a = prev[id] || { phase: 0, w: 0, belt: 0, v: 0, strike: 0 };
      const res = state.sim.tiles[id];
      const target = res && Number.isFinite(res.omega) ? res.omega : 0;
      a.w += (target - a.w) * k;
      a.phase += Math.min(Math.max(a.w, 0), 12) * run;
      const vt = res && res.info && Number.isFinite(res.info.v) ? res.info.v : 0;
      a.v += (vt - a.v) * k;
      a.belt += (a.v / tileM()) * 3 * run;
      const cap = res && res.info && Number.isFinite(res.info.capacity) ? res.info.capacity : 0;
      a.strike += Math.min(cap * strikesPerPart(), 4) * run * (a.w > 0.01 ? 1 : 0);
      next[id] = a;
    }
  }
  state.ui.anim = next;
}

/** Фазы анимации тайла (для drawTile/getAnchors). */
export function animPhase(state, id) {
  const a = state.ui.anim && state.ui.anim[id];
  return a || { phase: 0, belt: 0, strike: 0, w: 0 };
}

function phases(t) {
  if (typeof t === 'number') return { phase: t, belt: t / TAU, strike: t / TAU, w: 0 };
  return t || { phase: 0, belt: 0, strike: 0, w: 0 };
}

// ───────────────────────── геометрия ─────────────────────────

/** Локальная система тайла: u — вперёд, v — вправо (в клетках), центр клетки. */
function frame(tile, x, y) {
  const f = DIRS[tile.rot || 0];
  const r = DIRS[((tile.rot || 0) + 1) % 4];
  const cx = x + 0.5;
  const cy = y + 0.5;
  return {
    f, r,
    w(u, v, z = 0) {
      return { x: cx + u * f.dx + v * r.dx, y: cy + u * f.dy + v * r.dy, z };
    },
  };
}

function S(view, p) {
  return view.toScreen(p.x, p.y, p.z);
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
  ctx.closePath();
}

function lw(view, px = 1.5) {
  return Math.max(1, px * view.scale);
}

/** Брусок по мировому прямоугольнику [x0,x1]×[y0,y1] от z0 до z1. */
function prism(ctx, view, x0, y0, x1, y1, z0, z1, pal) {
  const s = view.toScreen;
  ctx.lineWidth = 1;
  ctx.strokeStyle = COLORS.outline;
  ctx.fillStyle = pal.left; // грань со стороны +y
  poly(ctx, [s(x0, y1, z0), s(x1, y1, z0), s(x1, y1, z1), s(x0, y1, z1)]);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.right; // грань со стороны +x
  poly(ctx, [s(x1, y0, z0), s(x1, y1, z0), s(x1, y1, z1), s(x1, y0, z1)]);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.top;
  poly(ctx, [s(x0, y0, z1), s(x1, y0, z1), s(x1, y1, z1), s(x0, y1, z1)]);
  ctx.fill(); ctx.stroke();
}

/** Брусок в локальных координатах тайла. */
function box(ctx, view, F, u0, v0, u1, v1, z0, z1, pal) {
  const a = F.w(u0, v0);
  const b = F.w(u1, v1);
  prism(ctx, view, Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y), z0, z1, pal);
}

/** Плоскость: точка (a, b) ↦ экран, где o — центр, U и V — мировые векторы осей. */
function plane(view, o, U, V) {
  return (a, b) => view.toScreen(o.x + a * U.x + b * V.x, o.y + a * U.y + b * V.y, o.z + a * U.z + b * V.z);
}

// Единица высоты (TILE_Z) — половина клетки: в вертикальных плоскостях берём z-ось длиной 2,
// чтобы колёса были круглыми, а не сплюснутыми.
const ZUP = { x: 0, y: 0, z: 2 };

function circlePts(P, r, n = 24, rot = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = rot + (i / n) * TAU;
    out.push(P(Math.cos(t) * r, Math.sin(t) * r));
  }
  return out;
}

function gearShape(ctx, P, r, teeth, phase, fill) {
  const pts = [];
  const n = teeth * 2;
  for (let i = 0; i < n; i++) {
    const a0 = phase + (i / n) * TAU;
    const rr = i % 2 === 0 ? r : r * 0.8;
    pts.push(P(Math.cos(a0) * rr, Math.sin(a0) * rr));
    pts.push(P(Math.cos(a0 + TAU / n) * rr, Math.sin(a0 + TAU / n) * rr));
  }
  poly(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 1;
  ctx.stroke();
  poly(ctx, circlePts(P, r * 0.25, 12));
  ctx.fillStyle = '#2b2d31';
  ctx.fill();
}

function line(ctx, a, b, color, width) {
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** Короткий вал от центра тайла к стороне side (локальные u/v). */
function stub(ctx, view, F, side, pal, from = 0.3) {
  const t = 0.07;
  const z0 = 0.21;
  const z1 = 0.37;
  if (side === 'F') box(ctx, view, F, from, -t, 0.5, t, z0, z1, pal);
  else if (side === 'B') box(ctx, view, F, -0.5, -t, -from, t, z0, z1, pal);
  else if (side === 'R') box(ctx, view, F, -t, from, t, 0.5, z0, z1, pal);
  else if (side === 'L') box(ctx, view, F, -t, -0.5, t, -from, z0, z1, pal);
}

function accentPal(color) {
  return { top: color, left: shade(color, 0.82), right: shade(color, 0.68) };
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k);
  const g = Math.round(((n >> 8) & 255) * k);
  const b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

// ───────────────────────── отдельные компоненты ─────────────────────────

function drawShaft(ctx, view, F, A, pal, accent) {
  box(ctx, view, F, -0.12, -0.17, 0.12, 0.17, 0, 0.3, accentPal(accent));
  box(ctx, view, F, -0.5, -0.08, 0.5, 0.08, 0.21, 0.37, pal);
  // бегущие полосы на верхней грани показывают вращение
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let k = 0; k < 2; k++) {
    const c = ((((A.phase / TAU) * 0.6 + k * 0.5) % 1) + 1) % 1 - 0.5;
    const u0 = Math.max(-0.5, c - 0.04);
    const u1 = Math.min(0.5, c + 0.04);
    poly(ctx, [S(view, F.w(u0, -0.08, 0.37)), S(view, F.w(u1, -0.08, 0.37)), S(view, F.w(u1, 0.08, 0.37)), S(view, F.w(u0, 0.08, 0.37))]);
    ctx.fill();
  }
}

function drawGearbox(ctx, view, F, A, pal, accent, params) {
  stub(ctx, view, F, 'B', pal, 0.32);
  stub(ctx, view, F, 'F', pal, 0.32);
  box(ctx, view, F, -0.34, -0.34, 0.34, 0.34, 0, 0.62, pal);
  const z1 = params.z1 || 20;
  const z2 = params.z2 || 20;
  const r1 = 0.07 + 0.11 * (z1 / 80);
  const r2 = 0.07 + 0.11 * (z2 / 80);
  const top = 0.63;
  const U = { x: F.f.dx, y: F.f.dy, z: 0 };
  const V = { x: F.r.dx, y: F.r.dy, z: 0 };
  const pIn = F.w(-0.14, 0, top);
  const pOut = F.w(-0.14 + r1 + r2 * 0.95, 0, top);
  gearShape(ctx, plane(view, pIn, U, V), r1, Math.max(6, Math.round(z1 / 5)), A.phase, accent);
  gearShape(ctx, plane(view, pOut, U, V), r2, Math.max(6, Math.round(z2 / 5)), -A.phase * (z1 / z2), shade(accent, 0.85));
}

function drawBevel(ctx, view, F, A, pal, accent) {
  stub(ctx, view, F, 'B', pal, 0.3);
  stub(ctx, view, F, 'R', pal, 0.3);
  box(ctx, view, F, -0.3, -0.3, 0.3, 0.3, 0, 0.55, pal);
  const U = { x: F.f.dx, y: F.f.dy, z: 0 };
  const V = { x: F.r.dx, y: F.r.dy, z: 0 };
  gearShape(ctx, plane(view, F.w(0, 0, 0.56), U, V), 0.17, 10, A.phase, accent);
  // стрелка-уголок
  line(ctx, S(view, F.w(-0.22, 0, 0.57)), S(view, F.w(0, 0, 0.57)), '#2b2d31', lw(view, 1.2));
  line(ctx, S(view, F.w(0, 0, 0.57)), S(view, F.w(0, 0.22, 0.57)), '#2b2d31', lw(view, 1.2));
}

function drawTee(ctx, view, F, A, pal, accent) {
  stub(ctx, view, F, 'B', pal, 0.28);
  stub(ctx, view, F, 'F', pal, 0.28);
  stub(ctx, view, F, 'R', pal, 0.28);
  box(ctx, view, F, -0.28, -0.28, 0.28, 0.28, 0, 0.52, pal);
  const U = { x: F.f.dx, y: F.f.dy, z: 0 };
  const V = { x: F.r.dx, y: F.r.dy, z: 0 };
  gearShape(ctx, plane(view, F.w(0, 0, 0.53), U, V), 0.15, 9, A.phase, accent);
}

function crankGeom(F, params, phase) {
  const R = params.R ?? 0.25;
  const rv = 0.12 + 0.28 * ((R - 0.2) / 0.6);
  const hub = F.w(-0.3, 0, 1.05);
  const end = {
    x: hub.x + Math.cos(phase) * rv * F.r.dx,
    y: hub.y + Math.cos(phase) * rv * F.r.dy,
    z: hub.z + Math.sin(phase) * rv * 2,
  };
  return { hub, end, rv };
}

function drawCrank(ctx, view, F, A, pal, accent, params) {
  stub(ctx, view, F, 'F', pal, 0.32);
  box(ctx, view, F, 0.2, -0.12, 0.32, 0.12, 0, 1.15, pal); // корпус передачи
  box(ctx, view, F, -0.26, -0.05, -0.18, 0.05, 0, 0.9, pal); // стойки
  box(ctx, view, F, 0.1, -0.05, 0.18, 0.05, 0, 0.9, pal);
  box(ctx, view, F, -0.28, -0.15, 0.2, 0.15, 0.9, 1.2, pal); // барабан
  const g = crankGeom(F, params, A.phase);
  const hubS = S(view, g.hub);
  const endS = S(view, g.end);
  line(ctx, hubS, endS, accent, lw(view, 3));
  ctx.beginPath();
  ctx.arc(endS.sx, endS.sy, lw(view, 3), 0, TAU);
  ctx.fillStyle = accent;
  ctx.fill();
  // рабочий-«палочка»
  const feet = F.w(-0.36, 0.42, 0);
  const hip = F.w(-0.36, 0.42, 0.75);
  const shoulder = F.w(-0.36, 0.42, 1.3);
  const head = S(view, F.w(-0.36, 0.42, 1.55));
  const w2 = lw(view, 2);
  line(ctx, S(view, feet), S(view, hip), COLORS.faceLeft, w2);
  line(ctx, S(view, F.w(-0.36, 0.3, 0)), S(view, hip), COLORS.faceLeft, w2);
  line(ctx, S(view, hip), S(view, shoulder), COLORS.faceTop, w2);
  line(ctx, S(view, shoulder), endS, COLORS.faceTop, w2);
  ctx.beginPath();
  ctx.arc(head.sx, head.sy, lw(view, 4), 0, TAU);
  ctx.fillStyle = COLORS.faceTop;
  ctx.fill();
}

function bucketZ(phase) {
  return 0.25 + 1.55 * (0.5 - 0.5 * Math.cos(phase / 4));
}

function drawHoist(ctx, view, F, A, pal, accent) {
  // устье шахты
  const hole = plane(view, F.w(0.05, 0, 0.01), { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  poly(ctx, circlePts(hole, 0.22, 16));
  ctx.fillStyle = '#141517';
  ctx.fill();
  stub(ctx, view, F, 'B', pal, 0.42);
  box(ctx, view, F, -0.47, -0.15, -0.3, 0.15, 0.15, 0.5, pal); // барабан
  const top = 2.2;
  const legs = [[-0.38, -0.38], [0.38, -0.38], [0.38, 0.38], [-0.38, 0.38]];
  const tops = legs.map(([u, v]) => F.w(u * 0.25, v * 0.25, top));
  const w2 = lw(view, 2.2);
  // задние ноги, трос, бадья, передние ноги
  for (const i of [0, 3]) line(ctx, S(view, F.w(legs[i][0], legs[i][1], 0)), S(view, tops[i]), COLORS.faceLeft, w2);
  const bz = bucketZ(A.phase);
  line(ctx, S(view, F.w(-0.14, 0, top + 0.1)), S(view, F.w(-0.38, 0, 0.42)), '#cfcfcf', lw(view, 1));
  line(ctx, S(view, F.w(0.05, 0, top + 0.1)), S(view, F.w(0.05, 0, bz + 0.22)), '#cfcfcf', lw(view, 1));
  box(ctx, view, F, -0.07, -0.1, 0.17, 0.1, bz, bz + 0.22, accentPal(accent));
  for (const i of [1, 2]) line(ctx, S(view, F.w(legs[i][0], legs[i][1], 0)), S(view, tops[i]), COLORS.faceTop, w2);
  box(ctx, view, F, -0.12, -0.12, 0.12, 0.12, top - 0.06, top, pal);
  const sheave = plane(view, F.w(-0.04, 0, top + 0.2), { x: F.f.dx, y: F.f.dy, z: 0 }, ZUP);
  gearShape(ctx, sheave, 0.13, 8, A.phase, accent);
}

function drawWaterwheel(ctx, view, F, A, pal, accent) {
  stub(ctx, view, F, 'F', pal, 0.05);
  const o = F.w(-0.08, 0, 1.0);
  const P = plane(view, o, { x: F.r.dx, y: F.r.dy, z: 0 }, ZUP);
  const R = 0.6;
  const w1 = lw(view, 1.6);
  for (let i = 0; i < 8; i++) {
    const a = A.phase + (i / 8) * TAU;
    line(ctx, P(0, 0), P(Math.cos(a) * R, Math.sin(a) * R), COLORS.faceLeft, w1);
    line(ctx, P(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78), P(Math.cos(a) * R * 1.08, Math.sin(a) * R * 1.08), accent, lw(view, 3.5));
  }
  poly(ctx, circlePts(P, R, 28));
  ctx.strokeStyle = COLORS.faceTop;
  ctx.lineWidth = lw(view, 2);
  ctx.stroke();
  poly(ctx, circlePts(P, 0.09, 10));
  ctx.fillStyle = COLORS.faceTop;
  ctx.fill();
}

function drawDrill(ctx, view, F, A, pal, accent) {
  stub(ctx, view, F, 'B', pal, 0.38);
  box(ctx, view, F, -0.48, -0.14, -0.3, 0.14, 0, 0.42, pal); // мотор
  const base = [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]];
  const H = 1.9;
  const w2 = lw(view, 1.8);
  const pts = (z, k) => base.map(([u, v]) => S(view, F.w(u * k, v * k, z)));
  const b0 = pts(0, 1);
  const b1 = pts(H, 0.25);
  const mid = pts(H * 0.5, 0.62);
  // спираль бура в центре
  const bitTop = 0.9;
  for (let i = 0; i < 6; i++) {
    const z0 = (i / 6) * bitTop;
    const z1 = ((i + 1) / 6) * bitTop;
    const a0 = A.phase * 2 + i * 1.2;
    const a1 = a0 + 1.2;
    line(ctx, S(view, F.w(Math.cos(a0) * 0.08, Math.sin(a0) * 0.08, z0)), S(view, F.w(Math.cos(a1) * 0.08, Math.sin(a1) * 0.08, z1)), accent, lw(view, 2.2));
  }
  for (const i of [0, 3, 1, 2]) {
    const c = i === 1 || i === 2 ? COLORS.faceTop : COLORS.faceLeft;
    line(ctx, b0[i], b1[i], c, w2);
  }
  for (let i = 0; i < 4; i++) {
    line(ctx, mid[i], mid[(i + 1) % 4], COLORS.faceLeft, lw(view, 1));
    line(ctx, b0[i], mid[(i + 1) % 4], COLORS.faceLeft, lw(view, 0.8));
  }
  box(ctx, view, F, -0.09, -0.09, 0.09, 0.09, H, H + 0.14, accentPal(accent));
}

function beltFeedSides(tile, x, y, state) {
  if (!state) return { back: true, sides: [] };
  const sides = [];
  let back = false;
  const ports = itemPorts(tile);
  for (const d of ports.in) {
    const nx = x + DIRS[d].dx;
    const ny = y + DIRS[d].dy;
    if (nx < 0 || ny < 0 || nx >= state.grid.w || ny >= state.grid.h) continue;
    const n = state.grid.tiles[ny * state.grid.w + nx];
    if (!n) continue;
    const np = itemPorts(n);
    if (np.out === opposite(d)) {
      if (d === opposite(tile.rot)) back = true;
      else sides.push(d === (tile.rot + 1) % 4 ? 'R' : 'L');
    }
  }
  return { back, sides };
}

function beltStrip(ctx, view, F, A, u0, u1, z) {
  const h = 0.3;
  box(ctx, view, F, u0, -h, u1, h, 0, z, { top: '#55585e', left: '#e0e0dc', right: '#c4c4bf' });
  // шевроны
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = lw(view, 1.3);
  const len = u1 - u0;
  for (let k = 0; k < 3; k++) {
    const c = u0 + ((((A.belt || 0) + k / 3) % 1) + 1) % 1 * len;
    if (c - 0.08 < u0 || c > u1) continue;
    const p1 = S(view, F.w(c - 0.08, -0.18, z));
    const p2 = S(view, F.w(c, 0, z));
    const p3 = S(view, F.w(c - 0.08, 0.18, z));
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.stroke();
  }
}

function beltItems(ctx, view, F, A, res, state, z) {
  if (!res || res.belt == null || res.belt < 0 || !state) return;
  const belt = state.sim.belts && state.sim.belts[res.belt];
  const v = res.info && res.info.v;
  if (!belt || !v) return;
  const out = belt.outflow || {};
  const total = (out.ore || 0) + (out.coal || 0) + (out.parts || 0);
  const n = Math.max(0, Math.min(6, Math.round(((total / v) * tileM()) / 2)));
  if (!n) return;
  let item = 'ore';
  for (const k of ['coal', 'parts']) if ((out[k] || 0) > (out[item] || 0)) item = k;
  ctx.fillStyle = ITEM_COLOR[item];
  const s = Math.max(2, 4 * view.scale);
  for (let i = 0; i < n; i++) {
    const u = -0.5 + ((((A.belt || 0) + i / n) % 1) + 1) % 1;
    const p = S(view, F.w(u, 0, z + 0.03));
    ctx.fillRect(p.sx - s / 2, p.sy - s / 2, s, s);
  }
}

function drawBelt(ctx, view, F, A, tile, x, y, res, state) {
  const z = 0.12;
  const feed = beltFeedSides(tile, x, y, state);
  if (!feed.back && feed.sides.length) {
    beltStrip(ctx, view, F, A, -0.3, 0.5, z);
    for (const s of feed.sides) {
      const sign = s === 'R' ? 1 : -1;
      const a = F.w(-0.3, sign * 0.5);
      const b = F.w(0.3, sign * 0.3);
      prism(ctx, view, Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y), 0, z, { top: '#55585e', left: '#e0e0dc', right: '#c4c4bf' });
    }
  } else {
    beltStrip(ctx, view, F, A, -0.5, 0.5, z);
  }
  beltItems(ctx, view, F, A, res, state, z);
}

function drawBeltdrive(ctx, view, F, A, tile, x, y, res, state, pal, accent) {
  drawBelt(ctx, view, F, A, tile, x, y, res, state);
  stub(ctx, view, F, 'L', pal, 0.17);
  stub(ctx, view, F, 'R', pal, 0.17);
  box(ctx, view, F, -0.17, -0.17, 0.17, 0.17, 0.12, 0.5, pal);
  const P = plane(view, F.w(0, 0, 0.51), { x: F.f.dx, y: F.f.dy, z: 0 }, { x: F.r.dx, y: F.r.dy, z: 0 });
  gearShape(ctx, P, 0.11, 8, A.phase, accent);
}

function hammerZ(strike) {
  return 0.45 + 0.85 * (0.5 + 0.5 * Math.cos(strike * TAU));
}

function drawPress(ctx, view, F, A, pal, accent) {
  stub(ctx, view, F, 'B', pal, 0.38);
  box(ctx, view, F, -0.48, -0.12, -0.36, 0.12, 0, 0.5, pal); // кулачок
  box(ctx, view, F, -0.32, -0.36, -0.2, -0.24, 0, 1.8, pal); // стойки
  box(ctx, view, F, -0.32, 0.24, -0.2, 0.36, 0, 1.8, pal);
  box(ctx, view, F, -0.18, -0.2, 0.18, 0.2, 0, 0.36, PAL_DARK); // наковальня
  const hz = hammerZ(A.strike || 0);
  box(ctx, view, F, -0.16, -0.18, 0.16, 0.18, hz, hz + 0.32, accentPal(accent));
  box(ctx, view, F, -0.36, -0.36, -0.16, 0.36, 1.8, 1.95, pal); // перекладина
}

function drawStorage(ctx, view, F, pal, accent) {
  box(ctx, view, F, -0.42, -0.42, 0.04, 0.04, 0, 0.6, pal);
  box(ctx, view, F, 0.0, -0.36, 0.42, 0.38, 0, 0.85, pal);
  box(ctx, view, F, -0.38, -0.38, -0.02, -0.02, 0.6, 1.15, accentPal(accent));
}

function steamPin(F, phase) {
  const hub = F.w(0.3, 0.12, 1.0);
  return { x: hub.x + Math.cos(phase) * 0.2 * F.r.dx, y: hub.y + Math.cos(phase) * 0.2 * F.r.dy, z: hub.z + Math.sin(phase) * 0.4 };
}

function drawSteam(ctx, view, F, A, pal, accent) {
  box(ctx, view, F, -0.48, -0.46, 0.48, 0.46, 0, 0.15, PAL_DARK);
  stub(ctx, view, F, 'F', pal, 0.3);
  box(ctx, view, F, -0.3, -0.3, 0.0, -0.16, 0.15, 0.55, pal); // опора цилиндра
  box(ctx, view, F, -0.42, -0.4, 0.12, -0.06, 0.55, 1.0, pal); // цилиндр
  box(ctx, view, F, -0.38, 0.18, -0.22, 0.34, 0.15, 3.3, pal); // труба
  box(ctx, view, F, -0.39, 0.17, -0.21, 0.35, 3.3, 3.5, accentPal(accent));
  // маховик в плоскости (вправо, вверх)
  const o = F.w(0.3, 0.12, 1.0);
  const P = plane(view, o, { x: F.r.dx, y: F.r.dy, z: 0 }, ZUP);
  poly(ctx, circlePts(P, 0.42, 28));
  ctx.strokeStyle = COLORS.faceTop;
  ctx.lineWidth = lw(view, 3);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = A.phase + (i / 4) * TAU;
    line(ctx, P(0, 0), P(Math.cos(a) * 0.42, Math.sin(a) * 0.42), COLORS.faceLeft, lw(view, 1.4));
  }
  const pin = S(view, steamPin(F, A.phase));
  line(ctx, S(view, F.w(0.12, -0.23, 0.78)), pin, accent, lw(view, 2));
}

function drawCoaldock(ctx, view, F) {
  box(ctx, view, F, -0.48, -0.48, 0.48, 0.48, 0, 0.12, { top: COLORS.dock, left: '#4a3c2f', right: '#3f3328' });
  for (let i = 0; i < 4; i++) {
    const p = S(view, F.w(-0.05, 0, 0.14 + i * 0.09));
    const r = (0.32 - i * 0.07) * 32 * view.scale;
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, r, r * 0.5, 0, 0, TAU);
    ctx.fillStyle = i % 2 ? '#1c1c1c' : '#111111';
    ctx.fill();
  }
}

function drawBridge(ctx, view, F, A, tile, x, y, res, state, pal) {
  const U = { f: F.r, r: F.f, w: (u, v, z) => F.w(v, u, z) }; // вал вдоль L–R
  box(ctx, view, F, -0.08, -0.5, 0.08, 0.5, 0.21, 0.37, pal);
  box(ctx, view, F, -0.45, -0.38, -0.35, -0.3, 0, 0.5, pal);
  box(ctx, view, F, 0.35, -0.38, 0.45, -0.3, 0, 0.5, pal);
  box(ctx, view, F, -0.45, 0.3, -0.35, 0.38, 0, 0.5, pal);
  box(ctx, view, F, 0.35, 0.3, 0.45, 0.38, 0, 0.5, pal);
  const z = 0.6;
  box(ctx, view, F, -0.5, -0.3, 0.5, 0.3, 0.5, z, { top: '#55585e', left: '#e0e0dc', right: '#c4c4bf' });
  beltItems(ctx, view, F, A, res, state, z);
  void U;
}

// ───────────────────────── публичные функции ─────────────────────────

function statusOutline(ctx, view, x, y, status) {
  let color = null;
  if (RED.has(status)) {
    const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    color = `rgba(255,77,77,${0.45 + 0.45 * Math.sin(t * TAU * 1.5)})`;
  } else if (WARN.has(status)) color = 'rgba(255,176,32,0.85)';
  if (!color) return;
  const s = view.toScreen;
  const i = 0.04;
  poly(ctx, [s(x + i, y + i, 0.02), s(x + 1 - i, y + i, 0.02), s(x + 1 - i, y + 1 - i, 0.02), s(x + i, y + 1 - i, 0.02)]);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw(view, 2.5);
  ctx.stroke();
}

/**
 * Рисует компонент в клетке (x, y).
 * @param {CanvasRenderingContext2D} ctx
 * @param {{toScreen:Function, scale:number}} view
 * @param {{type:string, rot:number, params:object}} tile
 * @param {object|undefined} res TileResult из state.sim.tiles
 * @param {number|object} t фаза анимации (см. шапку файла)
 * @param {object} [state] нужен лентам (соседи, потоки)
 */
export function drawTile(ctx, view, tile, x, y, res, t, state) {
  const def = COMPONENTS[tile.type];
  if (!def) return;
  const params = { ...defaultParams(tile.type), ...(tile.params || {}) };
  const status = res ? res.status : null;
  const off = status === 'no_source' || status === 'no_drive' || (!res && !!def.mech);
  const pal = off ? PAL_OFF : PAL;
  const A = phases(off ? 0 : t);
  const accent = COLORS[def.category] || COLORS.transmission;
  const F = frame(tile, x, y);

  statusOutline(ctx, view, x, y, status);
  switch (tile.type) {
    case 'shaft': drawShaft(ctx, view, F, A, pal, accent); break;
    case 'gearbox': drawGearbox(ctx, view, F, A, pal, accent, params); break;
    case 'bevel': drawBevel(ctx, view, F, A, pal, accent); break;
    case 'tee': drawTee(ctx, view, F, A, pal, accent); break;
    case 'crank': drawCrank(ctx, view, F, A, pal, accent, params); break;
    case 'hoist': drawHoist(ctx, view, F, A, pal, accent); break;
    case 'waterwheel': drawWaterwheel(ctx, view, F, A, pal, accent); break;
    case 'drill': drawDrill(ctx, view, F, A, pal, accent); break;
    case 'belt': drawBelt(ctx, view, F, A, tile, x, y, res, state); break;
    case 'beltdrive': drawBeltdrive(ctx, view, F, A, tile, x, y, res, state, pal, accent); break;
    case 'press': drawPress(ctx, view, F, A, pal, accent); break;
    case 'storage': drawStorage(ctx, view, F, pal, accent); break;
    case 'steam': drawSteam(ctx, view, F, A, pal, accent); break;
    case 'coaldock': drawCoaldock(ctx, view, F); break;
    case 'bridge': drawBridge(ctx, view, F, A, tile, x, y, res, state, pal); break;
    default: box(ctx, view, F, -0.4, -0.4, 0.4, 0.4, 0, def.height || 0.5, pal);
  }
}

/**
 * Мировые опорные точки компонента для векторов и частиц.
 * @returns {Object<string, {x:number, y:number, z:number}>}
 */
export function getAnchors(tile, x, y, res, t) {
  const def = COMPONENTS[tile.type];
  const F = frame(tile, x, y);
  const A = phases(t);
  const params = { ...defaultParams(tile.type), ...(tile.params || {}) };
  const out = { top: F.w(0, 0, def ? def.height : 1) };
  switch (tile.type) {
    case 'crank': {
      const g = crankGeom(F, params, A.phase);
      out.hub = g.hub; out.handleEnd = g.end; break;
    }
    case 'hoist': out.bucket = F.w(0.05, 0, bucketZ(A.phase) + 0.11); out.drum = F.w(-0.38, 0, 0.35); break;
    case 'steam':
      out.crankPin = steamPin(F, A.phase); out.piston = F.w(0.12, -0.23, 0.78); out.chimney = F.w(-0.3, 0.26, 3.5); break;
    case 'belt': case 'beltdrive': case 'bridge': {
      const z = tile.type === 'bridge' ? 0.6 : 0.12;
      out.start = F.w(-0.5, 0, z); out.end = F.w(0.5, 0, z); break;
    }
    case 'press': out.hammer = F.w(0, 0, hammerZ(A.strike || 0)); break;
    case 'waterwheel': out.hub = F.w(-0.08, 0, 1.0); break;
    case 'drill': out.bit = F.w(0, 0, 0.1); break;
    default: break;
  }
  return out;
}

/** Значок компонента в квадрате size×size (палитра, окна). */
export function drawIcon(ctx, type, size) {
  const z = size / 84;
  const view = {
    scale: z,
    toScreen: (wx, wy, wz) => ({
      sx: size / 2 + ((wx - 0.5) - (wy - 0.5)) * 32 * z,
      sy: size * 0.72 + (((wx - 0.5) + (wy - 0.5)) * 16 - wz * 16) * z,
    }),
  };
  const tile = { type, rot: 0, params: defaultParams(type) };
  drawTile(ctx, view, tile, 0, 0, { status: 'ok', omega: 0, info: {} }, 0.9, null);
}
