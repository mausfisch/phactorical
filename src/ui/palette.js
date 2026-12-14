// Нижняя палитра компонентов (TZ-A1, задача 6). initPalette зовёт initInput,
// updatePalette — input.update, поэтому палитра работает и без интерфейса A2.
import { matchesPart } from './partSearch.js';
import { icon as uiIcon } from './icons.js';
import { levelBudget, moneyLeft, costOf, craftMode, craftShort, stock } from '../economy.js';
import { bindPartCard, hidePartCard } from './partCard.js';
import { COMPONENTS } from '../components.js';
import { drawIcon } from '../render/drawComponents.js';
import { themeVersion } from '../render/theme.js';

let root = null;
let builtFor = null;
let builtTheme = 0;
let buttons = [];
let actionButtons = [];

// Стиль палитры (TZ-A10): док Apple — материал, крупные зоны нажатия (Фиттс), выбранное — подложка tint.
// Цветные черты категорий убраны: это шум; номер клавиши — в подсказке.
const STYLE = `
#palette { position: fixed; left: 50%; bottom: var(--edge); transform: translateX(-50%);
  display: flex; flex-direction: column; gap: 2px; padding: 6px; border-radius: 20px; background: var(--panel);
  -webkit-backdrop-filter: var(--material); backdrop-filter: var(--material); box-shadow: var(--shadow); }
#palette .pal-btn { position: relative; width: 76px; min-height: 76px; padding: 8px 4px 6px; border-radius: 14px;
  border: 0; background: transparent; color: var(--muted);
  font: 500 var(--fs-11)/1.2 var(--font-ui); display: flex; flex-direction: column; align-items: center; gap: 4px;
  cursor: pointer; }
#palette .pal-btn:hover { background: var(--fill-2); color: var(--text); }
#palette .pal-btn.active { background: color-mix(in srgb, var(--tint) 22%, transparent); color: var(--text); }
#palette .pal-btn canvas { width: 44px; height: 44px; transition: translate .15s var(--ease-out); }
#palette .pal-btn:hover canvas { translate: 0 -2px; }
#palette .pal-key { display: none; }
#palette .pal-name { text-align: center; }
#palette .pal-row { display: flex; gap: 2px; }
#palette .pal-groups { display: flex; gap: 8px; align-items: center; padding: 2px 2px 6px; }
#palette .pal-groups .pal-seg { display: flex; gap: 2px; padding: 2px; border-radius: 9px; background: var(--fill-2); }
#palette .pal-group { border: 0; border-radius: 7px; padding: 4px 10px; min-height: 26px; background: transparent; color: var(--text);
  font: 500 var(--fs-13) var(--font-ui); cursor: pointer; }
#palette .pal-group.on { background: rgba(99,99,102,.9); box-shadow: 0 1px 3px rgba(0,0,0,.3); }
#palette .pal-search { margin-left: auto; width: 160px; border: 0; border-radius: 8px; padding: 5px 10px;
  background: var(--fill); color: var(--text); font: var(--fs-13) var(--font-ui); outline: none; }
#palette .pal-search:focus { box-shadow: 0 0 0 3px color-mix(in srgb, var(--tint) 50%, transparent); }
`;

// ── Большая палитра (песочница, TZ-A8): группы по категориям и поиск ──
export const GROUPS = [
  { id: 'source', name: 'Источники', icon: 'zap' },
  { id: 'transmission', name: 'Передачи', icon: 'cog' },
  { id: 'consumer', name: 'Станки', icon: 'factory' },
  { id: 'logistics', name: 'Логистика', icon: 'truck' },
  { id: 'storage', name: 'Склады', icon: 'package' },
];
const BIG = 9; // больше 9 деталей — палитра делится на группы

/** Детали, видимые в палитре: поиск по всем инструментам или текущая категория. */
export function groupTools(palette, group, query) {
  if (query?.trim()) return palette.filter((type) => matchesPart(type, query));
  if (palette.length <= BIG) return palette;
  return palette.filter((t) => COMPONENTS[t] && COMPONENTS[t].category === group);
}

let group = 'source';
let query = '';
let searchEl = null;
let searchUi = null;
let levelUi = null;

/** То, на что указывают клавиши 1–9. */
export function visibleTools(state) {
  return state && state.level ? groupTools(state.level.palette, group, query) : [];
}

const ORDER = ['source', 'transmission', 'consumer', 'logistics', 'storage'];

/** Tab / Shift+Tab: соседняя непустая вкладка палитры (TZ-A15). */
export function cycleGroup(state, dir = 1) {
  const pal = (state.level && state.level.palette) || [];
  const live = ORDER.filter((g) => pal.some((t) => COMPONENTS[t] && COMPONENTS[t].category === g));
  if (!live.length) return;
  const i = live.indexOf(group);
  group = live[(((i < 0 ? 0 : i) + dir) % live.length + live.length) % live.length];
  query = '';
  builtFor = null; // перестроить панель
}

/** Фокус в поиск палитры (клавиша /), в малой палитре открывает поле. */
export function focusSearch(state) {
  if (!searchEl && state?.level && root) {
    searchUi = state.ui;
    build(state);
  }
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

// Обычное колесо листает длинный горизонтальный ряд. Горизонтальный жест обрабатывает браузер.
function onPaletteWheel(event) {
  const row = event.target.closest('.pal-row, .pal-seg');
  if (!row || event.ctrlKey || event.metaKey || event.shiftKey || event.deltaX ||
      !event.deltaY || row.scrollWidth <= row.clientWidth) return;
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? row.clientWidth : 1;
  row.scrollLeft += event.deltaY * unit;
  event.preventDefault();
}

export function initPalette(state) {
  if (typeof document === 'undefined') return;
  root = document.getElementById('palette');
  root.addEventListener('wheel', onPaletteWheel, { passive: false });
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
  if (i < 9) btn.dataset.key = String(i + 1);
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
  btn.setAttribute('aria-label', def.name);
  btn.append(keyEl, cv);
  // цена в главах (13.12): маленькое число в углу ячейки; в песочнице бюджета нет
  if (levelBudget(state.level) != null) {
    const c = document.createElement('span');
    c.className = 'pal-cost';
    c.textContent = String(costOf(type));
    btn.append(c);
  }
  bindPartCard(btn, type, state);
  btn.addEventListener('click', () => {
    selectTool(state, type);
    state.events.push({ type: 'ui_click' });
  });
  return btn;
}

function build(state) {
  hidePartCard();
  root.innerHTML = '';
  buttons = [];
  const pal = state.level.palette;
  root.classList.toggle('big', pal.length > BIG);
  if (pal.length > BIG || searchUi === state.ui) {
    const bar = document.createElement('div');
    bar.className = 'pal-groups';
    const seg = document.createElement('div');
    seg.className = 'pal-seg'; // сегментный переключатель групп (Хик: выбор по частям)
    bar.append(seg);
    for (const g of pal.length > BIG ? GROUPS : []) {
      const n = pal.filter((t) => COMPONENTS[t] && COMPONENTS[t].category === g.id).length;
      if (!n) continue;
      const b = document.createElement('button');
      b.className = `pal-group${g.id === group && !query ? ' on' : ''}`;
      b.innerHTML = uiIcon(g.icon, 17) + '<span>' + g.name + '</span>';
      b.dataset.tip = g.name;
      b.style.setProperty('--cat', `var(--${g.id})`);
      b.addEventListener('click', () => {
        group = g.id;
        query = '';
        if (searchEl) searchEl.value = '';
        build(state);
      });
      seg.append(b);
    }
    searchEl = document.createElement('input');
    searchEl.className = 'pal-search';
    searchEl.placeholder = 'Поиск';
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
        if (pal.length <= BIG) searchUi = null;
        build(state);
      }
      if (!(e.ctrlKey || e.metaKey) || e.code !== 'KeyF') e.stopPropagation();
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
  const tools = document.createElement('div');
  tools.className = 'jam-palette-tools';
  actionButtons = [
    ['Повернуть инструмент', () => { state.tool.rot = (state.tool.rot + 1) % 4; }],
    ['Снять инструмент', () => { state.tool = null; }],
  ].map(([label, action]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lab-btn';
    btn.textContent = label;
    btn.addEventListener('click', () => { if (state.tool) action(); });
    tools.append(btn);
    return btn;
  });
  root.append(tools);
}

export function updatePalette(state) {
  if (!root) return;
  const show = state.scene === 'level' && !!state.level && !state.level.lab;
  root.style.display = show ? '' : 'none';
  if (!show) {
    hidePartCard();
    return;
  }
  if (levelUi !== state.ui) {
    levelUi = state.ui;
    query = '';
    group = 'source';
    builtFor = null;
  }
  if (builtFor !== state.level || builtTheme !== themeVersion()) {
    build(state);
    builtFor = state.level;
    builtTheme = themeVersion();
  }
  const active = state.tool && state.tool.type;
  const left = moneyLeft(state);
  const materials = craftMode(state.level) ? stock(state) : null;
  for (const b of buttons) {
    const on = b.type === active;
    b.btn.classList.toggle('active', on);
    b.btn.classList.toggle('poor', costOf(b.type) > left || (materials && !!craftShort(state, b.type, 1, materials)));
  }
  for (const button of actionButtons) button.disabled = !active;
}
