// Оверлей замеров (TZ-A9): клавиша P или ?perf=1. Кадр, update, draw и фазы рендера — среднее и p95, мс.
import { stats, names } from '../perf.js';

let el = null;
let on = null;
let lastPaint = 0;

function enabled() {
  if (on === null) on = typeof location !== 'undefined' && /[?&]perf=1/.test(location.search);
  return on;
}

export function togglePerf() {
  on = !enabled();
  if (el) el.style.display = on ? 'block' : 'none';
}

/** Текст оверлея: строка на замер «имя  ср / p95». Чистая — для тестов. */
export function perfText(list) {
  return list.map(([n, s]) => `${n.padEnd(15)} ${s.avg.toFixed(1).padStart(5)} / ${s.p95.toFixed(1).padStart(5)} мс`).join('\n');
}

export function updatePerfOverlay(state) {
  if (!enabled() || typeof document === 'undefined') return;
  const now = performance.now();
  if (now - lastPaint < 250) return; // 4 раза в секунду
  lastPaint = now;
  if (!el) {
    el = document.createElement('pre');
    el.id = 'perf';
    el.style.cssText = 'position:fixed;left:16px;bottom:120px;z-index:40;margin:0;padding:8px 10px;border-radius:10px;' +
      'background:rgba(28,28,30,.86);color:#f5f5f7;font:11px/1.4 Futura, "Futura PT", "Century Gothic", "Plex Sans", sans-serif;pointer-events:none';
    document.body.append(el);
  }
  const n = state.grid ? state.grid.tiles.filter(Boolean).length : 0;
  el.textContent = `деталей ${n}\n` + perfText(names().map((k) => [k, stats(k)]));
}
