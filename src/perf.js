// Замеры кадра (TZ-A9): mark/measure со скользящим средним и p95. Без аллокаций в кадре.
const N = 120; // окно: 2 с при 60 Гц
const slots = new Map();
const now = () => (globalThis.performance ? performance.now() : Date.now());
let enabled = true;

function slot(name) {
  let s = slots.get(name);
  if (!s) {
    s = { buf: new Float32Array(N), sorted: new Float32Array(N), i: 0, n: 0, t0: 0 };
    slots.set(name, s);
  }
  return s;
}

/** Начало участка. */
export function mark(name) {
  if (enabled) slot(name).t0 = now();
}

/** Конец участка: записывает длительность, мс. Возвращает её. */
export function measure(name) {
  if (!enabled) return 0;
  const s = slot(name);
  const d = now() - s.t0;
  record(name, d);
  return d;
}

/** Записать значение (например, длительность кадра). */
export function record(name, v) {
  const s = slot(name);
  s.buf[s.i] = v;
  s.i = (s.i + 1) % N;
  if (s.n < N) s.n++;
}

/** { avg, p95, last } по окну. */
export function stats(name) {
  const s = slots.get(name);
  if (!s || !s.n) return { avg: 0, p95: 0, last: 0 };
  let sum = 0;
  for (let i = 0; i < s.n; i++) {
    s.sorted[i] = s.buf[i];
    sum += s.buf[i];
  }
  const arr = s.sorted.subarray(0, s.n).sort();
  return { avg: sum / s.n, p95: arr[Math.min(s.n - 1, Math.floor(s.n * 0.95))], last: s.buf[(s.i + N - 1) % N] };
}

export function names() {
  return [...slots.keys()];
}

export function reset() {
  slots.clear();
}

export function setEnabled(v) {
  enabled = !!v;
}
