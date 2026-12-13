// Переходник: тайл → модель (render/models) → художник (render/painter). API не меняется:
// drawTile, getAnchors, drawIcon. Внешний вид правится в theme.js и models/<тип>.js.
// Параметр t в drawTile/getAnchors — число (фаза, рад) или состояние из animOf(state, key).
import { cacheable, spriteKey, drawCached, VIB_MIN, stats as spriteStats } from './spriteCache.js';
import { toScreen as isoToScreen } from './iso.js';
import { COMPONENTS, defaultParams, itemPorts, tileParams } from '../components.js';
import { DIRS, opposite } from '../dirs.js';
import { C } from '../physics.js';
import { getTheme } from './theme.js';
import { makeFrame, drawPrims } from './painter.js';
import { modelFor } from './models/index.js';
import { advanceAnim, animOf, targetStep } from './anim.js';
import * as scene3d from '../render3d/scene3d.js';
import { upgradePrims } from './models/upgradeVisuals.js';

export { advanceAnim };
/** Совместимость с TZ-A1: фазы анимации тайла. */
export function animPhase(state, k) {
  return animOf(state, k);
}

const TAU = Math.PI * 2;
const RED = new Set(['stalled', 'jammed', 'conflict', 'loop', 'no_power']);
const WARN = new Set(['blocked', 'overloaded', 'starved', 'coal_limited', 'low_power', 'tpp_incomplete']);

/** Статус тайла → ключ цвета индикатора и флаг «приглушить». */
function statusOf(res, def) {
  if (!res) return { status: def.mech ? 'off' : 'ok', dim: !!def.mech };
  const s = res.status;
  if (RED.has(s)) return { status: 'stalled', dim: false };
  if (WARN.has(s)) return { status: 'warn', dim: false };
  if (s === 'no_source' || s === 'no_drive') return { status: 'off', dim: true };
  if (s === 'idle') return { status: def.mech ? 'off' : 'ok', dim: false };
  return { status: 'ok', dim: false };
}

function animState(t, tile) {
  if (typeof t === 'number') {
    return { phase: t, belt: t / TAU, strike: t / TAU, t: 0, scale: 1, lift: 0, angle: tile.rot * (Math.PI / 2), du: 0, dv: 0 };
  }
  const a = t || {};
  return { ...a, angle: a.tile ? a.angle : tile.rot * (Math.PI / 2) };
}

/** Кто подаёт предметы на ленту: сзади и/или с боков. */
function beltFeed(tile, x, y, state) {
  const out = { backFed: false, feedSides: [] };
  if (!state || !state.grid) return out;
  for (const d of itemPorts(tile).in) {
    const nx = x + DIRS[d].dx;
    const ny = y + DIRS[d].dy;
    if (nx < 0 || ny < 0 || nx >= state.grid.w || ny >= state.grid.h) continue;
    const n = state.grid.tiles[ny * state.grid.w + nx];
    if (!n || itemPorts(n).out !== opposite(d)) continue;
    if (d === opposite(tile.rot)) out.backFed = true;
    else out.feedSides.push(d === (tile.rot + 1) % 4 ? 'R' : 'L');
  }
  return out;
}

/** Предметы на ленте: сколько квадратиков и какого вида. */
function beltItems(res, state) {
  if (!res || res.belt == null || res.belt < 0 || !state || !state.sim) return null;
  const b = state.sim.belts && state.sim.belts[res.belt];
  const v = res.info && res.info.v;
  if (!b || !v) return null;
  const out = b.outflow || {};
  const kinds = ['ore', 'coal', 'parts', 'plate', 'gear', 'bar'];
  const total = kinds.reduce((a, k) => a + (out[k] || 0), 0);
  const n = Math.max(0, Math.min(6, Math.round(((total / v) * (C.TILE_M || 5)) / 2)));
  let item = 'ore';
  for (const k of kinds) if ((out[k] || 0) > (out[item] || 0)) item = k;
  return { n, item };
}

function statusRing(ctx, view, x, y, status, t) {
  if (status !== 'stalled' && status !== 'warn') return;
  const th = getTheme();
  if (th.modelSet === 'opart') return; // «Оп-арт»: о состоянии говорит пульсирующая розовая точка модели
  const s = view.toScreen;
  const i = 0.05;
  const pts = [s(x + i, y + i, 0.02), s(x + 1 - i, y + i, 0.02), s(x + 1 - i, y + 1 - i, 0.02), s(x + i, y + 1 - i, 0.02)];
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (const p of pts.slice(1)) ctx.lineTo(p.sx, p.sy);
  ctx.closePath();
  ctx.save();
  ctx.strokeStyle = status === 'stalled' ? th.status.stalled : th.status.warn;
  ctx.globalAlpha = status === 'stalled' ? 0.45 + 0.45 * Math.sin(TAU * th.anim.pulseHz * t) : 0.85;
  ctx.lineWidth = Math.max(1, 2.5 * view.scale);
  ctx.stroke();
  ctx.restore();
}

/**
 * Модель детали в клетке (TZ-A12): кадр, примитивы и опции — общие для 2D-художника и 3D-сцены.
 * @returns {{ model, params, a, frame, mctx, opts, du, dv, prims: () => object[] } | null}
 */
export function tileModel(view, tile, x, y, res, t, state) {
  const def = COMPONENTS[tile.type];
  if (!def) return null;
  const model = modelFor(tile.type);
  const params = tileParams(tile);
  const a = animState(t, tile);
  const { status, dim } = statusOf(res, def);
  // хуки нагрузки TZ-B8: дрожание сдвигает кадр, остальное применяет painter
  const load = res && res.load;
  let du = a.du || 0;
  let dv = a.dv || 0;
  if (load && load.vib > VIB_MIN) {
    du += Math.sin((a.t || 0) * 61) * load.vib;
    dv += Math.cos((a.t || 0) * 53) * load.vib;
  }
  const frame = makeFrame(x, y, a.angle, { scale: a.scale ?? 1, lift: a.lift ?? 0, du, dv });
  const mctx = { res, status, items: beltItems(res, state), ...beltFeed(tile, x, y, state) };
  const step = a.es != null ? a.es : targetStep(res);
  const opts = {
    pass: view.pass || 'color', flat: !!view.flat, dim, category: def.category, status, glows: view.glows,
    step, t: a.t || 0, fade: a.fade, load, lod: view.lod || 0, icon: !!view.icon,
  };
  const extra = tile.params && tile.params.mods ? upgradePrims(tile) : null; // улучшения (TZ-A13)
  return { model, params, a, frame, mctx, opts, du, dv, prims: () => (extra ? model.prims(params, a, mctx).concat(extra) : model.prims(params, a, mctx)) };
}

/**
 * Рисует компонент в клетке (x, y).
 * @param {object} view { toScreen, scale, pass?: 'color'|'normal', flat?, glows? }
 * @param {object|undefined} res TileResult решателя
 * @param {number|object} t фаза или состояние анимации
 * @param {object} [state] нужен лентам (соседи, потоки)
 */
export function drawTile(ctx, view, tile, x, y, res, t, state) {
  const m = tileModel(view, tile, x, y, res, t, state);
  if (!m) return;
  const { model, params, a, frame, mctx, opts, du, dv, prims } = m;
  if ((view.pass || 'color') === 'color') statusRing(ctx, view, x, y, opts.status, a.t || 0);
  // кэш спрайтов (TZ-A9): одинаковые в этом кадре детали рисуются один раз
  if (view.sprites && cacheable(tile.type, a, opts, du, dv)) {
    try {
      const pid = paramsId(tile);
      const c = view.toScreen(x + 0.5, y + 0.5, 0);
      const theme = getTheme().id;
      const key = spriteKey(tile.type, pid, a, opts, view.scale, theme, mctx);
      const bkey = `${tile.type}|${pid}|${Math.round((a.angle || 0) * 1000)}`;
      const draw = (g) => drawPrims(g, view, frame, prims(), opts);
      const drawAtPhase = (g, ph) => {
        const cam = { x: x + 0.5, y: y + 0.5, zoom: 1 };
        const v1 = { ...view, scale: 1, toScreen: (wx, wy, wz) => isoToScreen(wx, wy, wz, cam, 0, 0) };
        const a1 = { ...a, phase: ph, strike: ph / TAU };
        drawPrims(g, v1, makeFrame(x, y, a.angle, { scale: 1, lift: 0 }), model.prims(params, a1, mctx).concat(upgradePrims(tile)), { ...opts, lod: 0 });
      };
      if (drawCached(ctx, c, key, bkey, view.scale, theme, draw, drawAtPhase)) return;
    } catch (e) {
      // кэш не должен ломать кадр — рисуем как обычно
      spriteStats.errors = (spriteStats.errors || 0) + 1;
      spriteStats.lastError = String(e);
    }
  }
  drawPrims(ctx, view, frame, prims(), opts);
}

// Подпись параметров по содержимому (а не по объекту): у каждой детали свой объект params,
// но одинаковые валы должны делить спрайт. Считается раз на объект (параметры заменяются целиком).
const PARAM_SIG = new WeakMap();
function paramsId(tile) {
  if (!tile.params) return '';
  let sig = PARAM_SIG.get(tile.params);
  if (sig === undefined) {
    const p = tile.params;
    sig = Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join(',');
    PARAM_SIG.set(tile.params, sig);
  }
  return sig;
}

/** Мировые опорные точки компонента: { имя: { x, y, z } }. */
export function getAnchors(tile, x, y, res, t) {
  const model = modelFor(tile.type);
  const params = tileParams(tile);
  const a = animState(t, tile);
  const frame = makeFrame(x, y, a.angle, { lift: a.lift ?? 0 });
  const out = {};
  for (const [name, p] of Object.entries(model.anchors(params, a))) out[name] = frame.w(p[0], p[1], p[2]);
  return out;
}

/** Значок компонента в квадрате size×size (палитра, окна) в текущей теме. */
export function drawIcon(ctx, type, size) {
  // TZ-A12: в «Оп-арте» с 3D значок — та же 3D-модель со светом; пока three.js грузится — 2D, потом перерисуем
  if (getTheme().modelSet === 'opart' && scene3d.isWanted()) {
    if (scene3d.ready() && drawIcon3d(ctx, type, size)) return;
    if (!scene3d.ready()) pendingIcons.push({ ctx, type, size, m: ctx.getTransform ? ctx.getTransform() : null });
  }
  drawIcon2d(ctx, type, size);
}

const ICON_ANIM = { tile: true, angle: 0, phase: 0.9, belt: 0.14, strike: 0.14, t: 0, scale: 1, lift: 0, du: 0, dv: 0, es: 4 };

function drawIcon2d(ctx, type, size) {
  const z = size / 84;
  const view = {
    scale: z,
    pass: 'color',
    icon: true, // значок: светлый, без тёмной «фигуры» мира (на тёмной панели её не видно)
    toScreen: (wx, wy, wz) => ({
      sx: size / 2 + ((wx - 0.5) - (wy - 0.5)) * 32 * z,
      sy: size * 0.72 + (((wx - 0.5) + (wy - 0.5)) * 16 - wz * 16) * z,
    }),
  };
  drawTile(ctx, view, { type, rot: 0, params: defaultParams(type) }, 0, 0, { status: 'ok', omega: 0, info: {} }, { ...ICON_ANIM }, null);
}

function drawIcon3d(ctx, type, size) {
  const m = tileModel({ pass: 'color', scale: size / 84, icon: true }, { type, rot: 0, params: defaultParams(type) }, 0, 0, { status: 'ok', omega: 0, info: {} }, { ...ICON_ANIM }, null);
  if (!m) return false;
  const res = scene3d.materialResolver(m.opts);
  return scene3d.renderIcon(ctx, size, (sink) => scene3d.primsToInstances(sink, m.frame, m.prims(), res, {}), m.model.height || COMPONENTS[type].height || 1.5);
}

const pendingIcons = [];
scene3d.onReady(() => {
  for (const p of pendingIcons.splice(0)) {
    if (p.ctx.canvas && p.ctx.canvas.isConnected === false) continue;
    p.ctx.save();
    if (p.m) p.ctx.setTransform(p.m);
    p.ctx.clearRect(0, 0, p.size, p.size);
    if (!drawIcon3d(p.ctx, p.type, p.size)) drawIcon2d(p.ctx, p.type, p.size);
    p.ctx.restore();
  }
});
