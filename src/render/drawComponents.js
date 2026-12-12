// STUB: заменит TZ-A1
// Отрисовка компонентов, значки палитры, опорные точки для векторов.

export function drawTile(ctx, view, tile, x, y, res, t) {}

export function drawIcon(ctx, type, size) {}

/** @returns {Object<string, {x:number, y:number, z:number}>} */
export function getAnchors(tile, x, y, res, t) {
  return { top: { x: x + 0.5, y: y + 0.5, z: 1 } };
}
