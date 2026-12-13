// Мастерская станка (TZ-A13): деталь или вся машина из модулей крупно на подиуме — живая анимация
// с той же фазой, что в мире, вращение мышью, гнёзда улучшений с формулами, параметры.
// Открывается кнопкой «Мастерская» в инспекторе, клавишей E или двойным щелчком по детали.
// Пока она открыта, мир за ней не рисуется (экономия кадра), но симуляция идёт.

import { COMPONENTS, outSides } from '../components.js';
import { key, parseKey } from '../state.js';
import { fmt } from '../fmt.js';
import { upgradesFor, modsOf, toggleMod } from '../upgrades.js';
import { canAfford, UP_COST, levelBudget, craftMode, upCraftShort, UP_CRAFT } from '../economy.js';
import { itemIcon } from './icons.js';
import { researched } from '../sandboxEco.js';
import { tileModel } from '../render/drawComponents.js';
import { animOf } from '../render/anim.js';
import * as scene3d from '../render3d/scene3d.js';
import { buildParams, machineOf, machineRows } from './inspector.js';
import { statusInfo } from './icons.js';
import { flowFor, statTiles, renderFlow, renderStats, renderBadge, renderSlots, upgradeIcon } from './plate.js';
import { touch } from '../edit/history.js';

let root = null;
let els = null;
let drag = null;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

/** Клетки, которые показывает мастерская: машина целиком или одна деталь. */
export function workshopTiles(state, x, y) {
  const k = key(x, y);
  // ТЭЦ (TZ-B9) показывается собранной: турбина, котёл, турбогенератор, градирня
  const tpp = state.sim && state.sim.tpp ? state.sim.tpp.find((p) => [p.turbine, p.boiler, p.gen, p.tower].includes(k)) : null;
  if (tpp) return [tpp.turbine, tpp.boiler, tpp.gen, tpp.tower].filter(Boolean).map((kk) => parseKey(kk));
  const m = machineOf(state, k);
  const keys = m && m.tiles && m.tiles.length ? [...new Set([...(m.tiles || []), m.conv].filter(Boolean))] : [k];
  return keys.map((kk) => parseKey(kk));
}

/** Центр и радиус подиума по клеткам (в клетках мира). */
export function framing(cells) {
  let sx = 0;
  let sy = 0;
  for (const [x, y] of cells) {
    sx += x + 0.5;
    sy += y + 0.5;
  }
  const cx = sx / cells.length;
  const cy = sy / cells.length;
  let r = 0;
  for (const [x, y] of cells) r = Math.max(r, Math.hypot(x + 0.5 - cx, y + 0.5 - cy));
  return { cx, cy, radius: Math.max(0.85, r + 0.85) };
}

export function isOpen(state) {
  return !!(state.ui && state.ui.workshop);
}

export function openWorkshop(state, x, y) {
  if (typeof document === 'undefined') return;
  const tile = state.grid && state.grid.tiles[y * state.grid.w + x];
  if (!tile) return;
  state.ui.workshop = { x, y, yaw: -2.25, pitch: 0.5, zoom: 1, auto: true, idle: 0 };
  state.selected = { x, y };
  state.tool = null;
  build(state);
  state.events.push({ type: 'ui_click' });
}

export function closeWorkshop(state) {
  if (state.ui) state.ui.workshop = null;
  if (root) {
    root.style.display = 'none';
    root.innerHTML = '';
  }
  els = null;
}

function build(state) {
  const ws = state.ui.workshop;
  const tile = state.grid.tiles[ws.y * state.grid.w + ws.x];
  const def = COMPONENTS[tile.type];
  if (!root) {
    root = el('div', null);
    root.id = 'workshop';
    document.body.append(root);
  }
  root.innerHTML = '';
  root.style.display = 'block';
  const canvas = el('canvas', 'ws-canvas');
  root.append(canvas);

  const head = el('div', 'ws-head');
  const back = el('button', 'ws-back', 'Готово');
  back.addEventListener('click', () => closeWorkshop(state));
  const m = machineOf(state, key(ws.x, ws.y));
  const n = m && m.tiles ? new Set([...m.tiles, m.conv].filter(Boolean)).size : 1;
  const tppN = workshopTiles(state, ws.x, ws.y).length;
  const title = def.id && def.id.startsWith('tpp_') && tppN > 1 ? 'ТЭЦ' : def.name;
  const h1 = el('h1', 'ws-title', title);
  // сколько блоков в сборке — маленьким числом, без фраз
  if ((def.id && def.id.startsWith('tpp_') && tppN > 1) || n > 1) {
    const cnt = el('span', 'ws-count', def.id && def.id.startsWith('tpp_') ? `${tppN}/4` : `×${n}`);
    cnt.dataset.tip = def.id && def.id.startsWith('tpp_') ? 'Блоков ТЭЦ собрано из четырёх.' : 'Сколько модулей в этом станке.';
    h1.append(cnt);
  }
  head.append(back, h1);
  root.append(head);
  const dial = el('div', 'ws-dial');
  const dialVal = el('span', 'ws-dial-val');
  dial.append(dialVal);
  root.append(dial);

  const sheet = el('aside', 'ws-sheet');
  // живые числа: вход → работа → выход, плитки величин
  const badge = el('div', 'ws-state');
  const flow = el('div', 'pl-flow');
  const stats = el('div', 'pl-stats');
  h1.append(badge);
  sheet.append(flow, stats);
  // улучшения: гнёзда сверху, ниже — что можно поставить (значок, имя, формула; «зачем» — в подсказке)
  const ups = upgradesFor(tile.type);
  const slots = el('div', 'pl-slots big');
  sheet.append(el('div', 'ws-rule'), slots);
  const list = el('div', 'ws-ups');
  if (ups.length) sheet.append(list);
  const cards = ups.map((u) => {
    const card = el('button', 'ws-up');
    card.dataset.tip = u.why;
    const ic = el('span', 'ws-up-icon');
    ic.innerHTML = upgradeIcon(u.id);
    const body = el('span', 'ws-up-body');
    body.append(el('span', 'ws-up-name', u.short || u.name), el('span', 'ws-up-what', u.what), el('span', 'ws-up-formula', u.formula));
    card.append(ic, body);
    if (levelBudget(state.level) != null) card.append(el('span', 'ws-up-cost', String(UP_COST[u.id] || 0)));
    else if (craftMode(state.level)) {
      // песочница: цена в предметах — значок и число
      const cost = el('span', 'ws-up-cost craft');
      for (const [k, n] of Object.entries(UP_CRAFT[u.id] || {})) {
        const c = el('span', 'ws-up-ci');
        c.innerHTML = itemIcon(k, 14);
        c.append(String(n));
        cost.append(c);
      }
      card.append(cost);
    }
    card.addEventListener('click', () => toggle(u.id, card));
    list.append(card);
    return { u, card };
  });
  function toggle(id, card) {
    touch(state, ws.x, ws.y, `mods:${ws.x},${ws.y}`);
    const adding = !modsOf(tile).includes(id);
    if (adding && !researched(state, id)) { state.events.push({ type: 'place_denied', reason: 'Сначала исследуй это улучшение на рынке' }); refreshSlots(); return; }
    const short = adding ? upCraftShort(state, id) : null;
    const r = adding && !canAfford(state, UP_COST[id] || 0) ? { ok: false, reason: 'Не хватает бюджета' }
      : short ? { ok: false, reason: 'Не хватает материалов на складе' } : toggleMod(tile, id);
    if (r.ok) state.events.push({ type: 'param_changed', x: ws.x, y: ws.y, key: 'mods', value: tile.params.mods || '' });
    else {
      // гнёзд нет — трясём гнёзда, слов не нужно
      for (const t of [slots, card]) {
        t.classList.remove('deny');
        void t.offsetWidth;
        t.classList.add('deny');
      }
      state.events.push({ type: 'place_denied', reason: r.reason });
    }
    state.events.push({ type: 'ui_click' });
    refreshSlots();
  }
  // параметры
  let controls = [];
  if (!tile.locked && (Object.keys(def.params || {}).length || outSides(tile.type).length > 1)) {
    sheet.append(el('div', 'ws-rule'));
    const box = el('div', 'ws-params');
    controls = buildParams(box, tile, state, ws.x, ws.y);
    sheet.append(box);
  }
  root.append(sheet);

  function refreshSlots() {
    delete slots.dataset.sig;
    renderSlots(slots, tile, (i, id) => { if (id) toggle(id, slots); });
    const mods = modsOf(tile);
    for (const c of cards) c.card.classList.toggle('on', mods.includes(c.u.id));
  }
  refreshSlots();

  // вращение мышью и приближение колесом
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, yaw: ws.yaw, pitch: ws.pitch };
    ws.auto = false;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    ws.yaw = drag.yaw - (e.clientX - drag.x) * 0.008;
    ws.pitch = Math.max(0.08, Math.min(1.25, drag.pitch + (e.clientY - drag.y) * 0.006));
  });
  canvas.addEventListener('pointerup', () => {
    drag = null;
    ws.idle = 0;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    ws.zoom = Math.max(0.55, Math.min(1.8, ws.zoom * Math.exp(e.deltaY * 0.0012)));
  }, { passive: false });

  els = { canvas, badge, flow, stats, dialVal, controls, tile, refreshSlots, lastNum: 0 };
}

function statRows(state, cells) {
  const out = [];
  const k = key(cells[0][0], cells[0][1]);
  const ws = state.ui.workshop;
  const r = state.sim && state.sim.tiles ? state.sim.tiles[key(ws.x, ws.y)] || state.sim.tiles[k] : null;
  if (!r) return out;
  const W = (v) => (Math.abs(v) >= 1e6 ? fmt(v / 1e6, 'МВт') : Math.abs(v) >= 1e3 ? fmt(v / 1e3, 'кВт') : fmt(v, 'Вт'));
  const T = r.info && r.info.tpp;
  if (T) {
    // ТЭЦ (TZ-B9): уголь → тепло → ток
    out.push(['Уголь', fmt(T.coal, 'кг/с')], ['Тепло котла', W(T.Pth)], ['КПД цикла', `${Math.round(T.eta * 100)} %`], ['Ток в сеть', W(T.Pe)]);
    return out;
  }
  if (r.info && r.info.ops != null && r.info.recipe) {
    out.push(['Операций', `${fmt(r.info.ops * 60, '')} в мин`], ['Предел', `${fmt((r.info.capacity || 0) * 60, '')} в мин`]);
    if (r.info.grid) out.push(['Сеть', `${W(r.info.grid.supply)}`], ['Доля k', `${Math.round(r.info.grid.k * 100)} %`]);
    else out.push(['ω', fmt(r.omega || 0, 'рад/с')]);
    return out;
  }
  if (r.info && r.info.Pe != null) out.push(['Ток в сеть', W(r.info.Pe)]);
  out.push(['ω', fmt(r.omega || 0, 'рад/с')]);
  if (r.torque != null) out.push(['Момент', fmt(Math.abs(r.torque || 0), 'Н·м')]);
  out.push(['Мощность', fmt(Math.abs(r.power || 0), 'Вт')]);
  if (r.info && r.info.Pmax) out.push(['Предел ветра', fmt(r.info.Pmax, 'Вт')]);
  if (r.load) {
    out.push(['Нагрузка', `${Math.round((r.load.u || 0) * 100)} %`]);
    if (Number.isFinite(r.load.T)) out.push(['Температура', `${Math.round(r.load.T - 273.15)} °C`]);
  }
  if (r.eta != null && r.eta < 1) out.push(['КПД пути', fmt(r.eta, '')]);
  return out;
}

/** Каждый кадр из ui.update: числа и параметры. */
export function updateWorkshop(state) {
  if (!els || !isOpen(state)) return;
  const ws = state.ui.workshop;
  const tile = state.grid.tiles[ws.y * state.grid.w + ws.x];
  if (tile !== els.tile) {
    closeWorkshop(state);
    return;
  }
  for (const c of els.controls) c();
  const now = performance.now();
  if (now - els.lastNum < 150) return;
  els.lastNum = now;
  const r = state.sim && state.sim.tiles ? state.sim.tiles[key(ws.x, ws.y)] : null;
  const st = (r && r.status) || 'idle';
  const info = statusInfo(st, tile);
  renderBadge(els.badge, st, tile);
  const flow = flowFor(tile, r, state, ws.x, ws.y);
  renderFlow(els.flow, flow, info.tone, true);
  const m = machineOf(state, key(ws.x, ws.y));
  const rows = [...statRows(state, [[ws.x, ws.y]]), ...(m ? machineRows(m).filter(([k]) => k !== 'Операций') : [])];
  renderStats(els.stats, statTiles(rows, { skipPower: flow.ins.length + flow.outs.length > 0 }), true);
  const deg = Math.round(((((-ws.yaw * 180) / Math.PI) % 360) + 360) % 360);
  els.dialVal.textContent = `${deg}°`;
}

/** Кадр 3D: вместо мира, пока мастерская открыта. dt — секунды реального времени. */
export function drawWorkshop(state, view, dt) {
  if (!els || !isOpen(state)) return;
  const ws = state.ui.workshop;
  if (ws.auto) ws.yaw -= dt * 0.18;
  else if (!drag && (ws.idle += dt) > 6) ws.auto = true; // 6 с без рук — снова медленно кружит
  const cv = els.canvas;
  const W = cv.clientWidth;
  const H = cv.clientHeight;
  if (!W || !H) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const cells = workshopTiles(state, ws.x, ws.y);
  const { cx, cy, radius } = framing(cells);
  // высота самой высокой детали (единицы модели → клетки 3D: ÷ 2) — по ней кадрируем вертикаль
  let h3 = 0.3;
  for (const [x, y] of cells) {
    const t = state.grid.tiles[y * state.grid.w + x];
    if (t && COMPONENTS[t.type]) h3 = Math.max(h3, COMPONENTS[t.type].height / 2);
  }
  const fit = Math.max(radius * 0.95, h3 * 0.8);
  // подиум в левой части: справа шторка — смещаем цель вправо, чтобы деталь была в центре свободного места
  const img = scene3d.renderStudio(W, H, (sink) => {
    const theme = null;
    for (const [x, y] of cells) {
      const t = state.grid.tiles[y * state.grid.w + x];
      if (!t) continue;
      const k = key(x, y);
      const m = tileModel({ pass: 'color', scale: 3, lod: 0 }, t, x, y, state.sim.tiles[k], animOf(state, k), state);
      if (m) scene3d.primsToInstances(sink, m.frame, m.prims(), scene3d.materialResolver(m.opts, theme || undefined), { lod: 0 });
    }
  }, { target: [cx, cy, h3 * 0.42], radius: radius * 0.88, yaw: ws.yaw, pitch: ws.pitch, dist: (fit * 4.3 + 0.4) * ws.zoom });
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  if (img) g.drawImage(img, 0, 0, cv.width, cv.height);
}
