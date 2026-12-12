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
`;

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

function build(state) {
  root.innerHTML = '';
  buttons = [];
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  state.level.palette.forEach((type, i) => {
    const def = COMPONENTS[type];
    if (!def) return;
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
    root.appendChild(btn);
    buttons.push({ type, btn, category: def.category });
  });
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
