// pV-диаграмма паровой машины в инспекторе (TZ-B4). Владелец — TZ-B4.
// Петля = работа цикла; точка бежит по циклу вместе с маховиком; отсечку тянут мышью прямо на графике.
import { C, pvCycle, optimalCutoff, steamWork } from '../physics.js';
import { fmt } from '../fmt.js';
import { registerPanel } from './panels.js';
import { touch } from '../edit/history.js';
import { animOf } from '../render/anim.js';
import { defaultParams } from '../components.js';

const TAU = Math.PI * 2;
const W_PX = 288;
const H_PX = 210;
const PAD = { l: 34, r: 10, t: 12, b: 26 };
const ETA_SCALE = 0.2; // полосы КПД — до 20 %
const FRAME_MS = 1000 / 30; // не чаще 30 раз в секунду

/**
 * Точка цикла по фазе маховика. Прямой ход θ ∈ [0, π): V = V_S·(1 − cos θ)/2 по верхней ветви
 * (впуск до отсечки, дальше гипербола pV = const); обратный ход θ ∈ [π, 2π) — по линии выхлопа.
 * @param {{V:number, p:number}[]} pts контур из pvCycle @param {number} phase рад
 * @returns {{V:number, p:number}}
 */
export function cyclePoint(pts, phase) {
  const th = ((phase % TAU) + TAU) % TAU;
  const pIn = pts[0].p;
  const Vc = pts[1].V;
  const Vs = pts[pts.length - 2].V;
  const pEx = pts[pts.length - 1].p;
  const V = (Vs * (1 - Math.cos(th))) / 2;
  if (th >= Math.PI) return { V, p: pEx };
  return { V, p: V <= Vc ? pIn : (pIn * Vc) / V };
}

/** Объём под курсором → отсечка: шаг 0,05, зажим [0,10; 1,00]. */
export function cutoffFromV(V, Vs = C.V_S) {
  const c = Math.round((V / Vs) * 20) / 20;
  return Math.min(1, Math.max(0.1, Math.round(c * 100) / 100));
}

/** Подпись в петле: «W = 2,77 кДж» или «W ≤ 0: машина не тянет». */
export function workLabel(pBar, cutoff) {
  const W = steamWork(pBar, cutoff);
  if (!(W > 0)) return 'W ≤ 0: машина не тянет';
  return `W = ${fmt(W / 1000, 'кДж')}`;
}

const pct1 = (x) => `${(Math.max(0, x) * 100).toFixed(1).replace('.', ',')} %`;

function cssVar(el, name, fallback) {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

function paramsOf(tile) {
  return { ...defaultParams('steam'), ...(tile.params || {}) };
}

/** Перевод (V, p) ↔ пиксели для текущего давления. */
function axes(pBar) {
  const Vmax = C.V_S;
  const pMax = (pBar + 1) * 1e5;
  const w = W_PX - PAD.l - PAD.r;
  const h = H_PX - PAD.t - PAD.b;
  return {
    x: (V) => PAD.l + (V / Vmax) * w,
    y: (p) => PAD.t + h - (Math.max(0, p) / pMax) * h,
    V: (px) => ((px - PAD.l) / w) * Vmax,
    pMax,
  };
}

function draw(ctx, view, tile, res, phase) {
  const { pBar: valve, cutoff } = paramsOf(tile);
  const pBar = Number.isFinite(res?.info?.pBoiler) ? res.info.pBoiler : valve;
  const pts = pvCycle(pBar, cutoff);
  const a = axes(Math.max(valve, pBar));
  const col = view.colors;
  ctx.clearRect(0, 0, W_PX, H_PX);

  // сетка и оси: V в литрах 0…20, p в барах 0…pBar + 1
  ctx.lineWidth = 1;
  ctx.strokeStyle = col.grid;
  ctx.fillStyle = col.muted;
  ctx.font = '10px Futura, "Futura PT", "Century Gothic", "Plex Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let L = 0; L <= 20; L += 5) {
    const x = Math.round(a.x(L / 1000)) + 0.5;
    ctx.beginPath(); ctx.moveTo(x, PAD.t); ctx.lineTo(x, H_PX - PAD.b); ctx.stroke();
    ctx.fillText(String(L), x, H_PX - PAD.b + 4);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let b = 0; b <= a.pMax / 1e5; b++) {
    const y = Math.round(a.y(b * 1e5)) + 0.5;
    ctx.beginPath(); ctx.moveTo(PAD.l, y); ctx.lineTo(W_PX - PAD.r, y); ctx.stroke();
    ctx.fillText(String(b), PAD.l - 5, y);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('V, л', W_PX - PAD.r - 24, H_PX - 2);
  ctx.textBaseline = 'top';
  ctx.fillText('p, бар', 2, 0);

  // петля: заливка и контур
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(a.x(q.V), a.y(q.p)) : ctx.moveTo(a.x(q.V), a.y(q.p))));
  ctx.closePath();
  ctx.fillStyle = col.fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = col.text;
  ctx.stroke();

  // c*: отсечка с наибольшим КПД
  const cs = optimalCutoff(pBar);
  const xs = Math.round(a.x(cs * C.V_S)) + 0.5;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = col.text;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(xs, PAD.t); ctx.lineTo(xs, H_PX - PAD.b); ctx.stroke();
  ctx.fillStyle = col.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('c*', xs, PAD.t + 10);
  ctx.restore();

  // подпись работы в центре петли
  const mid = cyclePoint(pts, Math.PI / 2);
  ctx.fillStyle = col.text;
  ctx.font = '600 12px Futura, "Futura PT", "Century Gothic", "Plex Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const W = steamWork(pBar, cutoff);
  const ly = W > 0 ? (a.y(mid.p) + a.y(C.P_EXHAUST)) / 2 : PAD.t + 24;
  ctx.fillText(workLabel(pBar, cutoff), a.x(C.V_S * 0.55), ly);

  // маркер отсечки: пунктир и ручка на верхней линии
  const xc = a.x(cutoff * C.V_S);
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = col.accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(xc, PAD.t); ctx.lineTo(xc, H_PX - PAD.b); ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(xc, a.y(pBar * 1e5), 7, 0, TAU);
  ctx.fillStyle = col.accent;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = col.bg;
  ctx.stroke();

  // точка цикла: стоит в начале хода, пока машина стоит
  const running = res && res.omega > 1e-6;
  const q = cyclePoint(pts, running ? phase : 0);
  ctx.beginPath();
  ctx.arc(a.x(q.V), a.y(q.p), 5, 0, TAU);
  ctx.fillStyle = col.point;
  ctx.fill();
}

function bars(view, res) {
  const I = (res && res.info) || {};
  const eta = Number.isFinite(I.eta) ? I.eta : 0;
  const car = Number.isFinite(I.carnot) ? I.carnot : 0;
  view.etaBar.style.width = `${Math.min(100, (eta / ETA_SCALE) * 100)}%`;
  view.carBar.style.width = `${Math.min(100, (car / ETA_SCALE) * 100)}%`;
  view.etaVal.textContent = `η = ${pct1(eta)}`;
  view.carVal.textContent = `Карно ${pct1(car)}`;
  const coalIn = I.coalIn === Infinity ? null : I.coalIn;
  if (coalIn == null) {
    view.coal.textContent = 'уголь: без ограничения';
    view.coal.classList.remove('pv-short');
  } else {
    const need = Number.isFinite(I.coalNeed) ? I.coalNeed : 0;
    view.coal.textContent = `уголь: ${fmt(coalIn || 0, '')} / нужно ${fmt(need, 'кг/с')}`;
    view.coal.classList.toggle('pv-short', !(coalIn > 0) || (res && res.status === 'coal_limited'));
  }
}

function bar(label) {
  const row = document.createElement('div');
  row.className = 'pv-bar';
  const track = document.createElement('div');
  track.className = 'pv-track';
  const fill = document.createElement('div');
  fill.className = `pv-fill pv-${label}`;
  track.append(fill);
  const val = document.createElement('span');
  val.className = 'pv-val';
  row.append(track, val);
  return { row, fill, val };
}

export const steamPanel = {
  mount(el, state, x, y) {
    const k = `${x},${y}`;
    const tile = state.grid.tiles[y * state.grid.w + x];
    const wrap = document.createElement('div');
    wrap.className = 'pv';
    const title = document.createElement('div');
    title.className = 'insp-sub';
    title.textContent = 'pV-диаграмма: площадь петли — работа цикла';
    const canvas = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W_PX * dpr;
    canvas.height = H_PX * dpr;
    canvas.style.width = `${W_PX}px`;
    canvas.style.height = `${H_PX}px`;
    canvas.className = 'pv-canvas';
    canvas.setAttribute('aria-label', 'pV-диаграмма паровой машины; ручку отсечки можно тянуть');
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const eta = bar('eta');
    const car = bar('carnot');
    const coal = document.createElement('div');
    coal.className = 'pv-coal';
    const model = document.createElement('details');
    model.className = 'jam-model';
    const summary = document.createElement('summary');
    summary.textContent = 'Что считает модель';
    const text = document.createElement('p');
    text.textContent = 'Давление показано в абсолютных барах. Петля строится по текущему давлению котла. После отсечки пар расширяется по приближению pV = const. Предел Карно — верхняя граница КПД для заданных температур.';
    model.append(summary, text);
    wrap.append(title, canvas, eta.row, car.row, coal, model);
    el.append(wrap);

    const colors = {
      text: cssVar(el, '--text', '#f3f2ef'),
      muted: cssVar(el, '--muted', '#a7abb0'),
      grid: 'rgba(255,255,255,0.07)',
      accent: cssVar(el, '--accent', '#f30655'),
      bg: cssVar(el, '--bg', '#101518'),
      point: cssVar(el, '--e6', '#b3dcd8'),
      fill: 'rgba(112,196,190,0.25)',
    };
    const e4 = cssVar(el, '--e4', '');
    if (e4.startsWith('#') && e4.length === 7) {
      const n = parseInt(e4.slice(1), 16);
      colors.fill = `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},0.28)`;
    }

    const view = { ctx, canvas, colors, etaBar: eta.fill, etaVal: eta.val, carBar: car.fill, carVal: car.val, coal, last: 0, drag: false };

    // перетаскивание отсечки прямо на графике
    const pick = (ev) => {
      const r = canvas.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W_PX;
      return axes(paramsOf(tile).pBar).V(px);
    };
    const nearHandle = (ev) => {
      const r = canvas.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W_PX;
      const xc = axes(paramsOf(tile).pBar).x(paramsOf(tile).cutoff * C.V_S);
      return Math.abs(px - xc) < 12;
    };
    const set = (V) => {
      const c = cutoffFromV(V);
      if (c === paramsOf(tile).cutoff) return;
      touch(state, x, y, `param:${x},${y}:cutoff`);
      tile.params = { ...(tile.params || {}), cutoff: c };
      state.events.push({ type: 'param_changed', x, y, key: 'cutoff', value: c });
      view.last = 0;
    };
    view.onDown = (ev) => {
      if (ev.button !== 0) return; // клик в любом месте ставит отсечку, ручку можно тянуть
      view.drag = true;
      canvas.setPointerCapture(ev.pointerId);
      set(pick(ev));
      ev.preventDefault();
    };
    view.onMove = (ev) => {
      canvas.style.cursor = view.drag || nearHandle(ev) ? 'ew-resize' : 'default';
      if (view.drag) set(pick(ev));
    };
    view.onUp = (ev) => {
      view.drag = false;
      if (canvas.hasPointerCapture(ev.pointerId)) canvas.releasePointerCapture(ev.pointerId);
    };
    canvas.addEventListener('pointerdown', view.onDown);
    canvas.addEventListener('pointermove', view.onMove);
    canvas.addEventListener('pointerup', view.onUp);
    canvas.addEventListener('pointercancel', view.onUp);
    el._pv = { view, k, tile };
    this.update(el, state, x, y, true);
  },

  update(el, state, x, y, force = false) {
    const pv = el._pv;
    if (!pv) return;
    const now = performance.now();
    if (!force && now - pv.view.last < FRAME_MS) return;
    if (!pv.view.canvas.isConnected || pv.view.canvas.offsetParent === null) return; // панель не видна
    pv.view.last = now;
    const res = state.sim.tiles[pv.k];
    const phase = animOf(state, pv.k).phase || 0;
    draw(pv.view.ctx, pv.view, pv.tile, res, phase);
    bars(pv.view, res);
  },

  unmount(el) {
    const pv = el && el._pv;
    if (!pv) return;
    const { canvas } = pv.view;
    canvas.removeEventListener('pointerdown', pv.view.onDown);
    canvas.removeEventListener('pointermove', pv.view.onMove);
    canvas.removeEventListener('pointerup', pv.view.onUp);
    canvas.removeEventListener('pointercancel', pv.view.onUp);
    delete el._pv;
  },
};

export function initPvDiagram() {
  registerPanel('steam', steamPanel);
}
