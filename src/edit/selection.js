// Выделение области, буфер, вставка с поворотом (TZ-A8 T3). Чистые функции над state.
import { canAfford, costOfTiles, craftMode, stock, debitCraft } from '../economy.js';
import { researched } from '../sandboxEco.js';
import { modsOf } from '../upgrades.js';
import { getTile, inBounds } from '../state.js';
import { canPlace, place, remove } from '../input/placement.js';
import { begin, commit } from './history.js';

/** Левый верхний угол вставки: курсор — в центре буфера. */
export function pasteOrigin(clip, gx, gy) {
  return { x: gx - Math.floor((clip.w - 1) / 2), y: gy - Math.floor((clip.h - 1) / 2) };
}

/** Прямоугольник с упорядоченными углами. */
export function normRect(r) {
  return { x0: Math.min(r.x0, r.x1), y0: Math.min(r.y0, r.y1), x1: Math.max(r.x0, r.x1), y1: Math.max(r.y0, r.y1) };
}

/**
 * Копия области (заблокированные части карты не копируются).
 * @returns {{w:number, h:number, tiles:{dx:number, dy:number, type:string, rot:number, params:object}[]}}
 */
export function copyRegion(state, rect) {
  const r = normRect(rect);
  const tiles = [];
  for (let y = r.y0; y <= r.y1; y++) {
    for (let x = r.x0; x <= r.x1; x++) {
      const t = getTile(state, x, y);
      if (!t || t.locked) continue;
      tiles.push({ dx: x - r.x0, dy: y - r.y0, type: t.type, rot: t.rot, params: JSON.parse(JSON.stringify(t.params || {})) });
    }
  }
  return { w: r.x1 - r.x0 + 1, h: r.y1 - r.y0 + 1, tiles };
}

/** Поворот буфера на 90° по часовой: клетки, направления и порты вместе. */
export function rotateClip(clip) {
  return {
    w: clip.h,
    h: clip.w,
    tiles: clip.tiles.map((t) => ({ ...t, dx: clip.h - 1 - t.dy, dy: t.dx, rot: (t.rot + 1) % 4 })),
  };
}

/** Проверка вставки в (x0, y0) — левый верхний угол. bad — клетки и причины. */
export function canPaste(state, clip, x0, y0) {
  const bad = [];
  for (const t of clip.tiles) {
    const x = x0 + t.dx;
    const y = y0 + t.dy;
    const c = canPlace(state, t.type, x, y, t.rot);
    if (!c.ok) bad.push({ x, y, reason: c.reason });
  }
  // бюджет — на всю вставку разом, а не по одной детали
  if (!bad.length && !canAfford(state, costOfTiles(clip.tiles))) bad.push({ x: x0, y: y0, reason: 'Не хватает бюджета' });
  if (!bad.length && craftMode(state.level)) {
    // песочница: на всю вставку должно хватить предметов
    const st = stock(state);
    for (const t of clip.tiles) {
      if (modsOf(t).some((id) => !researched(state, id))) {
        bad.push({ x: x0 + t.dx, y: y0 + t.dy, reason: 'Сначала исследуй это улучшение на рынке' });
      }
      debitCraft(st, t);
    }
    if (Object.values(st).some((v) => v < -1e-9)) bad.push({ x: x0, y: y0, reason: 'Не хватает материалов' });
  }
  return { ok: bad.length === 0 && clip.tiles.length > 0, bad };
}

/** Вставка целиком одним действием истории; при любой проблеме — ничего не ставит. */
export function paste(state, clip, x0, y0) {
  if (!canPaste(state, clip, x0, y0).ok) return false;
  begin(state, 'paste');
  for (const t of clip.tiles) {
    const x = x0 + t.dx;
    const y = y0 + t.dy;
    place(state, t.type, x, y, t.rot);
    const tile = getTile(state, x, y);
    if (tile) tile.params = JSON.parse(JSON.stringify(t.params || {}));
  }
  commit(state);
  return true;
}

/** Удалить всё незаблокированное в области — одним действием. */
export function removeArea(state, rect) {
  const r = normRect(rect);
  begin(state, 'remove-area');
  for (let y = r.y0; y <= r.y1; y++) {
    for (let x = r.x0; x <= r.x1; x++) {
      if (inBounds(state, x, y) && getTile(state, x, y)) remove(state, x, y);
    }
  }
  commit(state);
}
