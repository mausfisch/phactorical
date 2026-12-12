// Нижняя палитра компонентов (TZ-A1, задача 6). initPalette зовёт initInput,
// updatePalette — input.update, поэтому палитра работает и без интерфейса A2.
import { COMPONENTS } from '../components.js';
import { drawIcon } from '../render/drawComponents.js';
import { themeVersion } from '../render/theme.js';

let root = null;
let builtFor = null;
let builtTheme = 0;
let buttons = [];

// Стиль палитры — язык DESIGN.md: скругления 12/8, выбор нейтральный (белая рамка),
// цвет категории — только полоска-«краска» снизу кнопки.
const STYLE = `
#palette { position: fixed; left: 50%; bottom: var(--edge); transform: translateX(-50%);
  display: flex; gap: var(--s1); padding: var(--s1); border-radius: var(--r-panel); background: var(--panel);
  box-shadow: 0 1px 0 var(--line) inset, 0 12px 32px rgba(0,0,0,.28); }
#palette .pal-btn { position: relative; width: 72px; padding: var(--s2) var(--s1) var(--s2); border-radius: var(--r-inner);
  border: 0; background: transparent; color: var(--muted);
  font: var(--fs-11)/1.2 var(--font-ui); display: flex; flex-direction: column; align-items: center; gap: var(--s1);
  cursor: pointer; transition: background .12s, color .12s; }
#palette .pal-btn::after { content: ''; position: absolute; left: 50%; bottom: 3px; width: 16px; height: 2px;
  margin-left: -8px; border-radius: 2px; background: var(--cat); opacity: .9; }
#palette .pal-btn:hover { background: var(--line); color: var(--text); }
#palette .pal-btn.active { background: var(--line); color: var(--text); box-shadow: 0 0 0 1.5px var(--text) inset; }
#palette .pal-btn canvas { width: 44px; height: 44px; }
#palette .pal-key { position: absolute; top: var(--s1); left: 6px; font-size: var(--fs-11); color: var(--muted); }
#palette .pal-name { text-align: center; }
#palette { flex-direction: column; }
#palette .pal-row { display: flex; gap: var(--s1); }
#palette .pal-groups { display: flex; gap: var(--s1); align-items: center; padding: 0 var(--s1) var(--s1); }
#palette .pal-group { border: 0; border-radius: 999px; padding: 4px 10px; background: transparent; color: var(--muted);
  font: 600 var(--fs-11) var(--font-ui); cursor: pointer; box-shadow: 0 -2px 0 var(--cat) inset; }
#palette .pal-group.on { background: var(--line); color: var(--text); }
#palette .pal-search { margin-left: auto; width: 140px; border: 0; border-radius: 999px; padding: 4px 10px;
  background: var(--line); color: var(--text); font: var(--fs-11) var(--font-ui); outline: none; }
`;

// ── Большая палитра (песочница, TZ-A8): группы по категориям и поиск ──
export const GROUPS = [
  { id: 'source', name: 'Источники' },
  { id: 'transmission', name: 'Передачи' },
  { id: 'consumer', name: 'Станки' },
  { id: 'logistics', name: 'Логистика' },
  { id: 'storage', name: 'Склады' },
];
const BIG = 9; // больше 9 деталей — палитра делится на группы

/** Детали, видимые в палитре: малая — все; большая — группа или результаты поиска по названию. */
export function groupTools(palette, group, query) {
  if (palette.length <= BIG) return palette;
  const q = (query || '').trim().toLowerCase();
  if (q) return palette.filter((t) => COMPONENTS[t] && COMPONENTS[t].name.toLowerCase().includes(q));
  return palette.filter((t) => COMPONENTS[t] && COMPONENTS[t].category === group);
}

let group = 'source';
let query = '';
let searchEl = null;

/** То, на что указывают клавиши 1–9. */
export function visibleTools(state) {
  return state && state.level ? groupTools(state.level.palette, group, query) : [];
}

/** Фокус в поиск палитры (клавиша /). */
export function focusSearch() {
  if (searchEl) searchEl.focus();
}

/** Выбрать инструмент (повторный выбор того же — снять). Поворот сохраняется. */
export function selectTool(state, type) {
  if (state.tool && state.tool.type === type) {
    state.tool = null;
    return;
  }
  state.tool = { type, rot: state.tool ? state.tool.rot : 0 };
}

export function initPalette(state) {
  if (typeof document === 'undefined') return;
  root = document.getElementById('palette');
  if (!document.getElementById('palette-style')) {
    const st = document.createElement('style');
    st.id = 'palette-style';
    st.textContent = STYLE;
    document.head.appendChild(st);
  }
}

function toolButton(state, type, i) {
  const def = COMPONENTS[type];
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const btn = document.createElement('button');
  btn.className = 'pal-btn';
  btn.title = def.desc || def.name;
  btn.style.setProperty('--cat', `var(--${def.category})`);
  const cv = document.createElement('canvas');
  cv.width = Math.round(44 * dpr);
  cv.height = Math.round(44 * dpr);
  const c2 = cv.getContext('2d');
  c2.scale(dpr, dpr);
  drawIcon(c2, type, 44);
  const keyEl = document.createElement('span');
  keyEl.className = 'pal-key';
  keyEl.textContent = i < 9 ? String(i + 1) : '';
  const name = document.createElement('span');
  name.className = 'pal-name';
  name.textContent = def.name;
  btn.append(keyEl, cv, name);
  btn.addEventListener('click', () => {
    selectTool(state, type);
    state.events.push({ type: 'ui_click' });
  });
  return btn;
}

function build(state) {
  root.innerHTML = '';
  buttons = [];
  const pal = state.level.palette;
  root.classList.toggle('big', pal.length > BIG);
  if (pal.length > BIG) {
    const bar = document.createElement('div');
    bar.className = 'pal-groups';
    for (const g of GROUPS) {
      const n = pal.filter((t) => COMPONENTS[t] && COMPONENTS[t].category === g.id).length;
      if (!n) continue;
      const b = document.createElement('button');
      b.className = `pal-group${g.id === group && !query ? ' on' : ''}`;
      b.textContent = g.name;
      b.style.setProperty('--cat', `var(--${g.id})`);
      b.addEventListener('click', () => {
        group = g.id;
        query = '';
        if (searchEl) searchEl.value = '';
        build(state);
      });
      bar.append(b);
    }
    searchEl = document.createElement('input');
    searchEl.className = 'pal-search';
    searchEl.placeholder = 'Поиск  /';
    searchEl.value = query;
    searchEl.addEventListener('input', () => {
      query = searchEl.value;
      const pos = searchEl.selectionStart;
      build(state);
      searchEl.focus();
      searchEl.setSelectionRange(pos, pos);
    });
    searchEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        query = '';
        searchEl.blur();
        build(state);
      }
      e.stopPropagation();
    });
    bar.append(searchEl);
    root.append(bar);
  } else {
    searchEl = null;
  }
  const row = document.createElement('div');
  row.className = 'pal-row';
  groupTools(pal, group, query).forEach((type, i) => {
    if (!COMPONENTS[type]) return;
    const btn = toolButton(state, type, i);
    row.appendChild(btn);
    buttons.push({ type, btn, category: COMPONENTS[type].category });
  });
  root.append(row);
}

export function updatePalette(state) {
  if (!root) return;
  const show = state.scene === 'level' && !!state.level;
  root.style.display = show ? '' : 'none';
  if (!show) return;
  if (builtFor !== state.level || builtTheme !== themeVersion()) {
    build(state);
    builtFor = state.level;
    builtTheme = themeVersion();
  }
  const active = state.tool && state.tool.type;
  for (const b of buttons) {
    const on = b.type === active;
    b.btn.classList.toggle('active', on);
  }
}
