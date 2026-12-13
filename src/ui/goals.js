// «Требования» главы (TZ-A2 → переделка 13.12): как вехи Satisfactory и цели Shapez —
// значок предмета, «сейчас / нужно» в минуту и полоса. В покое — одна строка; щелчок раскрывает.
import { fmt } from '../fmt.js';
import { itemIcon, itemName, icon } from './icons.js';

/** Числа цели в минуту: детали — штуки, г/мин для лёгких целей, иначе кг. */
export function goalNumbers(g) {
  const k = g.item === 'parts' ? 60 : g.unit === 'г/мин' ? 60000 : 60;
  const unit = g.item === 'parts' ? 'шт/мин' : g.unit === 'г/мин' ? 'г/мин' : 'кг/мин';
  // ползучий поток вставшей сети (1e-7 кг/с) — это ноль, а не «0,00000545»
  const cur = (g.current || 0) < (g.target || 0) * 1e-3 ? 0 : (g.current || 0) * k;
  return { cur, target: (g.target || 0) * k, unit };
}

/** Строки текущего значения, цели и удержания (окно победы, подсказки). */
export function formatGoal(g) {
  const n = goalNumbers(g);
  return { current: fmt(n.cur, n.unit), target: fmt(n.target, n.unit), held: `${Math.floor(g.held || 0)} / ${g.hold} с` };
}

let root = null;
let els = null;
let builtFor = null;
let last = 0;

export function initGoals(state) {
  if (typeof document === 'undefined') return;
  root = document.getElementById('goals');
  root.addEventListener('click', () => {
    if (!state || !state.level || state.level.sandbox) return;
    state.ui.goalsOpen = !state.ui.goalsOpen;
    state.events.push({ type: 'ui_click' });
  });
}

function mk(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function build(state) {
  root.innerHTML = '';
  const lv = state.level;
  builtFor = lv;
  root.classList.toggle('sandbox', !!lv.sandbox);
  if (lv.sandbox || !lv.goal) {
    root.append(mk('div', 'rq-line', `<span class="rq-name">${lv.sandbox ? 'Песочница' : lv.title}</span>`));
    els = null;
    return;
  }
  const item = lv.goal.item;
  // строка в покое
  const line = mk('div', 'rq-line');
  const ring = mk('span', 'rq-ring', itemIcon(item, 16));
  const num = mk('span', 'rq-num');
  const chev = mk('i', 'rq-chev');
  line.append(ring, num, chev);
  line.dataset.tip = itemName(item);
  // раскрытая карточка
  const more = mk('div', 'rq-more');
  const head = mk('div', 'rq-head', `<span>Требования</span><b>${lv.index}. ${lv.title}</b>`);
  const row = mk('div', 'rq-row');
  const slot = mk('span', 'rq-slot', itemIcon(item, 30));
  slot.dataset.tip = itemName(item);
  const big = mk('div', 'rq-big');
  const val = mk('span', 'rq-val');
  const of = mk('span', 'rq-of');
  big.append(val, of);
  const bar = mk('div', 'rq-bar');
  const fill = mk('i');
  const mark = mk('b');
  bar.append(fill, mark);
  const col = mk('div', 'rq-col');
  col.append(big, bar);
  row.append(slot, col);
  const hold = mk('div', 'rq-hold');
  hold.dataset.tip = `Поток нужно держать ${lv.goal.hold} секунд подряд.`;
  more.append(head, row, hold);
  root.append(line, more);
  els = { ring, num, val, of, fill, mark, hold, prev: {} };
}

const RULER = 1.5; // полоса до 150 % цели; метка цели — на 2/3

export function updateGoals(state) {
  if (!root || !state.level) return;
  if (builtFor !== state.level) build(state);
  root.classList.toggle('collapsed', !state.ui.goalsOpen || !!state.level.sandbox);
  const now = performance.now();
  if (now - last < 100 || !els) return;
  last = now;
  const g = state.goals[0];
  if (!g) return;
  const n = goalNumbers(g);
  const q = n.target > 0 ? n.cur / n.target : 0;
  const set = (node, k, v, html = false) => {
    if (els.prev[k] === v) return;
    els.prev[k] = v;
    if (html) node.innerHTML = v;
    else node.textContent = v;
  };
  const cur = fmt(n.cur, '');
  const tgt = fmt(n.target, '');
  set(els.num, 'n', `<b>${cur}</b><span> / ${tgt} ${n.unit}</span>`, true);
  set(els.val, 'v', cur);
  set(els.of, 'o', `/ ${tgt} ${n.unit}`);
  const deg = `${(Math.min(1, q) * 360).toFixed(1)}deg`;
  if (els.prev.deg !== deg) {
    els.prev.deg = deg;
    els.ring.style.setProperty('--deg', deg);
    els.fill.style.width = `${((Math.min(RULER, q) / RULER) * 100).toFixed(1)}%`;
  }
  els.mark.style.left = `${(100 / RULER).toFixed(2)}%`;
  root.classList.toggle('done', !!g.done);
  root.classList.toggle('met', q >= 1);
  const h = g.done ? icon('flag', 14) : `${icon('timer', 14)}<span>${Math.floor(g.held || 0)} / ${g.hold} с</span>`;
  set(els.hold, 'h', h, true);
}
