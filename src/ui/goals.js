// Панель цели главы (TZ-A2). Владелец — TZ-A2.
import { fmt, fmtPerMin } from '../fmt.js';

/** Строки текущего значения, цели и таймера удержания. */
export function formatGoal(g) {
  const f = (x) => (g.item === 'parts' ? fmtPerMin(x, 'дет/мин') : g.unit === 'г/мин' ? fmt(x * 60000, 'г/мин') : fmt(x, 'кг/с'));
  return { current: f(g.current || 0), target: f(g.target), held: `${Math.floor(g.held || 0)} / ${g.hold} с` };
}

let root = null;
let els = null;
let builtFor = null;
let last = 0;
let lastBottom = -1;
let lineEls = null;

export function initGoals(state) {
  if (typeof document === 'undefined') return;
  root = document.getElementById('goals');
  // TZ-A14: в покое — одна строка; щелчок раскрывает подробности (docs/UI.md §2)
  root.addEventListener('click', () => {
    if (!state) return;
    state.ui.goalsOpen = !state.ui.goalsOpen;
    state.events.push({ type: 'ui_click' });
  });
}

/** Свёрнутая строка: маленькое кольцо, имя главы, число. */
function buildLine(state, mk) {
  const lv = state.level;
  const line = mk('div', 'goal-line');
  const ring = mk('div', 'goal-line-ring');
  const name = mk('div', 'goal-line-name', lv.sandbox ? 'Песочница' : lv.title);
  const val = mk('div', 'goal-line-value', '');
  const chev = mk('i', 'goal-line-chev');
  line.append(ring, name, val, chev);
  return { line, ring, val };
}

// Виджет цели (TZ-A11): как виджет «Активность» iOS — кольцо прогресса слева, крупное число справа,
// снизу — линейка с рисками, как шкала постера PHASE: цель на 2/3, бегунок — текущее значение.
const RULER_MAX = 1.5; // шкала до 150 % цели
function build(state) {
  root.innerHTML = '';
  const lv = state.level;
  const mk = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const t = mk('div', 'goal-chapter', lv.sandbox ? 'Свободный режим' : `Глава ${lv.index}. ${lv.title}`);
  const text = mk('div', 'goal-text', lv.sandbox ? 'Песочница' : (lv.goal && lv.goal.text) || '');
  const ln = buildLine(state, mk);
  lineEls = ln;
  if (lv.sandbox) {
    // целей нет — вместо прогресса подсказка по инструментам
    const keys = mk('div', 'goal-keys');
    for (const [k, what] of [['Ctrl Z', 'отменить'], ['Shift + мышь', 'выделить'], ['Ctrl C, Ctrl V', 'копировать'], ['B', 'чертежи'], ['T', 'статистика']]) {
      keys.append(mk('kbd', null, k), mk('span', null, what));
    }
    const more = mk('div', 'goal-more');
    more.append(t, text, keys);
    root.append(ln.line, more);
    ln.val.textContent = '';
    els = null;
    builtFor = lv;
    return;
  }
  const ring = mk('div', 'goal-ring');
  const pct = mk('div', 'goal-pct');
  ring.append(pct);
  const nums = mk('div', 'goal-nums');
  const value = mk('span', 'goal-value');
  const unit = mk('span', 'goal-unit');
  nums.append(value, unit);
  const target = mk('div', 'goal-target');
  const main = mk('div', 'goal-main');
  main.append(t, text, nums, target);
  const body = mk('div', 'goal-body');
  body.append(ring, main);
  // линейка: 31 риска, каждая 5-я длиннее; метка цели и бегунок
  const ruler = mk('div', 'goal-ruler');
  for (let i = 0; i <= 30; i++) {
    const k = mk('i', i % 5 === 0 ? 'tick major' : 'tick');
    k.style.left = `${(i / 30) * 100}%`;
    ruler.append(k);
  }
  const goalMark = mk('span', 'goal-mark');
  goalMark.style.left = `${(1 / RULER_MAX) * 100}%`;
  ruler.append(goalMark, mk('span', 'goal-mark-label', 'цель'));
  ruler.lastChild.style.left = `${(1 / RULER_MAX) * 100}%`;
  const runner = mk('div', 'goal-runner');
  runner.append(mk('span', 'goal-runner-dot'));
  ruler.append(runner);
  const held = mk('div', 'goal-held');
  // совместимость: старая полоса остаётся невидимой (тесты и другие модули её не трогают)
  const fill = mk('div', 'goal-fill');
  const more = mk('div', 'goal-more');
  more.append(body, ruler, held);
  root.append(ln.line, more);
  els = { fill, ring, pct, runner, nums, value, unit, target, held, prev: {} };
  builtFor = lv;
}

export function updateGoals(state) {
  if (!root || !state.level) return;
  if (builtFor !== state.level) build(state);
  root.classList.toggle('collapsed', !state.ui.goalsOpen);
  const now = performance.now();
  if (now - last < 100) return;
  last = now;
  const g = state.goals[0];
  // Нижняя кромка панели цели — для колонки уведомлений под ней.
  const bottom = Math.round(root.getBoundingClientRect().bottom);
  if (bottom !== lastBottom) {
    lastBottom = bottom;
    document.documentElement.style.setProperty('--goals-bottom', `${bottom}px`);
  }
  if (!els) return;
  if (!g) {
    els.fill.style.scale = '0 1';
    els.value.textContent = '';
    els.unit.textContent = '';
    els.target.textContent = '';
    els.held.textContent = '';
    return;
  }
  const f = formatGoal(g);
  const r = Math.max(0, Math.min(1, g.ratio || 0));
  // DOM трогаем только при изменении значения (TZ-A9/A10)
  const set = (el, key, v) => {
    if (els.prev[key] !== v) {
      els.prev[key] = v;
      el.textContent = v;
    }
  };
  const deg = `${(r * 360).toFixed(1)}deg`;
  // настоящее отношение «сейчас / цель» (ratio решателя обрезан на 1)
  const q = g.target > 0 ? (g.current || 0) / g.target : g.ratio || 0;
  const tr = `${((Math.min(RULER_MAX, q) / RULER_MAX) * 100).toFixed(2)}% 0`;
  if (els.prev.deg !== deg || els.prev.tr !== tr) {
    els.prev.deg = deg;
    els.prev.tr = tr;
    els.ring.style.setProperty('--deg', deg);
    // бегунок линейки едет transform-ом: ширина обёртки = ширине линейки
    els.runner.style.translate = tr;
  }
  els.ring.classList.toggle('done', !!g.done);
  set(els.pct, 'p', `${Math.round(Math.min(9.99, q) * 100)}%`);
  const cut = f.current.indexOf('\u00a0');
  set(els.value, 'v', cut > 0 ? f.current.slice(0, cut) : f.current);
  set(els.unit, 'u', cut > 0 ? f.current.slice(cut + 1) : '');
  set(els.target, 't', `цель ${f.target}`);
  if (lineEls) {
    lineEls.ring.style.setProperty('--deg', deg);
    lineEls.ring.classList.toggle('done', !!g.done);
    set(lineEls.val, 'lv', g.done ? 'выполнено' : f.current);
  }
  set(els.held, 'h', g.done ? 'Цель выполнена' : (g.ratio || 0) >= 1 ? `Держится ${f.held}` : `Нужно продержать ${g.hold} с`);
}
