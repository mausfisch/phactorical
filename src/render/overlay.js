// Мировой слой интерфейса: счётчики складов, вставка рычага (стрелку силы можно тянуть),
// вставка бадьи, режим «Физика» (потоки мощности, моменты, скорости лент). Владелец — TZ-A2.
// Цвета — theme.overlay (render/theme.js).
import { getTheme } from './theme.js';
import { touch } from '../edit/history.js';
import { getAnchors } from './drawComponents.js';
import { animOf } from './anim.js';
import { addPointerHandler } from '../input/input.js';
import { getTile, key } from '../state.js';
import { defaultParams, COMPONENTS, itemPorts, mechPorts } from '../components.js';
import { statusInfo, glyphImage, itemIcon, icon as uiIcon } from '../ui/icons.js';
import { rateText, flowFor } from '../ui/plate.js';
import { fmt, fmtPerMin } from '../fmt.js';
import { C } from '../physics.js';
import { ecoOn, ecoOf, plots, tokens, PLOT_W, PLOT_H } from '../sandboxEco.js';
import { DIRS, opposite } from '../dirs.js';
import { mark, measure } from '../perf.js';
import { toWorld } from './iso.js';

const TAU = Math.PI * 2;
// Шрифт подписей на холсте — тот же, что у интерфейса (docs/DESIGN.md §2.4).
const FONT = 'Futura, "Futura PT", "Century Gothic", "Plex Sans", sans-serif';
const SOURCES = new Set(['crank', 'waterwheel', 'steam', 'windmill']);
const BELTS = new Set(['belt', 'beltdrive', 'bridge']);

/** Угол силы α (°) по положению курсора относительно конца рукояти: шаг 5°, упор 0…180. */
export function alphaFromPointer(hx, hy, px, py) {
  let a = (Math.atan2(-(py - hy), px - hx) * 180) / Math.PI;
  if (a < 0) a = a < -90 ? 180 : 0;
  a = Math.round(a / 5) * 5;
  return Math.max(0, Math.min(180, a)) + 0; // + 0 убирает −0
}

let lever = null; // геометрия вставки рычага последнего кадра (для перетаскивания)
let dragging = null;

export function initOverlay(state) {
  addPointerHandler({
    priority: 10,
    down(ev, st, hit) {
      if (ev.button !== 0 || !lever || st.level.lab) return false;
      if (Math.hypot(hit.sx - lever.tipX, hit.sy - lever.tipY) > 13) return false;
      dragging = { x: lever.x, y: lever.y };
      return true;
    },
    move(ev, st, hit) {
      if (!dragging || !lever) return false;
      const a = alphaFromPointer(lever.hx, lever.hy, hit.sx, hit.sy);
      const t = getTile(st, dragging.x, dragging.y);
      const cur = t && t.params && t.params.alphaDeg;
      if (t && cur !== a) {
        touch(st, dragging.x, dragging.y, `param:${dragging.x},${dragging.y}:alphaDeg`);
        t.params = { ...(t.params || {}), alphaDeg: a };
        st.events.push({ type: 'param_changed', x: dragging.x, y: dragging.y, key: 'alphaDeg', value: a });
      }
      return true;
    },
    up() {
      if (!dragging) return false;
      dragging = null;
      return true;
    },
  });
}

// ───────────────────────── примитивы ─────────────────────────

function arrow(ctx, x0, y0, x1, y1, color, width, head = 7) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - Math.cos(a) * head * 0.6, y1 - Math.sin(a) * head * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.45) * head, y1 - Math.sin(a - 0.45) * head);
  ctx.lineTo(x1 - Math.cos(a + 0.45) * head, y1 - Math.sin(a + 0.45) * head);
  ctx.closePath();
  ctx.fill();
}

function pill(ctx, x, y, text, O, img) {
  ctx.font = `600 12px ${FONT}`;
  const pad = img ? 20 : 0;
  const w = ctx.measureText(text).width + 16 + pad;
  const h = 22;
  ctx.fillStyle = O.label;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, 2);
  else ctx.rect(x - w / 2, y - h / 2, w, h);
  ctx.fill();
  if (img) ctx.drawImage(img, x - w / 2 + 7, y - 8, 16, 16);
  ctx.fillStyle = O.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + pad / 2, y + 0.5);
}

// ── значки состояния над машинами (переделка 13.12): как сигналы Factorio. Работает — ничего (видно по
//    анимации); стоит — мигающий красный круг с крестом; не хватает — жёлтый круг со значком причины. ──
const MARKED = new Set(['source', 'consumer', 'logistics', 'storage']);
const WARN_COLOR = '#f1d27a';
const STOP_COLOR = '#ff5c6e';

function statusMarks(ctx, state, view, t) {
  const r = 9 * Math.max(0.8, Math.min(1.3, view.scale || 1));
  forEachTile(state, (tile, x, y, res) => {
    const def = COMPONENTS[tile.type];
    if (!def) return;
    const broken = tile.broken || tile.seized;
    if (!broken && !MARKED.has(def.category) && !tile.type.startsWith('tpp_')) return;
    if (!broken && BELTS.has(tile.type) && !(res && res.status === 'overloaded')) return;
    const info = statusInfo(res && res.status, tile);
    if (info.tone !== 'stop' && info.tone !== 'warn') return;
    const top = scr(view, getAnchors(tile, x, y, res, animOf(state, key(x, y))).top);
    const cx = top.sx;
    const cy = top.sy - 22;
    const stop = info.tone === 'stop';
    ctx.save();
    ctx.globalAlpha = stop ? 0.65 + 0.35 * Math.sin(TAU * 1.2 * t) : 1;
    ctx.fillStyle = stop ? STOP_COLOR : WARN_COLOR;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(10, 8, 16, 0.85)';
    ctx.stroke();
    if (info.icon === 'x') {
      const k = r * 0.42;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - k, cy - k); ctx.lineTo(cx + k, cy + k);
      ctx.moveTo(cx + k, cy - k); ctx.lineTo(cx - k, cy + k);
      ctx.stroke();
    } else {
      const col = stop ? '#ffffff' : '#1a1406';
      const img = glyphImage(uiIcon(info.icon, 24).replace('<svg ', `<svg style="color:${col}" `), `${info.icon}:${col}`);
      const s = r * 1.25;
      if (img) ctx.drawImage(img, cx - s / 2, cy - s / 2, s, s);
    }
    ctx.restore();
  });
}

function scr(view, p) {
  return view.toScreen(p.x, p.y, p.z);
}

// ───────────────────────── слои ─────────────────────────

function storageCounters(ctx, state, view, O) {
  forEachTile(state, (tile, x, y, res) => {
    if (tile.type !== 'storage') return;
    const I = (res && res.info) || {};
    const r = I.rates || {};
    const t = I.totals || {};
    const goal = state.level && state.level.goal;
    // в песочнице и заводских главах (TZ-B9) — главный предмет склада: цель главы или то, чего везут больше
    let item = goal ? goal.item : 'ore';
    if (!goal) for (const it of Object.keys(r)) if ((r[it] || 0) > (r[item] || 0)) item = it;
    // значок предмета и поток в минуту; запас — в инспекторе склада
    if (!((r[item] || 0) > 1e-6)) return; // пустой склад (и ползучий поток вставшей сети) молчит
    const text = rateText(item, r[item] || 0);
    const img = glyphImage(itemIcon(item, 32), `item:${item}`);
    const top = scr(view, getAnchors(tile, x, y, res, animOf(state, key(x, y))).top);
    pill(ctx, top.sx, top.sy - 18, text, O, img);
  });
}

/**
 * Режим Alt (TZ-A16 T2): пока зажат Alt, над каждой машиной — что она выдаёт: значок предмета и поток в минуту.
 * При мелком зуме подписи слиплись бы — тогда остаются только сигналы «не так» (statusMarks).
 */
function altLabels(ctx, state, view, O) {
  if (!(state.ui && state.ui.altView) || (state.camera && state.camera.zoom < 0.7)) return;
  forEachTile(state, (tile, x, y, res) => {
    if (BELTS.has(tile.type) || tile.type === 'storage' || tile.type === 'shaft') return;
    let out = null;
    try { out = flowFor(tile, res, state, x, y).outs.find((o) => o.item); } catch { out = null; }
    if (!out) return;
    const img = glyphImage(itemIcon(out.item, 32), `item:${out.item}`);
    const top = scr(view, getAnchors(tile, x, y, res, animOf(state, key(x, y))).top);
    pill(ctx, top.sx, top.sy - 18, out.text, O, img);
  });
}

function leverInset(ctx, state, view, O, tile, x, y, res) {
  const p = { ...defaultParams('crank'), ...(tile.params || {}) };
  const top = scr(view, getAnchors(tile, x, y, res, animOf(state, key(x, y))).top);
  const cx = top.sx;
  const cy = top.sy - 86;
  const R0 = 62;
  ctx.save();
  ctx.fillStyle = O.inset;
  ctx.strokeStyle = O.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  const L = 16 + 30 * ((p.R - 0.2) / 0.6);
  const hx = cx - 22 + L;
  const hy = cy;
  // ось и рукоять
  ctx.strokeStyle = O.text;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 22, cy);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = O.text;
  ctx.beginPath();
  ctx.arc(cx - 22, cy, 4.5, 0, TAU);
  ctx.fill();
  // сила и её разложение
  const a = (p.alphaDeg * Math.PI) / 180;
  const len = 40;
  const tipX = hx + Math.cos(a) * len;
  const tipY = hy - Math.sin(a) * len;
  ctx.setLineDash([]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = O.force;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(a) * len, hy);
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx, hy - Math.sin(a) * len);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  arrow(ctx, hx, hy, tipX, tipY, O.force, 3, 9);
  ctx.strokeStyle = O.text;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tipX, tipY, 6.5, 0, TAU);
  ctx.stroke();
  // подписи
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = O.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`α = ${p.alphaDeg}°`, cx, cy + 30);
  const M = C.F_WORKER * p.R * Math.sin(a);
  ctx.restore();
  pill(ctx, cx, cy + R0 + 14, `M = F·R·sin α = ${fmt(M, 'Н·м')}`, O);
  lever = { hx, hy, tipX, tipY, x, y };
}

function hoistInset(ctx, state, view, O, tile, x, y, res) {
  const p = { ...defaultParams('hoist'), ...(tile.params || {}) };
  const an = getAnchors(tile, x, y, res, animOf(state, key(x, y)));
  const top = scr(view, an.top);
  const cx = top.sx + 70;
  const cy = top.sy - 40;
  ctx.save();
  ctx.fillStyle = O.inset;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(cx - 52, cy - 56, 104, 112, 2);
  else ctx.rect(cx - 52, cy - 56, 104, 112);
  ctx.fill();
  ctx.strokeStyle = O.line;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = O.text;
  ctx.fillRect(cx - 12, cy - 10, 24, 20);
  const mg = p.m * C.G;
  arrow(ctx, cx, cy + 10, cx, cy + 44, O.force, 3);
  arrow(ctx, cx, cy - 10, cx, cy - 44, O.torque, 3);
  const v = (res && res.info && res.info.v) || 0;
  if (v > 0) arrow(ctx, cx + 30, cy + 20, cx + 30, cy + 20 - Math.min(40, 30 * (v / 0.3)), O.velocity, 2.5);
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = O.text;
  ctx.fillText(`T = ${fmt(mg, 'Н')}`, cx - 46, cy - 46);
  ctx.fillText(`mg = ${fmt(mg, 'Н')}`, cx - 46, cy + 48);
  if (v > 0) ctx.fillText(`v = ${fmt(v, 'м/с')}`, cx + 6, cy + 34);
  ctx.restore();
}

function physicsLayer(ctx, state, view, O) {
  const t = view.realTime || 0;
  forEachTile(state, (tile, x, y, res) => {
    if (!res) return;
    const c = view.toScreen(x + 0.5, y + 0.5, 0.3);
    // поток мощности
    if (res.power > 0 && res.flowDirs && res.flowDirs.length) {
      const wdt = 1 + 1.5 * Math.log10(1 + res.power);
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.setLineDash([]);
      ctx.lineDashOffset = -t * 30;
      for (const d of res.flowDirs) {
        const e = view.toScreen(x + 0.5 + DIRS[d].dx * 0.5, y + 0.5 + DIRS[d].dy * 0.5, 0.3);
        arrow(ctx, c.sx, c.sy, e.sx, e.sy, O.power, wdt, 6 + wdt);
      }
      ctx.restore();
    }
    const an = getAnchors(tile, x, y, res, animOf(state, key(x, y)));
    const top = scr(view, an.top);
    // момент источника
    if (SOURCES.has(tile.type) && res.status !== 'stalled') {
      const net = state.sim.networks[res.net];
      const frac = net && net.M0 > 0 ? Math.min(1, net.Mref / net.M0) : 0;
      const r = 16;
      const a0 = -Math.PI / 2;
      const a1 = a0 + Math.max(0.3, frac * 5.2);
      ctx.save();
      ctx.strokeStyle = O.torque;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(top.sx, top.sy - 10, r, a0, a1);
      ctx.stroke();
      arrow(ctx, top.sx + Math.cos(a1 - 0.2) * r, top.sy - 10 + Math.sin(a1 - 0.2) * r,
        top.sx + Math.cos(a1) * r, top.sy - 10 + Math.sin(a1) * r, O.torque, 3, 8);
      ctx.restore();
    }
    // скорость ленты
    if (BELTS.has(tile.type) && res.info && res.info.v > 0 && an.start && an.end) {
      const s = scr(view, an.start);
      const e = scr(view, an.end);
      ctx.save();
      ctx.globalAlpha = 0.9;
      arrow(ctx, s.sx + (e.sx - s.sx) * 0.2, s.sy + (e.sy - s.sy) * 0.2 - 6, s.sx + (e.sx - s.sx) * 0.8, s.sy + (e.sy - s.sy) * 0.8 - 6, O.velocity, 2.5);
      ctx.restore();
    }
    // встал
    if (res.status === 'stalled' || res.status === 'jammed') {
      ctx.save();
      ctx.fillStyle = getTheme().status.stalled;
      ctx.beginPath();
      ctx.arc(top.sx, top.sy - 14, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = O.text;
      ctx.font = `600 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', top.sx, top.sy - 13.5);
      ctx.restore();
    }
  });
}

function hoverLabel(ctx, state, view, O) {
  const pts = [state.selected, state.hover].filter(Boolean);
  const seen = new Set();
  for (const p of pts) {
    const k = key(p.x, p.y);
    if (seen.has(k)) continue;
    seen.add(k);
    const tile = getTile(state, p.x, p.y);
    const res = state.sim.tiles[k];
    if (!tile || !res || !(res.omega > 0 || res.power > 0)) continue;
    const isSel = state.selected && state.selected.x === p.x && state.selected.y === p.y;
    if (isSel && (tile.type === 'crank' || tile.type === 'hoist')) continue; // там своя вставка
    const top = scr(view, getAnchors(tile, p.x, p.y, res, animOf(state, k)).top);
    pill(ctx, top.sx, top.sy - 40, `ω ${fmt(res.omega, 'рад/с')}   P ${fmt(res.power, 'Вт')}`, O);
  }
}

function drawPorts(ctx, state, view, O, tile, x, y) {
  const items = itemPorts(tile);
  const ports = [
    ...mechPorts(tile).map(({ dir }) => ({ dir, kind: 'shaft' })),
    ...items.in.map((dir) => ({ dir, kind: 'in' })),
  ];
  if (items.out !== null) ports.push({ dir: items.out, kind: 'out' });
  ctx.save();
  for (const { dir, kind } of ports) {
    const d = DIRS[dir];
    const other = getTile(state, x + d.dx, y + d.dy);
    const back = opposite(dir);
    const cargo = kind !== 'shaft';
    let connected = false;
    if (other) {
      if (!cargo) connected = mechPorts(other).some((port) => port.dir === back);
      else {
        const otherItems = itemPorts(other);
        connected = kind === 'in' ? otherItems.out === back : otherItems.in.includes(back);
      }
    }
    const p = view.toScreen(x + 0.5 + d.dx * 0.47, y + 0.5 + d.dy * 0.47, cargo ? 0.04 : 0.54);
    const r = cargo ? 4 : 5;
    ctx.fillStyle = connected ? (cargo ? O.velocity : O.power) : O.label;
    ctx.strokeStyle = O.text;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    if (cargo) ctx.rect(p.sx - r, p.sy - r, 2 * r, 2 * r);
    else ctx.arc(p.sx, p.sy, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (!connected) {
      ctx.beginPath();
      ctx.moveTo(p.sx - 2, p.sy - 2);
      ctx.lineTo(p.sx + 2, p.sy + 2);
      ctx.moveTo(p.sx + 2, p.sy - 2);
      ctx.lineTo(p.sx - 2, p.sy + 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function forEachTile(state, fn) {
  const { w, h, tiles } = state.grid;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = tiles[y * w + x];
      if (t) fn(t, x, y, state.sim.tiles[key(x, y)]);
    }
  }
}

/** Порты выбранной детали или инструмента (13.12): мятная стрелка — куда выходит готовое, лавандовые — откуда принимает. */
function itemPortMarks(ctx, state, view) {
  const pts = [];
  const sel = state.selected && getTile(state, state.selected.x, state.selected.y);
  if (sel) pts.push([sel, state.selected.x, state.selected.y]);
  if (state.tool && state.hover && COMPONENTS[state.tool.type]) pts.push([{ type: state.tool.type, rot: state.tool.rot || 0, params: state.tool.params || {} }, state.hover.x, state.hover.y]);
  // 13.12 (отзыв: «непонятно, как ставить конвейеры»): с лентой в руке видны выходы и входы всех станков —
  // лента начинается у мятной стрелки и кончается у лавандовой
  if (state.tool && (state.tool.type === 'belt' || state.tool.type === 'beltdrive')) {
    const g = state.grid;
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const t = g.tiles[y * g.w + x];
      if (t && t.type !== 'belt' && t.type !== 'beltdrive' && t.type !== 'bridge') pts.push([t, x, y]);
    }
  }
  for (const [t, x, y] of pts) {
    const p = itemPorts(t);
    if (p.out == null && !p.in.length) continue;
    const c = view.toScreen(x + 0.5, y + 0.5, 0.15);
    const at = (d, k) => view.toScreen(x + 0.5 + DIRS[d].dx * k, y + 0.5 + DIRS[d].dy * k, 0.15);
    ctx.save();
    for (const d of p.in) {
      const a = at(d, 0.95);
      const b = at(d, 0.6);
      arrow(ctx, a.sx, a.sy, b.sx, b.sy, 'rgba(157,140,255,0.85)', 2, 6);
    }
    if (p.out != null) {
      const b = at(p.out, 1.05);
      arrow(ctx, c.sx, c.sy, b.sx, b.sy, '#6ee7d8', 3.2, 10);
    }
    ctx.restore();
  }
}

/** Рисуется рендером поверх мира (без освещения). */
// ── край мира (13.12, правка Skav): пол растворяется — плитка у края распадается на полутоновые точки,
//    которые лежат на самом полу и мельчают к пустоте. Точки — круги в плоскости поля (через аффинное
//    преобразование клетки), «дышат» медленно, без случайных частиц. ──
const DOT = 0.5; // шаг полутона, клетки
const RINGS = 6; // рядов точек наружу
function edgeDots(ctx, state, view, t) {
  const g = state.grid;
  const o = view.toScreen(0, 0, 0);
  const ax = view.toScreen(1, 0, 0);
  const by = view.toScreen(0, 1, 0);
  const a = [ax.sx - o.sx, ax.sy - o.sy];
  const b = [by.sx - o.sx, by.sy - o.sy];
  ctx.save();
  // мировые координаты → экран: x·a + y·b + o (поверх текущего масштаба холста)
  ctx.transform(a[0], a[1], b[0], b[1], o.sx, o.sy);
  ctx.fillStyle = 'rgba(28, 24, 50, 0.95)';
  ctx.strokeStyle = 'rgba(157, 140, 255, 0.35)';
  ctx.lineWidth = 0.03;
  const dot = (wx, wy, d) => {
    const h = Math.sin(wx * 12.9898 + wy * 78.233) * 43758.5453;
    const j = h - Math.floor(h);
    const k = d / (RINGS * DOT); // 0 у края → 1 в пустоте
    const r = DOT * 0.5 * (1 - k) ** 1.4 * (0.75 + 0.25 * Math.sin(t * 0.8 + j * 6.28)) * (j > 0.12 + k * 0.5 ? 1 : 0);
    if (r < 0.02) return;
    ctx.beginPath();
    ctx.arc(wx, wy, r, 0, TAU);
    ctx.fill();
    if (k < 0.5) ctx.stroke();
  };
  forEachEdgeDot(g, dot);
  ctx.restore();
}

function forEachEdgeDot(g, dot) {
  for (let i = 1; i <= RINGS; i++) {
    const d = i * DOT - DOT / 2;
    for (let x = DOT / 2; x < g.w; x += DOT) { dot(x, -d, d); dot(x, g.h + d, d); }
    for (let y = DOT / 2; y < g.h; y += DOT) { dot(-d, y, d); dot(g.w + d, y, d); }
    // углы — дугой, чтобы край не ломался
    for (let q = 0; q < 4; q++) {
      const cx = q % 2 ? g.w : 0;
      const cy = q < 2 ? 0 : g.h;
      const s0 = q % 2 ? 1 : -1;
      const s1 = q < 2 ? -1 : 1;
      for (let u = DOT / 2; u < d; u += DOT) dot(cx + s0 * u, cy + s1 * Math.sqrt(Math.max(0, d * d - u * u)), d);
    }
  }
}

let edgeCache = null;

/** Радиус жидкой кромки в клетках. Опорные точки между выпуклостями не разрывают контур. */
export function liquidReach(x, y, time) {
  const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  const phase = (seed - Math.floor(seed)) * TAU;
  return 0.36 + 0.3 * (1 + Math.sin(phase)) + 0.07 * Math.sin(time * 0.8 + phase);
}

function liquidPaths(w, h, time) {
  const points = [];
  for (let x = 0; x <= w; x += DOT) points.push([x, -liquidReach(x, 0, time)]);
  for (let y = 0; y <= h; y += DOT) points.push([w + liquidReach(w, y, time), y]);
  for (let x = w; x >= 0; x -= DOT) points.push([x, h + liquidReach(x, h, time)]);
  for (let y = h; y >= 0; y -= DOT) points.push([-liquidReach(0, y, time), y]);
  const contour = new Path2D();
  const last = points[points.length - 1];
  contour.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[(i + 1) % points.length];
    contour.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  contour.closePath();

  const liquid = new Path2D(contour);
  liquid.rect(0, 0, w, h);
  const drops = new Path2D();
  forEachEdgeDot({ w, h }, (x, y, d) => {
    if (d < 0.9) return;
    const wave = liquidReach(x, y, time);
    if (wave < 0.58 + d * 0.1) return;
    const r = 0.14 * wave * (1 - d / (RINGS * DOT));
    drops.moveTo(x + r, y);
    drops.arc(x, y, r, 0, TAU);
  });
  return { liquid, contour, drops };
}

function edgeBubbles(ctx, state, view, t) {
  const { w, h } = state.grid;
  const corners = [[0, 0], [view.W, 0], [view.W, view.H], [0, view.H]];
  if (corners.every(([x, y]) => {
    const { wx, wy } = toWorld(x, y, state.camera, view.W, view.H);
    return wx > 1 && wx < w - 1 && wy > 1 && wy < h - 1;
  })) return;
  if (typeof Path2D === 'undefined') { edgeDots(ctx, state, view, t); return; }
  mark('render.edge');
  const tick = Math.floor(t * 10);
  if (!edgeCache || edgeCache.w !== w || edgeCache.h !== h || edgeCache.tick !== tick) {
    edgeCache = { w, h, tick, ...liquidPaths(w, h, tick / 10) };
  }
  const a = view.toScreen(0, 0, 0);
  const u = view.toScreen(1, 0, 0);
  const v = view.toScreen(0, 1, 0);
  ctx.save();
  ctx.transform(u.sx - a.sx, u.sy - a.sy, v.sx - a.sx, v.sy - a.sy, a.sx, a.sy);
  ctx.fillStyle = 'rgba(28, 24, 50, 0.93)';
  ctx.fill(edgeCache.liquid, 'evenodd');
  ctx.strokeStyle = 'rgba(157, 140, 255, 0.4)';
  ctx.lineWidth = 0.026;
  ctx.stroke(edgeCache.contour);
  ctx.fillStyle = 'rgba(109, 94, 164, 0.36)';
  ctx.fill(edgeCache.drops);
  ctx.restore();
  measure('render.edge');
}

// ── участки песочницы (13.12): чужие — затемнены, у соседних — цена; щелчок покупает ──
function plotLayer(ctx, state, view) {
  if (!ecoOn(state)) return;
  const all = plots(state);
  const g = state.grid;
  const corner = (x, y) => view.toScreen(x, y, 0);
  const balance = tokens(state);
  const largeMap = state.level.id === 'free';
  ctx.save();
  for (const p of all) {
    if (p.owned) continue;
    const x0 = p.px * PLOT_W;
    const y0 = p.py * PLOT_H;
    const x1 = Math.min(g.w, x0 + PLOT_W);
    const y1 = Math.min(g.h, y0 + PLOT_H);
    const q = [corner(x0, y0), corner(x1, y0), corner(x1, y1), corner(x0, y1)];
    if (q.every((point) => point.sx < -80) || q.every((point) => point.sx > view.W + 80) ||
        q.every((point) => point.sy < -80) || q.every((point) => point.sy > view.H + 80)) continue;
    ctx.beginPath();
    ctx.moveTo(q[0].sx, q[0].sy);
    for (let i = 1; i < 4; i++) ctx.lineTo(q[i].sx, q[i].sy);
    ctx.closePath();
    const shade = largeMap ? (p.buyable ? 0.20 : 0.34) : (p.buyable ? 0.62 : 0.82);
    ctx.fillStyle = `rgba(6,5,12,${shade})`;
    ctx.fill();
    ctx.setLineDash([]);
    ctx.strokeStyle = p.buyable ? 'rgba(184,188,185,0.55)' : 'rgba(110,118,115,0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.setLineDash([]);
    if (p.buyable) {
      const c = view.toScreen((x0 + x1) / 2, (y0 + y1) / 2, 0);
      const can = balance >= p.price;
      ctx.font = `700 13px ${FONT}`;
      const text = `${p.price}`;
      const w = ctx.measureText(text).width + 34;
      ctx.fillStyle = can ? '#ffd36e' : 'rgba(20,18,30,0.9)';
      ctx.fillRect(c.sx - w / 2, c.sy - 12, w, 24);
      ctx.strokeStyle = '#ffd36e';
      ctx.strokeRect(c.sx - w / 2 + 0.5, c.sy - 11.5, w - 1, 23);
      const img = glyphImage(uiIcon('coins', 32), 'ui:coins');
      if (img) ctx.drawImage(img, c.sx - w / 2 + 7, c.sy - 8, 16, 16);
      ctx.fillStyle = can ? '#14111f' : '#ffd36e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, c.sx + 10, c.sy + 0.5);
    }
  }
  ctx.restore();
}

// ── фигурка кошки у склада (купленная на рынке) ──
let figImg = null;
function figurine(ctx, state, view) {
  if (!ecoOn(state) || !ecoOf(state).figurine || typeof Image === 'undefined') return;
  if (!figImg) { figImg = new Image(); figImg.src = 'src/assets/figurine.png'; }
  if (!figImg.complete || !figImg.naturalWidth) return;
  const g = state.grid;
  const i = g.tiles.findIndex((t) => t?.locked && t.type === 'storage');
  if (i < 0) return;
  const x = (i % g.w) + 1.6;
  const y = Math.floor(i / g.w) - 0.4;
  const p = view.toScreen(x, y, 0);
  const h = 120 * (view.scale || 1);
  const w = h * (figImg.naturalWidth / figImg.naturalHeight);
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy, w * 0.45, w * 0.18, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.drawImage(figImg, p.sx - w / 2, p.sy - h, w, h);
  ctx.restore();
}

// ── что лежит в клетке под курсором (13.12: «непонятно, какая руда где») ──
const DEPOSIT_NAME = { ore: 'Железная руда', cu: 'Медная руда', al: 'Бокситы', coalbed: 'Угольный пласт', river: 'Река', rock: 'Скала', dock: 'Пристань' };
const DEPOSIT_ITEM = { ore: 'ore', cu: 'cu_ore', al: 'bauxite', coalbed: 'coal', dock: 'coal' };
function depositLabel(ctx, state, view, O) {
  const h = state.hover;
  if (!h || state.paste) return;
  const g = state.grid;
  if (h.x < 0 || h.y < 0 || h.x >= g.w || h.y >= g.h) return;
  const ter = g.terrain[h.y * g.w + h.x];
  const tile = g.tiles[h.y * g.w + h.x];
  if (!DEPOSIT_NAME[ter] || (tile && tile.type !== 'hoist' && tile.type !== 'drill')) return;
  const p = view.toScreen(h.x + 0.5, h.y + 0.5, 0);
  const it = DEPOSIT_ITEM[ter];
  const img = it ? glyphImage(itemIcon(it, 32), `item:${it}`) : null;
  const richness = g.richness?.[h.y * g.w + h.x];
  const label = img && richness != null ? '×' + fmt(richness, '', 2) : DEPOSIT_NAME[ter];
  pill(ctx, p.sx, p.sy + 22 * (view.scale || 1), label, O, img);
}

export function draw(ctx, state, view) {
  lever = null;
  if (!state.level || !state.grid) return;
  const O = getTheme().overlay;
  const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  edgeBubbles(ctx, state, view, now);
  plotLayer(ctx, state, view);
  figurine(ctx, state, view);
  depositLabel(ctx, state, view, O);
  if (state.physicsView) physicsLayer(ctx, state, view, O);
  storageCounters(ctx, state, view, O);
  itemPortMarks(ctx, state, view);
  altLabels(ctx, state, view, O);
  statusMarks(ctx, state, view, (typeof performance !== 'undefined' ? performance.now() : 0) / 1000);
  if (state.physicsView) hoverLabel(ctx, state, view, O);
  const sel = state.selected;
  const tile = sel && getTile(state, sel.x, sel.y);
  if (tile) {
    if (state.physicsView) drawPorts(ctx, state, view, O, tile, sel.x, sel.y);
    const res = state.sim.tiles[key(sel.x, sel.y)];
    if (tile.type === 'crank') leverInset(ctx, state, view, O, tile, sel.x, sel.y, res);
    else if (tile.type === 'hoist') hoistInset(ctx, state, view, O, tile, sel.x, sel.y, res);
  }
}
