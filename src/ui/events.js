// Лента событий: одна точка для всех сообщений игроку (TZ-A14, docs/UI.md §2 «события»).
// Чистая часть (logEvent, eventsFromSim, feedLines) — без DOM, тестируется в Node.
// Отрисовка — стопка справа снизу, не больше 4 строк; щелчок по строке с клеткой — камера туда.
import { formulaById } from '../formulas.js';
import { COMPONENTS } from '../components.js';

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
  const same = (e) => e.kind === ev.kind && e.x === ev.x && e.y === ev.y && t - e.t < MERGE_S;
  const i = feed.findIndex(same);
  if (i >= 0) {
    const e = feed[i];
    e.count++;
    e.t = t;
    e.text = ev.text;
    feed.splice(i, 1);
    feed.push(e);
    return e;
  }
  ui.feedSeq = (ui.feedSeq || 0) + 1;
  const e = { id: ui.feedSeq, kind: ev.kind, text: ev.text, x: ev.x, y: ev.y, level: ev.level || 'info', t, count: 1 };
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

/** Тексты событий симуляции. Без восклицаний: что случилось и что с этим делать. */
const TEXT = {
  stalled: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Источник'} встал: нагрузка больше, чем он тянет`,
  jammed: () => 'Ленту заклинило: выход забит',
  overloaded: () => 'Лента не успевает: раскрути привод быстрее',
  coal_limited: () => 'Котлу не хватает угля: отсекай пар раньше',
  started: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Машина'} снова работает`,
  // нагрузки и поломки (TZ-B8)
  overload: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Деталь'} перегружена`,
  critical: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Деталь'} на пределе прочности`,
  overheat: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Деталь'} перегревается`,
  slip: () => 'Муфта проскальзывает',
  seize: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Подшипник'} заклинило от перегрева`,
  break: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Деталь'} сломалась`,
  burst: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Котёл'} разорвало давлением`,
  explode: (s, ev) => `${nameAt(s, ev.x, ev.y) || 'Котёл'} взорвался`,
};
const LEVEL = {
  stalled: 'bad', jammed: 'bad', overloaded: 'warn', coal_limited: 'warn', started: 'info',
  overload: 'warn', critical: 'warn', overheat: 'warn', slip: 'warn', seize: 'bad', break: 'bad', burst: 'bad', explode: 'bad',
};

/** Перевести события текущего кадра (state.events) в строки ленты. */
export function eventsFromSim(state, t = nowSec()) {
  for (const ev of state.events || []) {
    const mk = TEXT[ev.type];
    if (mk) {
      logEvent(state, { kind: ev.type, text: mk(state, ev), x: ev.x, y: ev.y, level: LEVEL[ev.type] }, t);
    } else if (ev.type === 'formula_unlocked') {
      const f = formulaById(ev.id);
      if (f) logEvent(state, { kind: `formula:${f.id}`, text: `Новая формула: ${f.title}`, level: 'info' }, t);
    } else if (ev.type === 'place_denied') {
      logEvent(state, { kind: 'place_denied', text: ev.reason || 'Сюда нельзя', x: ev.x, y: ev.y, level: 'warn' }, t);
    } else if (ev.type === 'goal_progress') {
      logEvent(state, { kind: `goal_progress:${ev.ratio}`, text: `Цель выполнена на ${Math.round(ev.ratio * 100)} %`, level: 'info' }, t);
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
  const right = window.innerWidth - 14 - (root.offsetWidth || 330);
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
    const dot = document.createElement('i');
    const txt = document.createElement('span');
    txt.className = 'ev-text';
    txt.textContent = e.text;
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
