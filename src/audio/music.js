// Фоновая музыка (TZ-A23): треки из src/assets/music по кругу, тихо. Своя громкость (settings.music).
// На паузе тише, в диалоге Кассандры и в мастерской — ещё тише. Без DOM на верхнем уровне.
import { TRACKS } from '../assets/music/index.js';

const BASE = 0.32; // музыка — фон, эффекты должны быть слышны поверх
let el = null;
let i = 0;
let cur = 0;

/** Громкость по состоянию игры (чистая функция). */
export function musicGain(state) {
  const s = (state && state.settings) || {};
  if (s.muted) return 0;
  let g = BASE * (s.music ?? 0.7) * (s.volume ?? 0.8);
  if (state && state.ui && (state.ui.dialog || state.ui.workshop)) g *= 0.35;
  else if (state && state.paused && state.scene === 'level') g *= 0.5;
  return g;
}

function play() {
  if (!TRACKS.length) return;
  const t = TRACKS[i % TRACKS.length];
  el.src = `src/assets/music/${t.file}`;
  el.play().catch(() => {});
}

/** Запуск после первого жеста человека (политика автозапуска браузеров). */
export function startMusic(getState) {
  if (el || typeof Audio === 'undefined' || !TRACKS.length) return;
  el = new Audio();
  el.preload = 'auto';
  el.volume = 0;
  i = Math.floor(Math.random() * TRACKS.length);
  el.addEventListener('ended', () => {
    i++;
    play();
  });
  play();
  // плавно к нужной громкости, 4 раза в секунду
  setInterval(() => {
    const want = musicGain(getState());
    cur += (want - cur) * 0.25;
    el.volume = Math.max(0, Math.min(1, cur));
  }, 250);
}

/** Что играет сейчас (для титров). */
export function nowPlaying() {
  return TRACKS.length && el ? TRACKS[i % TRACKS.length] : null;
}
