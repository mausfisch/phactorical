// Точка входа: канвас, состояние, сцены, цикл кадра (docs/ARCHITECTURE.md §9). Владелец — TZ-00.
import { applySettings } from './ui/settings.js';
import { mark, measure, record } from './perf.js';
import { updatePerfOverlay } from './ui/perfOverlay.js';
import { createState } from './state.js';
import { saveSandbox } from './sandboxSave.js';
import { loadProgress } from './save.js';
import { registerScene, setScene, currentScene } from './scenes/sceneManager.js';
import * as menuScene from './scenes/menuScene.js';
import * as levelScene from './scenes/levelScene.js';
import * as rocketScene from './scenes/rocketScene.js';
import { initRenderer } from './render/renderer.js';
import { initInput } from './input/input.js';
import { initUI } from './ui/ui.js';
import { initAudio } from './audio/audio.js';
import { startMusic } from './audio/music.js';
import { initLang, installTranslator } from './i18n.js';

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let dpr = 1;

  function resize() {
    dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  resize();
  window.addEventListener('resize', resize);

  const state = createState();
  state.progress = loadProgress();
  if (typeof state.progress.volume === 'number') state.settings.volume = state.progress.volume;
  applySettings(state, state.progress.settings); // TZ-A14: настройки игрока
  const qLang = new URLSearchParams(location.search).get('lang'); // ?lang=en — для проверки
  state.settings.lang = initLang(qLang || state.settings.lang); // TZ-A24: RU / EN
  installTranslator();
  window.__state = state;
  window.addEventListener('pagehide', () => saveSandbox(state));

  registerScene('menu', menuScene);
  registerScene('level', levelScene);
  registerScene('rocket', rocketScene);

  initRenderer(canvas);
  initInput(canvas, state);
  initUI(state);

  // Звук можно включить только после жеста пользователя.
  const unlockAudio = () => {
    initAudio();
    startMusic(() => state); // TZ-A23: фоновая музыка по кругу
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  setScene(state, 'menu');

  let last = performance.now();
  let lastError = '';
  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    try {
      const scene = currentScene(state);
      if (scene) {
        mark('update');
        scene.update(state, dt);
        measure('update');
        mark('draw');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.save();
        scene.draw(ctx, state);
        ctx.restore();
        measure('draw');
        record('frame', dt * 1000);
        updatePerfOverlay(state);
      }
    } catch (err) {
      // Не роняем цикл; одинаковую ошибку не печатаем каждый кадр.
      const msg = String(err && err.stack ? err.stack : err);
      if (msg !== lastError) console.error(err);
      lastError = msg;
    }
    state.events.length = 0;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') boot();
