// Титульный экран и выбор глав (TZ-A4 T2). Владелец — TZ-A4.
// Фон — шестерни в зацеплении (скорости по z₁/z₂), планета с орбитой и линии тока потенциального
// обтекания вокруг них (TZ-A11, постер PHASE): меню тоже «по физике».
import { lastFreeSeed, parseSeed } from '../sandboxSave.js';
import { LANGUAGES } from '../i18n.js';
import { switchLang } from '../ui/settings.js';
import { creditGroups } from '../credits.js';
import { streamSegments, gearOutline } from '../render/menuArt.js';
import * as post from '../render/post.js';
import { setScene } from './sceneManager.js';
import { getLevel, LEVELS } from '../levels/levels.js';
import { loadProgress, saveProgress, isUnlocked, levelOrder } from '../save.js';
import { getTheme } from '../render/theme.js';
import { paintGrain } from '../render/grain.js';
import { syncTheme } from '../render/renderer.js';
import { setVolume } from '../audio/audio.js';

let urlHandled = false;
let root = null;
let view = 'main';
let t = 0;

function params() {
  try {
    return new URLSearchParams(globalThis.location ? location.search : '');
  } catch {
    return new URLSearchParams('');
  }
}

const unlockAll = () => params().get('unlockall') === '1';

/** Проверенный идентификатор уровня из ссылки, либо null для меню. */
export function linkedLevel(query) {
  if (query.get('demo') === '1') return 'lab-mine';
  const id = query.get('level');
  return id === 'rocket' || getLevel(id) ? id : null;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function go(state, id) {
  if (id === 'rocket') setScene(state, 'rocket');
  else setScene(state, 'level', id);
}

/** Первая открытая и не пройденная глава (или последняя открытая). */
function nextChapter(state, order) {
  const done = state.progress.completed;
  const playable = order.filter((id) => id === 'rocket' || LEVELS.find((l) => l && l.id === id));
  for (const id of playable) if (!done.includes(id) && isUnlocked(state.progress, id, order, unlockAll())) return id;
  return playable[0];
}

function cardFor(state, order, id, num, title, sub, ready) {
  const done = state.progress.completed.includes(id);
  const open = ready && isUnlocked(state.progress, id, order, unlockAll());
  const card = el('button', `menu-card${open ? '' : ' locked'}${done ? ' done' : ''}`);
  card.append(el('div', 'menu-card-num', num), el('div', 'menu-card-title', title), el('div', 'menu-card-sub', sub));
  card.append(el('div', 'menu-card-state', !ready ? 'скоро' : done ? 'пройдена' : open ? 'открыта' : 'закрыта'));
  card.disabled = !open;
  card.addEventListener('click', () => go(state, id));
  return card;
}

function build(state) {
  const order = levelOrder(LEVELS);
  root.innerHTML = '';
  const wrap = el('div', 'menu-wrap');
  wrap.append(el('h1', 'menu-title', 'Phactorical'), el('div', 'menu-sub', 'от рычага до орбиты'));
  const acts = el('div', 'menu-actions');
  const btn = (label, cls, fn) => {
    const b = el('button', `menu-btn ${cls || ''}`, label);
    b.addEventListener('click', fn);
    acts.append(b);
    return b;
  };
  btn('Играть', 'primary', () => go(state, nextChapter(state, order)));
  btn('Лаборатория', '', () => go(state, 'lab-mine')); // опыты Codex: ворот и редуктор
  btn('Главы', view === 'chapters' ? 'on' : '', () => { view = view === 'chapters' ? 'main' : 'chapters'; build(state); });
  btn('Песочница', view === 'sandbox' ? 'on' : '', () => { view = view === 'sandbox' ? 'main' : 'sandbox'; build(state); });
  btn('Об игре', view === 'about' ? 'on' : '', () => { view = view === 'about' ? 'main' : 'about'; build(state); });
  wrap.append(acts);

  if (view === 'chapters') {
    const grid = el('div', 'menu-cards');
    LEVELS.forEach((l, i) => {
      const id = l ? l.id : `ch${i + 1}`;
      grid.append(cardFor(state, order, id, `Глава ${i + 1}`, l ? l.title : 'Пар', l ? l.subtitle : 'Тепловой двигатель', !!l));
    });
    grid.append(cardFor(state, order, 'rocket', 'Финал', 'Космодром', 'Уравнение Циолковского', true));
    wrap.append(grid);
  } else if (view === 'sandbox') {
    const worlds = el('div', 'menu-actions');
    const world = (label, id, seed) => {
      const button = el('button', 'menu-btn', label);
      button.addEventListener('click', () => setScene(state, 'level', { id, seed }));
      worlds.append(button);
    };
    const seed = lastFreeSeed();
    world('Классическая карта', 'sandbox');
    world(seed == null ? 'Свободная игра' : 'Продолжить', 'free', seed);
    if (seed != null) world('Новая карта', 'free', (Math.random() * 0x100000000) >>> 0);
    world('Полигон', 'polygon');
    wrap.append(worlds);
  } else if (view === 'about') {
    const about = el('div', 'menu-about');
    about.append(
      el('p', null, 'Фабрика, в которой каждый станок работает по настоящим формулам механики и термодинамики. Ты собираешь машины из рычагов, валов, шестерён и пара, а игра честно считает моменты, мощности и КПД.'),
      el('p', null, 'Физика здесь — главная механика: цель главы берётся только правильной физикой. И это учебник, в который можно играть: каждая формула открывается в тот момент, когда она тебе нужна, с живыми числами твоего завода.'),
    );
    const keys = [
      ['Поставить / выбрать', 'ЛКМ, 1–9'], ['Повернуть', 'R'], ['Удалить', 'ПКМ, Delete'], ['Камера', 'WASD, колесо'],
      ['Физика: векторы и потоки', 'F'], ['Свечение', 'L'], ['Пауза', 'Пробел'],
      ['Отменить / повторить', 'Ctrl+Z / Ctrl+Y'], ['Выделить, копировать, вставить', 'Shift + мышь, Ctrl+C, Ctrl+V'], ['Чертежи, статистика', 'B, T'],
    ];
    const table = el('div', 'menu-keys');
    for (const [a, b] of keys) table.append(el('div', 'menu-key-a', a), el('div', 'menu-key-b', b));
    // авторы: группа — заголовок, под ним строки (14.12: без тесной таблицы)
    const credits = el('div', 'menu-credits');
    for (const [head, rows] of creditGroups()) {
      const g = el('div', 'mc-group');
      const list = el('div', 'mc-rows');
      for (const r of rows) list.append(el('div', 'mc-row', r));
      g.append(el('div', 'mc-head', head), list);
      credits.append(g);
    }
    about.append(table, el('p', 'menu-authors', 'Авторы'), credits);
    wrap.append(about);
  }

  const vol = el('label', 'menu-vol', 'Громкость');
  const r = el('input');
  r.type = 'range';
  r.min = 0;
  r.max = 1;
  r.step = 0.05;
  r.value = state.settings.volume ?? 0.8;
  r.addEventListener('input', () => {
    state.settings.volume = Number(r.value);
    state.progress.volume = Number(r.value);
    if (setVolume) setVolume(Number(r.value));
    saveProgress(state.progress);
  });
  vol.append(r);
  // TZ-A24: язык — сразу в меню, без похода в настройки
  const languages = el('span', 'menu-languages');
  for (const [id, label] of LANGUAGES) {
    const button = el('button', 'menu-lang', label);
    button.setAttribute('translate', 'no');
    button.setAttribute('aria-pressed', String(state.settings.lang === id));
    button.addEventListener('click', () => switchLang(state, id));
    languages.append(button);
  }
  vol.append(languages);
  wrap.append(vol);
  root.append(wrap);
}

export function enter(state) {
  if (!urlHandled) {
    urlHandled = true;
    const id = linkedLevel(params());
    if (id) {
      if (id === 'free') setScene(state, 'level', { id, seed: parseSeed(params().get('seed')) });
      else go(state, id);
      return;
    }
  }
  if (typeof document === 'undefined') return;
  syncTheme(state);
  state.progress = state.progress && state.progress.completed ? state.progress : loadProgress();
  // интерфейс уровня в меню не нужен
  for (const id of ['hud', 'goals', 'inspector', 'palette', 'toasts', 'blueprints', 'stats']) {
    const e = document.getElementById(id);
    if (e) e.style.display = 'none';
  }
  root = document.getElementById('menu');
  root.style.display = 'block';
  view = 'main';
  build(state);
}

export function exit() {
  if (root) {
    root.style.display = 'none';
    root.innerHTML = '';
  }
}

export function update(state, dt) {
  t += dt;
}

/** Слой линий тока кэшируется по размеру экрана: геометрия обтекания не меняется. */
let flow = null;
function flowLayer(W, H, cyl, color) {
  const key = `${W}x${H}`;
  if (flow && flow.key === key) return flow;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');
  const seg = streamSegments(W, H, cyl, { step: 4, dc: 11, c0: -33 });
  c.strokeStyle = color;
  c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i < seg.length; i += 4) {
    c.moveTo(seg[i], seg[i + 1]);
    c.lineTo(seg[i + 2], seg[i + 3]);
  }
  c.stroke();
  // слева линии уходят в ноль — там текст
  c.globalCompositeOperation = 'destination-in';
  const g = c.createLinearGradient(W * 0.34, 0, W * 0.56, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const tmp = document.createElement('canvas');
  tmp.width = W;
  tmp.height = H;
  flow = { key, cv, tmp };
  return flow;
}

function strokePoly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.stroke();
}

const LAV = '#a99bff';
const IRIS = ['#ff7a90', '#b28bff', '#6ee7d8'];

/**
 * Фон в духе постера PHASE: шестерни-чертёж в зацеплении (ω₂ = −ω₁·z₁/z₂), каркасная планета
 * с орбитой, линии тока обтекают их, линейка глав внизу показывает путь «от рычага до орбиты».
 */
export function draw(ctx, state) {
  syncTheme(state);
  const th = getTheme();
  const scale = (ctx.getTransform && ctx.getTransform().a) || 1;
  const W = ctx.canvas.width / scale;
  const H = ctx.canvas.height / scale;
  const opart = th.modelSet === 'opart';
  const E = th.energy || [th.ui.muted, th.ui.muted, th.ui.muted, th.ui.text, th.ui.text, th.ui.text, th.ui.text];
  const line = opart ? LAV : E[3];
  ctx.fillStyle = opart ? '#050407' : th.bg;
  ctx.fillRect(0, 0, W, H);
  // шестерни: модуль общий, межосевое = m·(z₁ + z₂)/2
  const m = Math.min(W, H) * 0.0078;
  const gears = [
    { x: W * 0.66, y: H * 0.42, z: 32, w: 0.22 },
    { x: 0, y: 0, z: 14, w: 0 },
    { x: 0, y: 0, z: 22, w: 0 },
  ];
  const link = (i, j, ang) => {
    const d = (m * (gears[i].z + gears[j].z)) / 2;
    gears[j].x = gears[i].x + Math.cos(ang) * d;
    gears[j].y = gears[i].y + Math.sin(ang) * d;
    gears[j].w = (-gears[i].w * gears[i].z) / gears[j].z;
  };
  link(0, 1, -0.32);
  link(0, 2, Math.PI * 0.7);
  // фаза малых колёс: зуб входит во впадину (половина шага на линии центров)
  const phaseOf = (i, ang) => (i === 0 ? t * gears[0].w : t * gears[i].w + ang + Math.PI + Math.PI / gears[i].z - (gears[0].z / gears[i].z) * (ang - t * gears[0].w));
  const P = { x: W * 0.87, y: H * 0.76, R: Math.min(W, H) * 0.085 };
  const cyl = gears.map((g) => ({ x: g.x, y: g.y, R: (m * g.z) / 2 + m * 2.2 })).concat([{ x: P.x, y: P.y, R: P.R * 1.25 }]);

  if (typeof document !== 'undefined') {
    const f = flowLayer(Math.round(W), Math.round(H), cyl, line);
    ctx.globalAlpha = 0.2;
    ctx.drawImage(f.cv, 0, 0, W, H);
    // переливчатая полоса по линиям: три ступени (коралл → лаванда → мята), проходит экран за ~18 с
    const c = f.tmp.getContext('2d');
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, W, H);
    c.drawImage(f.cv, 0, 0);
    c.globalCompositeOperation = 'source-in';
    const bx = (((t * 0.055) % 1.5) - 0.25) * W;
    const bw = W * 0.06;
    const g = c.createLinearGradient(bx - 2 * bw, 0, bx + 2 * bw, 0);
    const stops = [[0, 'rgba(0,0,0,0)'], [0.25, IRIS[0]], [0.5, IRIS[1]], [0.75, IRIS[2]], [1, 'rgba(0,0,0,0)']];
    for (let i = 0; i < stops.length - 1; i++) {
      g.addColorStop(stops[i][0], stops[i][1]);
      g.addColorStop(Math.min(1, stops[i + 1][0] - 0.0001), stops[i][1]);
    }
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.75;
    ctx.drawImage(f.tmp, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // шестерни — чертёж: контур зубьев, делительная окружность пунктиром, ступица
  gears.forEach((g, i) => {
    const r = (m * g.z) / 2;
    const ang = i === 1 ? -0.32 : Math.PI * 0.7;
    const ph = phaseOf(i, ang);
    ctx.fillStyle = opart ? '#050407' : th.bg;
    ctx.beginPath();
    ctx.arc(g.x, g.y, r + m, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.2;
    ctx.lineJoin = 'round';
    strokePoly(ctx, gearOutline(g.x, g.y, g.z, m, ph));
    ctx.globalAlpha = 0.45;
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.arc(g.x, g.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // спицы: показывают вращение
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const q = ph + (k / 6) * Math.PI * 2;
      ctx.moveTo(g.x + Math.cos(q) * r * 0.3, g.y + Math.sin(q) * r * 0.3);
      ctx.lineTo(g.x + Math.cos(q) * (r - 2.2 * m), g.y + Math.sin(q) * (r - 2.2 * m));
    }
    ctx.globalAlpha = 0.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
    // ступица: три ступени переливчатого цвета, большая — со штриховкой, как диски постера Nebula
    const hub = r * (i === 0 ? 0.3 : 0.26);
    IRIS.forEach((col, k) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(g.x, g.y, hub * (1 - k * 0.3), 0, Math.PI * 2);
      ctx.fill();
    });
    if (i === 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(g.x, g.y, hub, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#050407';
      for (let y = g.y - hub; y < g.y + hub; y += 4) ctx.fillRect(g.x - hub, y + 2.6, hub * 2, 1.4);
      ctx.restore();
    }
    ctx.fillStyle = '#050407';
    ctx.beginPath();
    ctx.arc(g.x, g.y, hub * 0.22, 0, Math.PI * 2);
    ctx.fill();
  });
  // перекрестие на большой шестерне
  const G = gears[0];
  const L = ((m * G.z) / 2 + m) * 1.3;
  ctx.strokeStyle = line;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(G.x - L, G.y);
  ctx.lineTo(G.x - L * 0.82, G.y);
  ctx.moveTo(G.x + L * 0.82, G.y);
  ctx.lineTo(G.x + L, G.y);
  ctx.moveTo(G.x, G.y - L);
  ctx.lineTo(G.x, G.y - L * 0.82);
  ctx.moveTo(G.x, G.y + L * 0.82);
  ctx.lineTo(G.x, G.y + L);
  ctx.stroke();
  ctx.setLineDash([1, 6]);
  ctx.beginPath();
  ctx.arc(G.x, G.y, L * 0.9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // каркасная планета: параллели и медленно вращающиеся меридианы
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.fillStyle = opart ? '#050407' : th.bg;
  ctx.beginPath();
  ctx.arc(P.x, P.y, P.R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  for (let k = -3; k <= 3; k++) {
    const y = (P.R * k) / 4;
    const hw = Math.sqrt(P.R * P.R - y * y);
    ctx.beginPath();
    ctx.ellipse(P.x, P.y + y, hw, hw * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let k = 0; k < 6; k++) {
    const q = ((k / 6) * Math.PI + t * 0.12) % Math.PI;
    ctx.beginPath();
    ctx.ellipse(P.x, P.y, Math.abs(Math.cos(q)) * P.R + 0.01, P.R, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // орбита и спутник (коралловый — единственный тёплый акцент)
  const ox = P.R * 1.9;
  const oy = P.R * 0.55;
  ctx.save();
  ctx.translate(P.x, P.y);
  ctx.rotate(-0.28);
  ctx.setLineDash([3, 5]);
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.ellipse(0, 0, ox, oy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  const sa = t * 0.35;
  ctx.fillStyle = '#ff7a86';
  ctx.beginPath();
  ctx.arc(Math.cos(sa) * ox, Math.sin(sa) * oy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // линейка глав: путь «от рычага до орбиты»; пройденное — коралловым, следующая глава — ромб
  const order = levelOrder(LEVELS);
  const names = LEVELS.map((l, i) => (l ? l.title : `Глава ${i + 1}`)).concat(['Орбита']);
  const done = state.progress && state.progress.completed ? order.filter((id) => state.progress.completed.includes(id)).length : 0;
  const x0 = W * 0.08;
  const x1 = W * 0.92;
  const y0 = H - 58;
  const n = names.length - 1;
  const step = (x1 - x0) / (n * 8);
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  for (let k = 0; k <= n * 8; k++) {
    const x = Math.round(x0 + k * step) + 0.5;
    const h = k % 8 === 0 ? 10 : k % 4 === 0 ? 6 : 3;
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y0 - h);
  }
  ctx.moveTo(x0, y0 + 0.5);
  ctx.lineTo(x1, y0 + 0.5);
  ctx.stroke();
  ctx.globalAlpha = 1;
  const cur = Math.min(n, done);
  if (cur > 0) {
    ctx.strokeStyle = '#ff7a86';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 0.5);
    ctx.lineTo(x0 + cur * 8 * step, y0 + 0.5);
    ctx.stroke();
  }
  const cx = x0 + cur * 8 * step;
  ctx.fillStyle = '#ff7a86';
  ctx.save();
  ctx.translate(cx, y0 + 0.5);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-3.5, -3.5, 7, 7);
  ctx.restore();
  ctx.font = '500 11px -apple-system, "SF Pro Text", "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  names.forEach((name, i) => {
    const x = x0 + i * 8 * step;
    ctx.textAlign = i === 0 ? 'left' : i === n ? 'right' : 'center';
    ctx.fillStyle = i <= cur ? '#ff9aa5' : 'rgba(235,235,245,0.4)';
    ctx.fillText(name, x, y0 + 12);
    ctx.fillStyle = 'rgba(169,155,255,0.75)';
    ctx.fillText(String(i + 1).padStart(2, '0'), x, y0 - 26);
  });
  // шейдер света: свечение ступиц и спутника, виньетка (зерно — после, чтобы не размывалось)
  if (opart) post.apply(ctx, { strength: 0.35, threshold: 0.82, vignette: 0.32, ca: 0.003 });
  if (th.grain) paintGrain(ctx, W, H, th.grain * 0.6);
}
