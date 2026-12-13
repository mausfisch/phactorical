// Лента событий: одна точка для всех сообщений игроку (TZ-A14, docs/UI.md §2 «события»).
// Чистая часть (logEvent, eventsFromSim, feedLines) — без DOM, тестируется в Node.
// Отрисовка — стопка справа снизу, не больше 4 строк; щелчок по строке с клеткой — камера туда.
import { formulaById } from '../formulas.js';
import { COMPONENTS } from '../components.js';
import { icon } from './icons.js';

const MERGE_S = 10; // повтор того же вида на той же клетке за 10 с — «×N» вместо новой строки
const KEEP = 20; // сколько строк хранится
const LIFE_S = 12; // сколько живёт строка на экране
const SHOW = 4; // сколько строк видно

function nowSec() {
  return typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000;
}

/**
 * Записать событие в ленту.
 * @param {object} state
 * @param {{kind:string,text:string,x?:number,y?:number,level?:'info'|'warn'|'bad'}} ev
 * @param {number} [t] время, с (по умолчанию — часы страницы)
 */
export function logEvent(state, ev, t = nowSec()) {
  const ui = state.ui || (state.ui = {});
  const feed = ui.feed || (ui.feed = []);
  const same = (e) => e.kind === ev.kind && e.x === ev.x && e.y === ev.y && (ev.replace || t - e.t < MERGE_S);
  const i = feed.findIndex(same);
  if (i >= 0) {
    const e = feed[i];
    if (!ev.replace) e.count++; // replace — то же сообщение с новым числом (прогресс), без «×N»
    e.t = t;
    e.text = ev.text;
    e.label = ev.label || ev.text;
    feed.splice(i, 1);
    feed.push(e);
    return e;
  }
  ui.feedSeq = (ui.feedSeq || 0) + 1;
  const e = { id: ui.feedSeq, kind: ev.kind, text: ev.text, label: ev.label || ev.text, icon: ev.icon || '', x: ev.x, y: ev.y, level: ev.level || 'info', t, count: 1 };
  feed.push(e);
  if (feed.length > KEEP) feed.splice(0, feed.length - KEEP);
  return e;
}

/** Строки, которые сейчас видны: не старше 12 с (или все, если под курсором), последние 4. */
export function feedLines(state, t = nowSec(), hold = false) {
  const feed = (state.ui && state.ui.feed) || [];
  const live = hold ? feed : feed.filter((e) => t - e.t < LIFE_S);
  return live.slice(-SHOW);
}

const nameAt = (state, x, y) => {
  if (x == null || !state.grid || !state.grid.tiles) return '';
  const t = state.grid.tiles[y * state.grid.w + x];
  const d = t && COMPONENTS[t.type];
  return d ? d.name : '';
};

/** События симуляции: значок и имя детали на виду, целое предложение — в подсказке. */
const TEXT = {
  stalled: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Источник'} встал: нагрузка больше, чем он может дать.`,
  jammed: () => 'Ленту заклинило: выход забит.',
  overloaded: () => 'Лента не успевает увозить груз.',
  coal_limited: () => 'Котлу не хватает угля.',
  started: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Машина'} снова работает.`,
  // нагрузки и поломки (TZ-B8)
  overload: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Деталь'} перегружена.`,
  critical: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Деталь'} на пределе прочности.`,
  overheat: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Деталь'} перегревается.`,
  slip: () => 'Муфта проскальзывает.',
  seize: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Подшипник'} заклинило от перегрева.`,
  break: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Деталь'} сломалась.`,
  burst: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Котёл'} разорвало давлением.`,
  explode: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Котёл'} взорвался.`,
};
const LEVEL = {
  stalled: 'bad', jammed: 'bad', overloaded: 'warn', coal_limited: 'warn', started: 'ok',
  overload: 'warn', critical: 'warn', overheat: 'warn', slip: 'warn', seize: 'bad', break: 'bad', burst: 'bad', explode: 'bad',
};
const ICON = {
  stalled: 'x', jammed: 'x', overloaded: 'triangle-alert', coal_limited: 'flame', started: 'play',
  overload: 'triangle-alert', critical: 'triangle-alert', overheat: 'thermometer', slip: 'rotate-ccw', seize: 'wrench',
  break: 'wrench', burst: 'x', explode: 'x',
};
const LABEL_FIXED = { jammed: 'Лента', overloaded: 'Лента', coal_limited: 'Котёл', slip: 'Муфта' };

/** Перевести события текущего кадра (state.events) в строки ленты. */
export function eventsFromSim(state, t = nowSec()) {
  for (const ev of state.events || []) {
    const mk = TEXT[ev.type];
    if (mk) {
      const label = LABEL_FIXED[ev.type] || nameAt(state, ev.x, ev.y) || mk(state, ev);
      logEvent(state, { kind: ev.type, text: mk(state, ev), label, icon: ICON[ev.type], x: ev.x, y: ev.y, level: LEVEL[ev.type] }, t);
    } else if (ev.type === 'formula_unlocked') {
      const f = formulaById(ev.id);
      if (f) logEvent(state, { kind: `formula:${f.id}`, text: `Открыта формула «${f.title}».`, label: f.title, icon: 'sigma', level: 'info' }, t);
    } else if (ev.type === 'place_denied') {
      const r = ev.reason || 'Сюда нельзя';
      logEvent(state, { kind: 'place_denied', text: /[.!?]$/.test(r) ? r : `${r}.`, label: r, icon: 'ban', x: ev.x, y: ev.y, level: 'warn' }, t);
    } else if (ev.type === 'settings_copied' || ev.type === 'settings_pasted') {
      // перенос настроек (TZ-A15): значок и имя детали, без слов
      const copied = ev.type === 'settings_copied';
      logEvent(state, { kind: 'settings', replace: true, text: copied ? 'Настройки запомнены.' : 'Настройки применены.', label: nameAt(state, ev.x, ev.y) || '', icon: copied ? 'copy' : 'clipboard-paste', x: ev.x, y: ev.y, level: 'info' }, t);
    } else if (ev.type === 'plot_bought' || ev.type === 'research_done' || ev.type === 'figurine_bought') {
      const text = ev.type === 'plot_bought' ? 'Участок куплен.' : ev.type === 'research_done' ? 'Исследование завершено.' : 'Фигурка стоит у склада.';
      logEvent(state, { kind: ev.type, text, label: text.replace('.', ''), icon: 'coins', level: 'info' }, t);
    } else if (ev.type === 'view_saved') {
      logEvent(state, { kind: 'view', replace: true, text: `Вид ${ev.n} запомнен.`, label: `${ev.n}`, icon: 'flag', level: 'info' }, t);
    } else if (ev.type === 'goal_progress') {
      const p = Math.round(ev.ratio * 100);
      logEvent(state, { kind: 'goal_progress', replace: true, text: `Требование выполнено на ${p} %.`, label: `${p} %`, icon: 'flag', level: 'info' }, t);
    }
  }
}

// ── отрисовка ──
let root = null;
let hover = false;
let shown = '';

export function initEvents(state, onFocus) {
  if (typeof document === 'undefined') return;
  root = document.getElementById('events');
  if (!root) {
    root = document.createElement('div');
    root.id = 'events';
    document.getElementById('ui').append(root);
  }
  root.addEventListener('pointerenter', () => { hover = true; });
  root.addEventListener('pointerleave', () => { hover = false; });
  root.addEventListener('click', (e) => {
    const row = e.target.closest('.ev');
    if (!row) return;
    const ev = (state.ui.feed || []).find((x) => String(x.id) === row.dataset.id);
    if (ev && ev.x != null && onFocus) onFocus(ev.x, ev.y);
  });
}

const ago = (s) => (s < 5 ? 'сейчас' : `${Math.round(s)} с`);

let lastFit = 0;

/** Если панель строительства заходит под стопку справа (узкий экран) — стопка встаёт над ней. */
function fitAbovePalette() {
  const pal = document.getElementById('palette');
  const r0 = pal ? pal.getBoundingClientRect() : null; // fixed-элемент: offsetParent всегда null
  const r = r0 && r0.width > 0 ? r0 : null;
  const right = window.innerWidth - 14 - (root.offsetWidth || 260);
  const bottom = r && r.right > right - 8 ? Math.round(window.innerHeight - r.top + 10) : 14;
  document.documentElement.style.setProperty('--events-bottom', `${bottom}px`);
}

export function updateEvents(state, visible) {
  if (!root) return;
  root.style.display = visible ? '' : 'none';
  if (!visible) return;
  const t = nowSec();
  if (t - lastFit > 0.5) {
    lastFit = t;
    fitAbovePalette();
  }
  const lines = feedLines(state, t, hover);
  const key = lines.map((e) => `${e.id}:${e.count}:${Math.round(t - e.t) >= 5 ? Math.round((t - e.t) / 5) : 0}`).join('|');
  if (key === shown) return;
  shown = key;
  root.innerHTML = '';
  for (const e of lines) {
    const row = document.createElement('div');
    row.className = `ev ev-${e.level}${e.x != null ? ' ev-go' : ''}`;
    row.dataset.id = e.id;
    row.dataset.tip = e.text;
    const dot = document.createElement('i');
    dot.innerHTML = icon(e.icon || 'dot', 12);
    const txt = document.createElement('span');
    txt.className = 'ev-text';
    txt.textContent = e.label || e.text;
    row.append(dot, txt);
    if (e.count > 1) {
      const n = document.createElement('b');
      n.textContent = `×${e.count}`;
      row.append(n);
    }
    const tm = document.createElement('time');
    tm.textContent = ago(t - e.t);
    row.append(tm);
    root.append(row);
  }
}
