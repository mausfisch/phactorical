// Направления и стороны тайла. См. docs/ARCHITECTURE.md §4.
// dir: 0 = E (+x), 1 = S (+y), 2 = W (−x), 3 = N (−y).

export const DIRS = [
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: -1 },
];

const SIDE_OFFSET = { F: 0, R: 1, B: 2, L: 3 };
const SIDES = ['F', 'R', 'B', 'L'];

/** @param {number} dir @returns {number} противоположное направление */
export function opposite(dir) {
  return (dir + 2) % 4;
}

/**
 * Сторона тайла → направление на сетке.
 * @param {'F'|'R'|'B'|'L'} side @param {number} rot поворот тайла 0..3
 */
export function sideToDir(side, rot) {
  return (rot + SIDE_OFFSET[side]) % 4;
}

/**
 * Направление на сетке → сторона тайла.
 * @param {number} dir @param {number} rot
 * @returns {'F'|'R'|'B'|'L'}
 */
export function dirToSide(dir, rot) {
  return SIDES[(dir - rot + 4) % 4];
}

/** Соседняя клетка в направлении dir. */
export function neighbor(x, y, dir) {
  const d = DIRS[dir];
  return { x: x + d.dx, y: y + d.dy };
}
