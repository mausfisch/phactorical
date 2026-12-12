// Уведомления: новые формулы, отказы установки, первые подсказки (TZ-A2). Владелец — TZ-A2.
import { formulaById } from '../formulas.js';

let root = null;
let denyEl = null;
let seenLevel = null;
let firsts = new Set();
const MAX = 2; // больше двух — шум (docs/DESIGN.md §2.5)

export function initToasts() {
  if (typeof document === 'undefined') return;
  root = document.getElementById('toasts');
}

function card(cls, html, ms, onClick) {
  while (root.children.length >= MAX) root.firstChild.remove();
  const c = document.createElement('div');
  c.className = `toast ${cls}`;
  c.innerHTML = html;
  if (onClick) c.addEventListener('click', onClick);
  root.append(c);
  requestAnimationFrame(() => c.classList.add('in'));
  setTimeout(() => {
    c.classList.remove('in');
    setTimeout(() => c.remove(), 250);
  }, ms);
}

function deny(text) {
  if (!denyEl) {
    denyEl = document.createElement('div');
    denyEl.className = 'toast-deny';
    document.getElementById('ui').append(denyEl);
  }
  denyEl.textContent = text;
  denyEl.classList.add('in');
  clearTimeout(denyEl._t);
  denyEl._t = setTimeout(() => denyEl.classList.remove('in'), 1500);
}

function hint(state, kind) {
  if (firsts.has(kind)) return;
  firsts.add(kind);
  const ch1 = state.level && state.level.id === 'ch1';
  const text = {
    stalled: ch1
      ? 'Ворот не тянет: момент нагрузки больше M₀. Удлини рукоять или направь силу перпендикулярно.'
      : 'Источник не тянет: приведённый момент нагрузки больше M₀. Удлини рычаг или поставь редуктор.',
    overloaded: 'Ленте не хватает скорости: Q = λ·v. Раскрути привод быстрее.',
    coal_limited: 'Угля мало — попробуй раньше отсекать пар.',
  }[kind];
  card('toast-hint', `<div class="toast-title">Подсказка</div><div>${text}</div>`, 8000);
}

/** Каждый кадр: реагирует на события текущего кадра. */
export function updateToasts(state) {
  if (!root) return;
  if (seenLevel !== state.level) {
    seenLevel = state.level;
    firsts = new Set();
  }
  for (const ev of state.events) {
    if (ev.type === 'formula_unlocked') {
      const f = formulaById(ev.id);
      if (f) card('toast-formula', `<div class="toast-title">Новая формула</div><div class="toast-name">${f.title}</div><div class="toast-html">${f.html}</div>`, 6000);
    } else if (ev.type === 'place_denied') deny(ev.reason);
    else if (ev.type === 'stalled' || ev.type === 'overloaded' || ev.type === 'coal_limited') hint(state, ev.type);
  }
}
