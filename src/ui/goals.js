// Панель цели главы (TZ-A2). Владелец — TZ-A2.
import { fmt, fmtPerMin } from '../fmt.js';

/** Строки текущего значения, цели и таймера удержания. */
export function formatGoal(g) {
  const f = (x) => (g.item === 'parts' ? fmtPerMin(x, 'дет/мин') : fmt(x, 'кг/с'));
  return { current: f(g.current || 0), target: f(g.target), held: `${Math.floor(g.held || 0)} / ${g.hold} с` };
}

let root = null;
let els = null;
let builtFor = null;
let last = 0;
let lastBottom = -1;

export function initGoals() {
  if (typeof document === 'undefined') return;
  root = document.getElementById('goals');
}

function build(state) {
  root.innerHTML = '';
  const lv = state.level;
  const t = document.createElement('div');
  t.className = 'goal-chapter';
  t.textContent = lv.sandbox ? 'Свободный режим' : `Глава ${lv.index} · ${lv.title}`;
  const text = document.createElement('div');
  text.className = 'goal-text';
  text.textContent = lv.sandbox ? 'Песочница' : (lv.goal && lv.goal.text) || '';
  const bar = document.createElement('div');
  bar.className = 'goal-bar';
  const fill = document.createElement('div');
  fill.className = 'goal-fill';
  bar.append(fill);
  // Иерархия (docs/DESIGN.md §2.4): крупно — сколько есть сейчас, мелко — цель и таймер.
  const nums = document.createElement('div');
  nums.className = 'goal-nums';
  const value = document.createElement('span');
  value.className = 'goal-value';
  const unit = document.createElement('span');
  unit.className = 'goal-unit';
  const target = document.createElement('span');
  target.className = 'goal-target';
  nums.append(value, unit, target);
  const held = document.createElement('div');
  held.className = 'goal-held';
  if (lv.sandbox) {
    // целей нет — вместо прогресса подсказка по инструментам
    const hint = document.createElement('div');
    hint.className = 'goal-held';
    hint.textContent = 'Ctrl+Z — отменить, Shift и мышь — выделить, Ctrl+C и Ctrl+V — копировать, B — чертежи, T — статистика';
    root.append(t, text, hint);
  } else root.append(t, text, nums, bar, held);
  els = { fill, nums, value, unit, target, held, prev: {} };
  builtFor = lv;
}

export function updateGoals(state) {
  if (!root || !state.level) return;
  if (builtFor !== state.level) build(state);
  const now = performance.now();
  if (now - last < 100) return;
  last = now;
  const g = state.goals[0];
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
  const sc = `${r.toFixed(3)} 1`;
  if (els.prev.sc !== sc) {
    els.prev.sc = sc;
    els.fill.style.scale = sc; // полоса едет transform-ом, не шириной
  }
  els.fill.classList.toggle('done', (g.ratio || 0) >= 1);
  const cut = f.current.indexOf('\u00a0');
  set(els.value, 'v', cut > 0 ? f.current.slice(0, cut) : f.current);
  set(els.unit, 'u', cut > 0 ? f.current.slice(cut + 1) : '');
  set(els.target, 't', `цель ${f.target}`);
  // Нижняя кромка панели цели — для колонки уведомлений под ней.
  const bottom = Math.round(root.getBoundingClientRect().bottom);
  if (bottom !== lastBottom) {
    lastBottom = bottom;
    document.documentElement.style.setProperty('--goals-bottom', `${bottom}px`);
  }
  set(els.held, 'h', g.done ? 'Цель выполнена' : (g.ratio || 0) >= 1 ? `Держится ${f.held}` : `Нужно продержать ${g.hold} с`);
}
