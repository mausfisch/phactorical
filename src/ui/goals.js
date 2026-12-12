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
  // «Оп-арт»: прогресс — 12 точек, загорающихся ступенями E0→E6 (TZ-A7 §2.12)
  const dotsEl = document.createElement('div');
  dotsEl.className = 'goal-dots';
  const dots = [];
  for (let i = 0; i < 12; i++) {
    const d = document.createElement('span');
    d.style.setProperty('--c', `var(--e${Math.round((i / 11) * 6)})`);
    dotsEl.append(d);
    dots.push(d);
  }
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
    hint.textContent = 'Ctrl+Z отмена, Shift + мышь выделение, Ctrl+C / Ctrl+V копия, B чертежи, T статистика';
    root.append(t, text, hint);
  } else root.append(t, text, nums, bar, dotsEl, held);
  els = { fill, nums, value, unit, target, held, dots };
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
    els.fill.style.width = '0%';
    els.value.textContent = '';
    els.unit.textContent = '';
    els.target.textContent = '';
    els.held.textContent = '';
    return;
  }
  const f = formatGoal(g);
  const r = Math.max(0, Math.min(1, g.ratio || 0));
  els.fill.style.width = `${(r * 100).toFixed(1)}%`;
  const lit = Math.round(r * 12);
  els.dots.forEach((d, i) => d.classList.toggle('on', i < lit));
  els.fill.classList.toggle('done', (g.ratio || 0) >= 1);
  const cut = f.current.indexOf('\u00a0');
  els.value.textContent = cut > 0 ? f.current.slice(0, cut) : f.current;
  els.unit.textContent = cut > 0 ? f.current.slice(cut + 1) : '';
  els.target.textContent = `цель ${f.target}`;
  // Нижняя кромка панели цели — для колонки уведомлений под ней.
  const bottom = Math.round(root.getBoundingClientRect().bottom);
  if (bottom !== lastBottom) {
    lastBottom = bottom;
    document.documentElement.style.setProperty('--goals-bottom', `${bottom}px`);
  }
  els.held.textContent = g.done ? 'Цель выполнена ✓' : `держится ${f.held}`;
}
