// Верхняя панель: пауза, скорость, «Физика», свет, звук, меню (TZ-A2). Владелец — TZ-A2.
import { setScene } from '../scenes/sceneManager.js';
import { toggleMute } from '../audio/audio.js';

let root = null;
let btns = null;

export function initHud(state) {
  if (typeof document === 'undefined') return;
  root = document.getElementById('hud');
  root.innerHTML = '';
  const mk = (label, title, onClick) => {
    const b = document.createElement('button');
    b.className = 'hud-btn';
    b.textContent = label;
    b.title = title;
    b.addEventListener('click', () => {
      onClick();
      state.events.push({ type: 'ui_click' });
    });
    root.append(b);
    return b;
  };
  btns = {
    pause: mk('❚❚', 'Пауза [Пробел]', () => { state.paused = !state.paused; }),
    x1: mk('×1', 'Скорость ×1', () => { state.speed = 1; }),
    x2: mk('×2', 'Скорость ×2', () => { state.speed = 2; }),
    x4: mk('×4', 'Скорость ×4', () => { state.speed = 4; }),
    phys: mk('Физика [F]', 'Векторы и потоки мощности', () => { state.physicsView = !state.physicsView; }),
    light: mk('Свет [L]', 'Освещение', () => { state.settings.lighting = state.settings.lighting === false; }),
    sound: mk('🔊', 'Звук [M]', () => { toggleMute(); state.settings.muted = !state.settings.muted; }),
    menu: mk('☰', 'Меню', () => setScene(state, 'menu')),
  };
}

export function updateHud(state) {
  if (!btns) return;
  btns.pause.textContent = state.paused ? '▶' : '❚❚';
  btns.x1.classList.toggle('on', state.speed === 1);
  btns.x2.classList.toggle('on', state.speed === 2);
  btns.x4.classList.toggle('on', state.speed === 4);
  btns.phys.classList.toggle('on', !!state.physicsView);
  btns.light.classList.toggle('on', state.settings.lighting !== false);
  btns.sound.textContent = state.settings.muted ? '🔇' : '🔊';
}
