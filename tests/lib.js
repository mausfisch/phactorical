// Мини-фреймворк тестов: без зависимостей. См. docs/ARCHITECTURE.md §13.

/** @type {{name: string, fn: Function}[]} */
export const registry = [];

/**
 * Регистрирует тест. Вызывается на верхнем уровне файла *.test.js.
 * @param {string} name
 * @param {Function} fn — может быть async
 */
export function test(name, fn) {
  registry.push({ name, fn });
}

/** Глубокое сравнение через JSON.stringify. */
export function eq(actual, expected, msg = '') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    throw new Error(`${msg ? msg + ': ' : ''}ожидалось ${e}, получено ${a}`);
  }
}

/** Числа равны с относительным допуском: |a − e| ≤ tol·max(1, |e|). */
export function close(actual, expected, tol = 1e-4, msg = '') {
  const ok = typeof actual === 'number' &&
    Math.abs(actual - expected) <= tol * Math.max(1, Math.abs(expected));
  if (!ok) {
    throw new Error(`${msg ? msg + ': ' : ''}ожидалось ${expected} (±${tol}), получено ${actual}`);
  }
}

/** Условие истинно. */
export function ok(cond, msg = 'условие ложно') {
  if (!cond) throw new Error(msg);
}
