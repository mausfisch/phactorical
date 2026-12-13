// Адаптивное качество (TZ-A9 T5). Чистые функции: уровень по замерам кадра и уровень детализации по зуму.
// Уровни: 0 — «Высокое», 1 — «Среднее», 2 — «Низкое».
//   Среднее: без окантовки и рисок на мелких деталях, грубее эллипсы.
//   Низкое: плюс без свечения, зерна и частиц работы машин.

export const QUALITY_NAMES = ['Высокое', 'Среднее', 'Низкое'];
const DOWN_MS = 20; // p95 кадра выше — две секунды подряд → ниже
const UP_MS = 12; // p95 ниже — пять секунд подряд → выше
const DOWN_T = 2;
const UP_T = 5;

/**
 * Шаг автомата качества. st = { level, over, under } (секунды подряд выше/ниже порога).
 * Не поднимается выше cap (выбор человека; 0 — «Авто» без ограничения).
 */
export function stepQuality(st, p95, dt, cap = 0) {
  const s = { level: st.level, over: st.over, under: st.under };
  if (p95 > DOWN_MS) {
    s.over += dt;
    s.under = 0;
  } else if (p95 < UP_MS) {
    s.under += dt;
    s.over = 0;
  } else {
    s.over = 0;
    s.under = 0;
  }
  if (s.over >= DOWN_T && s.level < 2) {
    s.level++;
    s.over = 0;
  }
  if (s.under >= UP_T && s.level > cap) {
    s.level--;
    s.under = 0;
  }
  if (s.level < cap) s.level = cap;
  return s;
}

/** Детализация рисования: уровень качества, но мелкий зум (деталь < ~40 px) — не выше «Среднего». */
export function lodFor(level, zoom) {
  return Math.max(level, zoom < 0.75 ? 1 : 0);
}
