// Титульный экран и выбор глав (TZ-A4 T2). Владелец — TZ-A4.
// Фон — шестерни в зацеплении (скорости по z₁/z₂), дуга планеты и спутник: меню тоже «по физике».
import { drawField } from '../render/field.js';
import { setScene } from './sceneManager.js';
import { LEVELS } from '../levels/levels.js';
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
  btn('Главы', view === 'chapters' ? 'on' : '', () => { view = view === 'chapters' ? 'main' : 'chapters'; build(state); });
  const sb = btn('Песочница', '', () => setScene(state, 'level', 'sandbox'));
  if (!isUnlocked(state.progress, 'sandbox', order, unlockAll())) {
    sb.disabled = true;
    sb.title = 'Откроется после главы 1';
  }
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
    about.append(table, el('p', 'menu-authors', 'Команда: ____'));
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
  wrap.append(vol);
  root.append(wrap);
}

export function enter(state) {
  if (!urlHandled) {
    urlHandled = true;
    const id = params().get('level');
    if (id) {
      go(state, id);
      return;
    }
  }
  if (typeof document === 'undefined') return;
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

/** Фон: пара шестерён в зацеплении, дуга планеты, спутник на орбите. */
export function draw(ctx, state) {
  syncTheme(state);
  const th = getTheme();
  const scale = (ctx.getTransform && ctx.getTransform().a) || 1;
  const W = ctx.canvas.width / scale;
  const H = ctx.canvas.height / scale;
  const E = th.energy || [th.ui.muted, th.ui.muted, th.ui.muted, th.ui.text, th.ui.text, th.ui.text, th.ui.text];
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);
  // планета и орбита
  const R = Math.max(W, H) * 1.1;
  ctx.beginPath();
  ctx.arc(W * 0.5, H + R * 0.86, R, 0, Math.PI * 2);
  ctx.fillStyle = th.ground && th.ground.top ? th.ground.top : '#1b315e';
  ctx.fill();
  ctx.strokeStyle = E[3];
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H + R * 0.86, R * 1.08, R * 1.02, 0, Math.PI * 1.1, Math.PI * 1.9);
  ctx.strokeStyle = E[1];
  ctx.setLineDash([2, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  const a = Math.PI * 1.15 + ((t * 0.05) % 0.7);
  ctx.beginPath();
  ctx.arc(W * 0.5 + Math.cos(a) * R * 1.08, H + R * 0.86 + Math.sin(a) * R * 1.02, 5, 0, Math.PI * 2);
  ctx.fillStyle = E[6];
  ctx.fill();
  // шестерни: ω₂ = −ω₁·z₁/z₂ (зацепление)
  const gears = [
    { x: W * 0.72, y: H * 0.38, z: 24, w: 0.35 },
    { x: 0, y: 0, z: 12, w: 0 },
    { x: 0, y: 0, z: 36, w: 0 },
  ];
  const m = Math.min(W, H) * 0.0085; // модуль: r = m·z/2
  gears[1].x = gears[0].x + (m * (gears[0].z + gears[1].z)) / 2;
  gears[1].y = gears[0].y;
  gears[1].w = (-gears[0].w * gears[0].z) / gears[1].z;
  const ang = Math.PI * 0.62;
  const d2 = (m * (gears[0].z + gears[2].z)) / 2;
  gears[2].x = gears[0].x + Math.cos(ang) * d2;
  gears[2].y = gears[0].y + Math.sin(ang) * d2;
  gears[2].w = (-gears[0].w * gears[0].z) / gears[2].z;
  // поле энергии вокруг шестерён (TZ-A11): центр и зубчатый венец — источники, полосы сливаются
  if (th.modelSet === 'opart') {
    const src = [];
    gears.forEach((g, i) => {
      const r = (m * g.z) / 2;
      const ph = t * g.w;
      src.push({ x: g.x, y: g.y, r: r * 1.9, s: 1.3, pink: 0, ph: i * 0.3 });
      for (let k = 0; k < 10; k++) {
        const q = ph + (k / 10) * Math.PI * 2;
        src.push({ x: g.x + Math.cos(q) * r, y: g.y + Math.sin(q) * r, r: r * 0.55, s: 0.55, pink: 0, ph: k / 10 });
      }
    });
    drawField(ctx, { W, H, scale: 1, toScreen: (x, y) => ({ sx: x, sy: y }) }, src,
      { ramp: [E[1], E[2], E[3], E[4], E[5], E[6]], pink: [th.accent, th.accent, th.accent] }, { time: t, res: 0.5, axis: [1, 1] });
  }
  gears.forEach((g, i) => {
    const r = (m * g.z) / 2;
    const ph = t * g.w + (i === 1 ? Math.PI / g.z : 0);
    // тёмная фигура в три ступени (как детали в мире) поверх светящегося поля
    if (th.figure) {
      for (const [k, c] of [[1, th.figure[1]], [0.66, E[0]], [0.33, E[2]]]) {
        ctx.beginPath();
        ctx.arc(g.x, g.y, r * 0.92 * k, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
      }
    }
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = th.figure ? E[6] : E[[5, 6, 3][i]];
    ctx.beginPath();
    ctx.arc(g.x, g.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (let k = 0; k < g.z; k++) {
      const q = ph + (k / g.z) * Math.PI * 2;
      ctx.moveTo(g.x + Math.cos(q) * r * 0.88, g.y + Math.sin(q) * r * 0.88);
      ctx.lineTo(g.x + Math.cos(q) * r * 1.06, g.y + Math.sin(q) * r * 1.06);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(g.x, g.y, r * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = E[[6, 6, 4][i]];
    ctx.fill();
  });
  if (th.grain) paintGrain(ctx, W, H, th.grain);
}
