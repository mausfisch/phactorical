// Верхняя панель: пауза, скорость, «Физика», свет, звук, меню (TZ-A2). Владелец — TZ-A2.
import { setScene } from '../scenes/sceneManager.js';
import { toggleMute } from '../audio/audio.js';

let root = null;
let btns = null;

// Значки — простая векторная графика 16×16 в цвете текста (docs/DESIGN.md: без эмодзи).
const svg = (body) => `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
const ICON = {
  pause: svg('<rect x="4" y="3" width="2.6" height="10" rx="1"/><rect x="9.4" y="3" width="2.6" height="10" rx="1"/>'),
  play: svg('<path d="M5 3.3v9.4c0 .5.5.8.9.5l7-4.7a.6.6 0 0 0 0-1l-7-4.7c-.4-.3-.9 0-.9.5z"/>'),
  sound: svg('<path d="M2.5 6h2.4L8.5 3v10L4.9 10H2.5z"/><path class="st" d="M11 5.6a3.4 3.4 0 0 1 0 4.8M12.8 3.9a5.8 5.8 0 0 1 0 8.2"/>'),
  mute: svg('<path d="M2.5 6h2.4L8.5 3v10L4.9 10H2.5z"/><path class="st" d="M11 6l3.5 4M14.5 6L11 10"/>'),
  menu: svg('<path class="st" d="M3 4.5h10M3 8h10M3 11.5h10"/>'),
};
const shown = new WeakMap();
function setIcon(btn, name) {
  if (shown.get(btn) === name) return;
  shown.set(btn, name);
  btn.innerHTML = ICON[name];
}

export function initHud(state) {
  if (typeof document === 'undefined') return;
  root = document.getElementById('hud');
  root.innerHTML = '';
  const mk = (label, title, onClick) => {
    const b = document.createElement('button');
    b.className = 'hud-btn';
    b.innerHTML = label;
    b.dataset.tip = title; // подсказка tooltip.js (клавиша в [ ] уходит в kbd)
    b.addEventListener('click', () => {
      onClick();
      state.events.push({ type: 'ui_click' });
    });
    root.append(b);
    return b;
  };
  btns = {
    pause: mk(ICON.pause, 'Пауза [Пробел]', () => { state.paused = !state.paused; }),
    x1: mk('×1', 'Скорость ×1', () => { state.speed = 1; }),
    x2: mk('×2', 'Скорость ×2', () => { state.speed = 2; }),
    x4: mk('×4', 'Скорость ×4', () => { state.speed = 4; }),
    phys: mk('Физика <kbd>F</kbd>', 'Векторы и потоки мощности', () => { state.physicsView = !state.physicsView; }),
    light: mk('Свет <kbd>L</kbd>', 'Освещение', () => { state.settings.lighting = state.settings.lighting === false; }),
    sound: mk(ICON.sound, 'Звук [M]', () => { toggleMute(); state.settings.muted = !state.settings.muted; }),
    menu: mk(ICON.menu, 'Меню', () => setScene(state, 'menu')),
  };
}

export function updateHud(state) {
  if (!btns) return;
  setIcon(btns.pause, state.paused ? 'play' : 'pause');
  btns.x1.classList.toggle('on', state.speed === 1);
  btns.x2.classList.toggle('on', state.speed === 2);
  btns.x4.classList.toggle('on', state.speed === 4);
  btns.phys.classList.toggle('on', !!state.physicsView);
  btns.light.classList.toggle('on', state.settings.lighting !== false);
  setIcon(btns.sound, state.settings.muted ? 'mute' : 'sound');
}
