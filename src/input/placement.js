// STUB: заменит TZ-A1
// Правила установки, удаления и поворота (чистые функции).

export function canPlace(state, type, x, y, rot) {
  return { ok: false, reason: 'STUB' };
}

export function place(state, type, x, y, rot) {
  return false;
}

export function remove(state, x, y) {
  return false;
}

export function rotate(state, x, y) {
  return false;
}

export function lineCells(x0, y0, x1, y1) {
  return { cells: [{ x: x0, y: y0 }], rot: 0 };
}
