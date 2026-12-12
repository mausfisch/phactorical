// Нижняя палитра компонентов (TZ-A1, задача 6). initPalette зовёт initInput,
// updatePalette — input.update, поэтому палитра работает и без интерфейса A2.
import { COMPONENTS } from '../components.js';
import { drawIcon } from '../render/drawComponents.js';
import { themeVersion } from '../render/theme.js';

let root = null;
let builtFor = null;
let builtTheme = 0;
let buttons = [];

const STYLE = `
#palette { position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%);
  display: flex; gap: 6px; padding: 8px; border-radius: 12px; background: var(--panel);
  box-shadow: 0 6px 24px rgba(0,0,0,.35); }
#palette .pal-btn { position: relative; width: 72px; padding: 6px 4px 5px; border-radius: 9px;
  border: 2px solid transparent; background: rgba(255,255,255,.04); color: var(--text);
  font: 11px var(--font-ui); display: flex; flex-direction: column; align-items: center; gap: 3px;
  cursor: pointer; }
#palette .pal-btn:hover { background: rgba(255,255,255,.09); }
#palette .pal-btn.active { background: rgba(255,255,255,.12); }
#palette .pal-btn canvas { width: 44px; height: 44px; }
#palette .pal-key { position: absolute; top: 3px; left: 5px; font-size: 10px; color: var(--muted); }
#palette .pal-name { line-height: 1.15; text-align: center; }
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
    b.btn.style.borderColor = on ? `var(--${b.category})` : 'transparent';
  }
}
