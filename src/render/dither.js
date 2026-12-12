// Дизеринг вместо прозрачности (TZ-A7 §2.8): маска Байера 4×4, 17 уровней.
// Так «растворялся» розовый на постере-референсе 1. DOM — только внутри функций.

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Маска уровня 0…16: массив из 16 булевых, ровно level истинных; уровни вложены. */
export function bayer4(level) {
  const l = Math.max(0, Math.min(16, Math.round(level)));
  return B4.map((v) => v < l);
}

const cache = new Map();

/**
 * Узор: клетки маски — цветом b, остальные — цветом a (a = null → прозрачно).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} level 0…16
 * @param {string|null} a @param {string|null} b
 * @param {number} [cell] размер клетки узора в пикселях
 */
export function ditherPattern(ctx, level, a, b, cell = 2) {
  const l = Math.max(0, Math.min(16, Math.round(level)));
  const k = `${l}|${a}|${b}|${cell}`;
  let pat = cache.get(k);
  if (pat) return pat;
  if (typeof document === 'undefined' || !ctx.createPattern) return b || a;
  const c = document.createElement('canvas');
  c.width = c.height = 4 * cell;
  const g = c.getContext('2d');
  const m = bayer4(l);
  for (let i = 0; i < 16; i++) {
    const col = m[i] ? b : a;
    if (!col) continue;
    g.fillStyle = col;
    g.fillRect((i % 4) * cell, Math.floor(i / 4) * cell, cell, cell);
  }
  pat = ctx.createPattern(c, 'repeat');
  if (cache.size > 512) cache.clear();
  cache.set(k, pat);
  return pat;
}
