// Отрисовка мира уровня. Конвейер кадра (TZ-A5):
// цвет мира → [буфер нормалей → карта света (шейдер) × multiply → свечения] → overlay (A2) → effects (A3).
import { toScreen } from './iso.js';
import { drawTerrain, drawRock, cellPath } from './terrain.js';
import { drawTile, tileModel } from './drawComponents.js';
import * as scene3d from '../render3d/scene3d.js';
import * as post from './post.js';
import { poleSpans } from '../sim/factory.js';
import { cylinder } from '../render3d/prims.js';
import { POLE_TOP } from './models/opart/factory.js';
import { isOpen as workshopOpen, drawWorkshop } from '../ui/workshop.js';
import { advanceAnim, animOf, ghosts } from './anim.js';
import { getTheme, setTheme, themeVersion, applyCssVars, setGrainSource } from './theme.js';

setGrainSource(grainDataURL);
import { paintGlow } from './painter.js';
import { initLighting, lightingActive, renderLightMap, renderGlow } from './lighting.js';
import { paintGrain, grainDataURL } from './grain.js';
import { mark, measure, stats } from '../perf.js';
import { TILE_W, TILE_H } from '../config.js';
import { stepQuality, lodFor } from './quality.js';
import { spriteFrame } from './spriteCache.js';
import { drawField, fieldSources } from './field.js';
import { COMPONENTS } from '../components.js';
import { drawEditOverlay } from './editOverlay.js';
import * as overlay from './overlay.js';
import * as effects from './effects.js';
import { canPlace } from '../input/placement.js';
import { key } from '../state.js';

let lastNow = 0;
let realTime = 0;
let urlChecked = false;
let normalCanvas = null;
let normalCtx = null;

export function initRenderer(canvas) {
  initLighting();
}

/** Размер экрана в CSS-пикселях (main.js выставил transform под devicePixelRatio). */
export function screenSize(ctx) {
  const scale = (ctx.getTransform && ctx.getTransform().a) || 1;
  return { W: ctx.canvas.width / scale, H: ctx.canvas.height / scale };
}

/** Вид для текущей камеры: его получают overlay.draw и effects.draw. */
export function makeView(state, W, H, extra = {}) {
  const cam = state.camera;
  return {
    toScreen: (wx, wy, wz) => toScreen(wx, wy, wz, cam, W, H),
    scale: cam.zoom,
    time: state.time,
    realTime,
    W,
    H,
    pass: 'color',
    ...extra,
  };
}

let cssThemeVersion = 0;

/** Тема из адреса/настроек и CSS-переменные интерфейса; зовут renderer.draw и меню. */
export function syncTheme(state) {
  if (!urlChecked) {
    urlChecked = true;
    try {
      const qs = globalThis.location && new URLSearchParams(location.search);
      const t = qs && qs.get('theme');
      if (t) state.settings.theme = t;
      const q = qs && qs.get('quality'); // high | medium | low; без параметра — «Авто» (TZ-A9)
      if (q) state.settings.quality = q;
      if (qs && qs.get('sprites') === '0') state.settings.sprites = false;
      const r = qs && qs.get('renderer'); // 3d | 2d (TZ-A12)
      if (r) state.settings.renderer = r;
    } catch { /* не в браузере */ }
  }
  scene3d.setWanted(state.settings.renderer !== '2d');
  const want = state.settings.theme || 'opart';
  if (getTheme().id !== want) {
    const got = setTheme(want);
    state.settings.theme = got.id;
  }
  // Интерфейс (CSS) красится той же темой — при первом кадре и при смене (TZ-A6).
  if (cssThemeVersion !== themeVersion()) {
    cssThemeVersion = themeVersion();
    applyCssVars(getTheme());
  }
}

export function draw(ctx, state) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0;
  lastNow = now;
  realTime += dt;
  syncTheme(state);
  const th = getTheme();

  const { W, H } = screenSize(ctx);
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);
  if (!state.level || !state.grid) return;

  advanceAnim(state, dt);
  // мастерская (TZ-A13) закрывает мир целиком — рисуем только её
  if (workshopOpen(state) && scene3d.ready()) {
    drawWorkshop(state, null, dt);
    return;
  }
  const glowMode = th.light.mode === 'glow';
  const lit = !glowMode && lightingActive(state);
  // адаптивное качество (TZ-A9): «Авто» опускается при тяжёлых кадрах; выбор человека — потолок
  const q = (state.ui.quality = state.ui.quality || { level: 0, over: 0, under: 0 });
  const want = state.settings.quality;
  const cap = want === 'medium' ? 1 : want === 'low' ? 2 : 0;
  if (want === 'high') q.level = 0;
  else Object.assign(q, stepQuality(q, stats('frame').p95, dt, cap));
  const lod = lodFor(q.level, state.camera.zoom);
  // кэш спрайтов деталей (TZ-A9); ?sprites=0 — выключить; сам выключается, когда не окупается
  const sprites = !lit && state.settings.sprites !== false && spriteFrame(now);
  const view = makeView(state, W, H, { flat: lit, glows: lit ? [] : null, lod, sprites });

  mark('render.world');
  drawWorld(ctx, view, state, true);
  measure('render.world');

  if (lit) {
    const res = th.light.resolution;
    const nw = Math.max(1, Math.round(W * res));
    const nh = Math.max(1, Math.round(H * res));
    if (!normalCanvas) {
      normalCanvas = document.createElement('canvas');
      normalCtx = normalCanvas.getContext('2d');
    }
    if (normalCanvas.width !== nw || normalCanvas.height !== nh) {
      normalCanvas.width = nw;
      normalCanvas.height = nh;
    }
    normalCtx.setTransform(res, 0, 0, res, 0, 0);
    normalCtx.fillStyle = 'rgb(128,128,128)';
    normalCtx.fillRect(0, 0, W, H);
    drawWorld(normalCtx, makeView(state, W, H, { pass: 'normal' }), state, false);
    const map = renderLightMap(normalCanvas, th.light);
    if (map) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(map, 0, 0, W, H);
      ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const g of view.glows) paintGlow(ctx, g);
    ctx.restore();
  }
  // «Оп-арт»: свечение по яркости и зерно поверх сцены (подписи overlay остаются чёткими)
  mark('render.glow');
  if (glowMode && q.level < 2 && !(state.settings && state.settings.lighting === false)) {
    // TZ-A12: шейдер света (свечение, виньетка, расхождение к краям); без WebGL2 — 2D-свечение
    if (!post.apply(ctx, { strength: th.light.glow * 1.1, threshold: 0.62, vignette: 0.3, ca: 0.006 })) renderGlow(ctx, th.light.glow);
  }
  if (th.grain && q.level < 2) paintGrain(ctx, W, H, th.grain);
  measure('render.glow');

  mark('render.overlay');
  overlay.draw(ctx, state, makeView(state, W, H));
  effects.draw(ctx, state, makeView(state, W, H));
  measure('render.overlay');
}

/** Земля, подсветка, объекты по диагоналям, призраки удалённых и инструмента. */
function drawWorld(ctx, view, state, withUi) {
  const { w, h } = state.grid;
  mark('render.terrain');
  drawTerrain(ctx, view, state);
  measure('render.terrain');
  // поле энергии (TZ-A11): ступенчатые сливающиеся полосы под работающими деталями
  const th = getTheme();
  const quality = state.ui.quality?.level || 0;
  const showField = state.level.id !== 'free' || quality < 2;
  if (withUi && th.modelSet === 'opart' && showField && state.settings.field !== false) {
    mark('render.field');
    const E = th.energy;
    drawField(ctx, view, fieldSources(state, (t) => (COMPONENTS[t] ? COMPONENTS[t].category : 'transmission')),
      { ramp: [E[1], E[2], E[3], E[4], E[5], E[6]], pink: ['#5a1038', th.accent || '#f30655', '#ff8fb8'] },
      { time: realTime, res: [0.5, 0.4, 0.3][quality], camera: state.camera, sub: 2, amp: 0.3, grid: state.grid, pool: 1 });
    measure('render.field');
  }
  if (withUi) drawLampPools(ctx, view, state);
  if (withUi) drawHighlights(ctx, view, state);
  mark('render.tiles');
  // TZ-A12: детали — 3D-сцена three.js (если загружена); до загрузки и при ?renderer=2d — 2D-художник
  const want3d = withUi && th.modelSet === 'opart' && state.settings.renderer !== '2d' && !scene3d.unavailable();
  if (want3d) scene3d.ensure();
  const list3d = want3d && scene3d.ready() ? [] : null;
  const padX = 3 * TILE_W * view.scale;
  const padY = 3 * TILE_H * view.scale;
  for (let s = 0; s <= w + h - 2; s++) {
    for (let x = Math.max(0, s - h + 1); x <= Math.min(w - 1, s); x++) {
      const y = s - x;
      const i = y * w + x;
      if (state.grid.terrain[i] === 'rock') {
        const c = view.toScreen(x + 0.5, y + 0.5, 0);
        if (c.sx >= -padX && c.sx <= view.W + padX && c.sy >= -padY && c.sy <= view.H + padY) drawRock(ctx, view, x, y);
      }
      const tile = state.grid.tiles[i];
      if (tile) {
        // отсечение по экрану (TZ-A9): деталь далеко за краем не рисуем; запас — 3 клетки на высокие модели
        const c = view.toScreen(x + 0.5, y + 0.5, 0);
        if (c.sx < -padX || c.sx > view.W + padX || c.sy < -padY || c.sy > view.H + padY * 2) continue;
        const k = key(x, y);
        if (list3d) list3d.push(x, y, k);
        else drawTile(ctx, view, tile, x, y, state.sim.tiles[k], animOf(state, k), state);
      }
    }
  }
  if (list3d) draw3d(ctx, view, state, list3d);
  measure('render.tiles');
  if (list3d) {
    if (withUi) drawEditOverlay(ctx, view, state, realTime);
    return;
  }
  // «Оп-арт» растворяет призраки дизерингом (TZ-A7 §2.8), остальные темы — прозрачностью
  const dither = !!getTheme().modelSet;
  for (const g of ghosts(state)) {
    ctx.save();
    if (!dither) ctx.globalAlpha = g.k;
    drawTile(ctx, view, g.tile, g.x, g.y, { status: 'ok', omega: 0, info: {} },
      { tile: g.tile, angle: g.angle, scale: 0.55 + 0.45 * g.k, lift: (1 - g.k) * 0.4, phase: 0, belt: 0, strike: 0, t: 0, fade: dither ? g.k : undefined, es: 2 }, null);
    ctx.restore();
  }
  if (withUi) drawToolGhost(ctx, view, state);
  if (withUi) drawEditOverlay(ctx, view, state, realTime);
}

/** Фонари (TZ-A13): источники света для 3D и пятна на полу. */
function lampLights(state) {
  const out = [];
  const { w, tiles } = state.grid;
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!t || t.type !== 'lamp') continue;
    const x = i % w;
    const y = (i / w) | 0;
    const r = state.sim && state.sim.tiles[`${x},${y}`];
    const lit = r && r.info && r.info.lit != null ? r.info.lit : 1; // без сети (TZ-B9) не горит
    if (lit > 0.05) out.push({ x: x + 0.5, y: y + 0.5, s: 1.6 * lit, r: 2.6, lamp: 1, pink: 0 });
  }
  return out;
}

/** Пятно света фонаря на полу: три ступени яркости, как кольца постеров. */
function drawLampPools(ctx, view, state) {
  const lamps = lampLights(state);
  if (!lamps.length) return;
  const rx = 2.0 * 45.25 * view.scale; // 2 клетки по горизонтали изометрии
  for (const L of lamps) {
    const c = view.toScreen(L.x, L.y, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(c.sx, c.sy);
    ctx.scale(1, 0.5);
    for (const k of [1, 0.66, 0.33]) {
      ctx.beginPath();
      ctx.arc(0, 0, rx * k, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(226, 214, 255, 0.022)';
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Детали — одной 3D-картинкой; растворяющиеся (fade) — 2D поверх. */
function draw3d(ctx, view, state, list) {
  const theme = getTheme();
  const late = [];
  const resolvers = new Map();
  const cv = scene3d.render(state, view.W, view.H, (sink) => {
    const { w } = state.grid;
    for (let i = 0; i < list.length; i += 3) {
      const x = list[i];
      const y = list[i + 1];
      const k = list[i + 2];
      const tile = state.grid.tiles[y * w + x];
      const m = tileModel(view, tile, x, y, state.sim.tiles[k], animOf(state, k), state);
      if (!m) continue;
      if (m.opts.fade != null && m.opts.fade < 0.97) {
        late.push(x, y, k);
        continue;
      }
      const o = m.opts;
      const rk = `${o.step}|${o.dim}|${o.status}|${o.category}`;
      let res = resolvers.get(rk);
      if (!res) {
        res = scene3d.materialResolver(o, theme);
        resolvers.set(rk, res);
      }
      scene3d.primsToInstances(sink, m.frame, m.prims(), res, { lod: view.lod });
    }
    // провода ЛЭП (TZ-B9): провисают цепной линией между опорами
    const wire = getTheme().energy ? getTheme().energy[5] : '#b3dcd8';
    for (const [[ax, ay], [bx, by]] of poleSpans(state)) {
      const z = POLE_TOP / 2;
      const L = Math.hypot(ax - bx, ay - by);
      const sag = 0.06 + 0.03 * L;
      for (const off of [-0.15, 0.15]) {
        let prev = null;
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          const p = [ax + 0.5 + (bx - ax) * t + off * 0.7, ay + 0.5 + (by - ay) * t - off * 0.7, z - sag * 4 * t * (1 - t)];
          if (prev) cylinder(sink, prev, p, 0.007, 'glow', wire);
          prev = p;
        }
      }
    }
    // призраки удалённых: растворяются стеклом, уменьшаясь и поднимаясь
    for (const g of ghosts(state)) {
      if (g.k < 0.12) continue;
      const m = tileModel(view, g.tile, g.x, g.y, { status: 'ok', omega: 0, info: {} },
        { tile: g.tile, angle: g.angle, scale: 0.55 + 0.45 * g.k, lift: (1 - g.k) * 0.4, phase: 0, belt: 0, strike: 0, t: 0, es: 2 }, null);
      if (m) scene3d.primsToInstances(sink, m.frame, m.prims(), scene3d.ghostResolver('#c9c0ff'), { lod: view.lod });
    }
    // призрак инструмента: мята — можно ставить, коралл — нельзя; при отказе трясётся
    const hv = state.hover;
    if (state.tool && hv && hv.x >= 0 && hv.y >= 0 && hv.x < state.grid.w && hv.y < state.grid.h && !state.grid.tiles[hv.y * state.grid.w + hv.x]) {
      const okPlace = canPlace(state, state.tool.type, hv.x, hv.y, state.tool.rot).ok;
      const bob = 0.12 + 0.04 * Math.sin(realTime * 3);
      const m = tileModel(view, { type: state.tool.type, rot: state.tool.rot, params: {} }, hv.x, hv.y, { status: 'ok', omega: 0, info: {} },
        { tile: true, angle: state.tool.rot * (Math.PI / 2), scale: 1, lift: bob, phase: realTime * 2, belt: realTime, strike: 0, t: realTime, es: 3 }, state);
      const sx = denyShake(hv.x, hv.y);
      const a = sx / (64 * view.scale);
      if (m) scene3d.primsToInstances(sx ? scene3d.offsetSink(sink, a, -a) : sink, m.frame, m.prims(), scene3d.ghostResolver(okPlace && !sx ? '#9ff2e6' : '#ff7a86'), { lod: view.lod });
    }
  }, (state.ui.quality && state.ui.quality.level) || 0, lampLights(state).concat(fieldSources(state, (t) => (COMPONENTS[t] ? COMPONENTS[t].category : 'transmission'))));
  if (cv) ctx.drawImage(cv, 0, 0, view.W, view.H);
  for (let i = 0; i < late.length; i += 3) {
    const k = late[i + 2];
    drawTile(ctx, view, state.grid.tiles[late[i + 1] * state.grid.w + late[i]], late[i], late[i + 1], state.sim.tiles[k], animOf(state, k), state);
  }
}

/** Кольцо вокруг клетки — подсветка «Оп-арта» вместо ромба-блока (TZ-A7 §2.3). */
function cellRing(ctx, view, x, y, r, color, width, dash) {
  const c = view.toScreen(x + 0.5, y + 0.5, 0.02);
  const R = r * 64 * view.scale;
  ctx.beginPath();
  ctx.ellipse(c.sx, c.sy, R * 0.72, R * 0.36, 0, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

// ── Отказ в установке (TZ-A10): кольцо клетки и призрак трясутся 0, −10, 10, −6, 6, −3, 0 px за 360 мс ──
const SHAKE = [0, -10, 10, -6, 6, -3, 0];
const SHAKE_T = 0.36;
let denyAt = -1;
let denyCell = null;

/** Смещение тряски, px, через t секунд после отказа (0 вне окна). */
export function shakeX(t) {
  if (!(t >= 0) || t >= SHAKE_T) return 0;
  const f = (t / SHAKE_T) * (SHAKE.length - 1);
  const i = Math.floor(f);
  return SHAKE[i] + (SHAKE[i + 1] - SHAKE[i]) * (f - i);
}

function noteDeny(state) {
  for (const e of state.events || []) {
    if (e.type === 'place_denied') {
      denyAt = realTime;
      denyCell = { x: e.x, y: e.y };
    }
  }
}

function denyShake(x, y) {
  return denyCell && denyCell.x === x && denyCell.y === y ? shakeX(realTime - denyAt) : 0;
}

function drawHighlights(ctx, view, state) {
  const th = getTheme();
  noteDeny(state);
  if (th.modelSet === 'opart') {
    const hv = state.hover;
    if (hv && hv.x >= 0 && hv.y >= 0 && hv.x < state.grid.w && hv.y < state.grid.h) {
      let col = th.energy[3];
      const sx = denyShake(hv.x, hv.y);
      if (state.tool) col = canPlace(state, state.tool.type, hv.x, hv.y, state.tool.rot).ok ? th.energy[5] : th.accent;
      if (sx) col = th.accent;
      ctx.save();
      ctx.translate(sx, 0);
      cellRing(ctx, view, hv.x, hv.y, 0.62, col, Math.max(1, (sx ? 2 : 1.2) * view.scale), sx ? [] : [3, 4]);
      ctx.restore();
    }
    const sel = state.selected;
    if (sel) {
      const pulse = 0.5 + 0.5 * Math.sin(realTime * Math.PI * 2 * 0.8);
      cellRing(ctx, view, sel.x, sel.y, 0.66 + 0.04 * pulse, th.energy[6], Math.max(1.5, 2 * view.scale));
    }
    return;
  }
  const hv = state.hover;
  if (hv && hv.x >= 0 && hv.y >= 0 && hv.x < state.grid.w && hv.y < state.grid.h) {
    cellPath(ctx, view, hv.x, hv.y, 0.01, 0.03);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (state.tool) {
      const ok = canPlace(state, state.tool.type, hv.x, hv.y, state.tool.rot).ok;
      ctx.fillStyle = ok ? 'rgba(76,195,138,0.28)' : 'rgba(255,77,77,0.28)';
      ctx.fill();
    }
  }
  const sel = state.selected;
  if (sel) {
    const pulse = 0.55 + 0.45 * Math.sin(realTime * Math.PI * 2 * 0.8);
    cellPath(ctx, view, sel.x, sel.y, 0.01, 0.02);
    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * pulse;
    ctx.strokeStyle = th.stroke.edge.startsWith('rgba') ? '#ffffff' : th.stroke.edge;
    ctx.lineWidth = Math.max(1.5, 2 * view.scale);
    ctx.stroke();
    ctx.restore();
  }
}

function drawToolGhost(ctx, view, state) {
  const hv = state.hover;
  if (!state.tool || !hv) return;
  if (hv.x < 0 || hv.y < 0 || hv.x >= state.grid.w || hv.y >= state.grid.h) return;
  if (state.grid.tiles[hv.y * state.grid.w + hv.x]) return;
  ctx.save();
  ctx.translate(denyShake(hv.x, hv.y), 0); // призрак трясётся при отказе
  const dither = !!getTheme().modelSet;
  if (!dither) ctx.globalAlpha = 0.5;
  const bob = 0.12 + 0.04 * Math.sin(realTime * 3); // спокойнее: частое действие не должно мельтешить
  drawTile(ctx, view, { type: state.tool.type, rot: state.tool.rot, params: {} }, hv.x, hv.y,
    { status: 'ok', omega: 0, info: {} },
    { tile: true, angle: state.tool.rot * (Math.PI / 2), scale: 1, lift: bob, phase: realTime * 2, belt: realTime, strike: 0, t: realTime, fade: dither ? 0.5 : undefined, es: 3 }, state);
  ctx.restore();
}
