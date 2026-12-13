// Миникарта (TZ-A18 T3): левый низ, 180×120. Поле — тот же ромб, что на экране, вид сверху.
// Картинка поля перерисовывается раз в секунду или когда меняется сетка; рамка видимой области — каждый кадр.
// Щелчок и перетаскивание двигают камеру, колесо — зум. Клавиша N и настройка «Миникарта» прячут.
// Чистые функции (cellColor, project, unproject) — без DOM, тестируются в Node.
import { COMPONENTS } from '../components.js';
import { toWorld, toScreen } from '../render/iso.js';
import { zoomAt } from '../render/camera.js';

export const MM_W = 180;
export const MM_H = 120;
const PAD = 6;

const TERRAIN = { ground: '#1b1830', river: '#3b82f6', ore: '#6d4c8f', cu: '#b4643c', al: '#9aa3b5', coalbed: '#2a2a2e', rock: '#3a3550', dock: '#24304a' };
const CAT = { source: '#ff7a86', transmission: '#9d8cff', consumer: '#6ee7d8', logistics: '#ffd36e', storage: '#f4f1ff', power: '#ffd36e' };

/** Цвет клетки: деталь — по категории, иначе рельеф. */
export function cellColor(state, x, y) {
  const g = state.grid;
  const t = g.tiles[y * g.w + x];
  if (t) {
    const def = COMPONENTS[t.type];
    return CAT[def && def.category] || '#cfc8ff';
  }
  return TERRAIN[g.terrain[y * g.w + x]] || TERRAIN.ground;
}

/** Масштаб ромба: поле w×h клеток вписывается в миникарту. */
export function scaleOf(grid) {
  const k1 = (MM_W - 2 * PAD) / (grid.w + grid.h); // ширина ромба = (w + h)·k
  const k2 = (MM_H - 2 * PAD) / ((grid.w + grid.h) / 2);
  return Math.min(k1, k2);
}

/** Мир (клетки) → миникарта (px). */
export function project(grid, wx, wy) {
  const k = scaleOf(grid);
  const top = MM_H / 2 - ((grid.w + grid.h) / 4) * k;
  return { mx: MM_W / 2 + (wx - wy - (grid.w - grid.h) / 2) * k, my: top + ((wx + wy) / 2) * k };
}

/** Миникарта (px) → мир (клетки). */
export function unproject(grid, mx, my) {
  const k = scaleOf(grid);
  const top = MM_H / 2 - ((grid.w + grid.h) / 4) * k;
  const a = (mx - MM_W / 2) / k + (grid.w - grid.h) / 2; // wx − wy
  const b = ((my - top) / k) * 2; // wx + wy
  return { wx: (a + b) / 2, wy: (b - a) / 2 };
}

let root = null;
let cv = null;
let field = null;
let sig = '';
let lastDraw = 0;
let drag = false;

const visible = (state) => state.scene === 'level' && !!state.level && !(state.settings && state.settings.minimap === false) && !state.ui.workshop && !state.ui.dialog; // в диалоге — не поверх Кассандры

export function initMinimap(state) {
  if (typeof document === 'undefined') return;
  root = document.createElement('div');
  root.id = 'minimap';
  root.className = 'mm';
  root.style.display = 'none'; // показывает только сцена уровня
  root.dataset.tip = 'Миникарта [N]';
  cv = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  cv.width = MM_W * dpr;
  cv.height = MM_H * dpr;
  cv.style.width = `${MM_W}px`;
  cv.style.height = `${MM_H}px`;
  root.append(cv);
  document.body.append(root);
  field = document.createElement('canvas');
  field.width = cv.width;
  field.height = cv.height;
  const go = (e) => {
    const r = cv.getBoundingClientRect();
    const w = unproject(state.grid, e.clientX - r.left, e.clientY - r.top);
    state.camera.fly = null;
    state.camera.x = Math.max(0, Math.min(state.grid.w, w.wx));
    state.camera.y = Math.max(0, Math.min(state.grid.h, w.wy));
  };
  cv.addEventListener('pointerdown', (e) => { drag = true; cv.setPointerCapture(e.pointerId); go(e); e.stopPropagation(); });
  cv.addEventListener('pointermove', (e) => { if (drag) go(e); });
  cv.addEventListener('pointerup', () => { drag = false; });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomAt(state.camera, Math.exp(-e.deltaY * 0.0015), window.innerWidth / 2, window.innerHeight / 2, window.innerWidth, window.innerHeight);
  }, { passive: false });
}

/** Спрятать при выходе из уровня (меню, космодром). */
export function hideMinimap() {
  if (root) root.style.display = 'none';
}

/** N — спрятать/показать (это та же настройка, что в окне настроек). */
export function toggleMinimap(state) {
  state.settings.minimap = state.settings.minimap === false;
}

function drawField(state) {
  const g = state.grid;
  const dpr = cv.width / MM_W;
  const c = field.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, MM_W, MM_H);
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const p = [project(g, x, y), project(g, x + 1, y), project(g, x + 1, y + 1), project(g, x, y + 1)];
      c.beginPath();
      c.moveTo(p[0].mx, p[0].my);
      for (let i = 1; i < 4; i++) c.lineTo(p[i].mx, p[i].my);
      c.closePath();
      c.fillStyle = cellColor(state, x, y);
      c.fill();
      c.strokeStyle = c.fillStyle; // без щелей между клетками
      c.lineWidth = 0.6;
      c.stroke();
    }
  }
}

export function updateMinimap(state) {
  if (!root) return;
  const on = visible(state);
  root.style.display = on ? '' : 'none';
  if (!on) return;
  const g = state.grid;
  const now = performance.now();
  let n = 0;
  for (const t of g.tiles) if (t) n += t.type.length + (t.rot || 0);
  const s = `${state.level.id}:${g.w}x${g.h}:${n}`;
  if (s !== sig || now - lastDraw > 1000) {
    sig = s;
    lastDraw = now;
    drawField(state);
  }
  const dpr = cv.width / MM_W;
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  c.drawImage(field, 0, 0);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // рамка видимой области: четыре угла экрана на плоскости поля
  const W = window.innerWidth;
  const H = window.innerHeight;
  // всё поле и так на экране — рамка не нужна (иначе она рисуется по краям миникарты)
  const corners = [[0, 0], [g.w, 0], [g.w, g.h], [0, g.h]].map(([x, y]) => toScreen(x, y, 0, state.camera, W, H));
  if (corners.every((p) => p.sx >= 0 && p.sx <= W && p.sy >= 0 && p.sy <= H)) return;
  const pts = [[0, 0], [W, 0], [W, H], [0, H]].map(([sx, sy]) => {
    const w = toWorld(sx, sy, state.camera, W, H);
    return project(g, w.wx, w.wy);
  });
  c.save();
  c.beginPath();
  c.rect(0, 0, MM_W, MM_H);
  c.clip();
  c.beginPath();
  c.moveTo(pts[0].mx, pts[0].my);
  for (let i = 1; i < 4; i++) c.lineTo(pts[i].mx, pts[i].my);
  c.closePath();
  c.strokeStyle = 'rgba(244,241,255,0.85)';
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();
}
