// Отмена и повтор (TZ-A8 T2). Действие — набор клеток «было → стало».
// placement.js и инспектор зовут touch(state, x, y) перед изменением клетки. Без открытой
// группы touch открывает неявную; flush() каждый кадр закрывает её — одно действие на кадр.
// Протягивание линии и вставка открывают группу явно: begin() … commit().

import { craftMode, stock } from '../economy.js';

const LIMIT = 200;

const clone = (t) => (t ? JSON.parse(JSON.stringify(t)) : null);

function hist(state) {
  if (!state.history) state.history = { undo: [], redo: [], open: null };
  return state.history;
}

/** Открыть явную группу (жест пользователя: протягивание, вставка, удаление области). */
export function begin(state, label = '') {
  const h = hist(state);
  if (h.open && !h.open.implicit) return;
  if (h.open) commit(state);
  h.open = { label, cells: new Map(), implicit: false, mergeKey: null };
}

/** Запомнить клетку до изменения. mergeKey — подряд идущие действия с тем же ключом сливаются. */
export function touch(state, x, y, mergeKey = null) {
  const h = hist(state);
  if (!h.open) h.open = { label: '', cells: new Map(), implicit: true, mergeKey };
  const k = y * state.grid.w + x;
  if (!h.open.cells.has(k)) h.open.cells.set(k, { x, y, before: clone(state.grid.tiles[k]) });
}

/** Закрыть группу: записать «стало», отбросить неизменённые клетки. */
export function commit(state) {
  const h = hist(state);
  const g = h.open;
  h.open = null;
  if (!g) return false;
  const cells = [];
  for (const [k, c] of g.cells) {
    const after = clone(state.grid.tiles[k]);
    if (JSON.stringify(after) !== JSON.stringify(c.before)) cells.push({ ...c, after });
  }
  if (!cells.length) return false;
  const last = h.undo[h.undo.length - 1];
  if (g.mergeKey && last && last.mergeKey === g.mergeKey) {
    for (const c of cells) {
      const same = last.cells.find((d) => d.x === c.x && d.y === c.y);
      if (same) same.after = c.after;
      else last.cells.push(c);
    }
  } else {
    h.undo.push({ label: g.label, mergeKey: g.mergeKey, cells });
    if (h.undo.length > LIMIT) h.undo.shift();
  }
  h.redo = [];
  return true;
}

/** Каждый кадр: закрыть неявную группу. */
export function flush(state) {
  const h = state.history;
  if (h && h.open && h.open.implicit) commit(state);
}

function apply(state, group, key) {
  const { w } = state.grid;
  for (const c of group.cells) {
    const before = state.grid.tiles[c.y * w + c.x];
    const t = clone(c[key]);
    state.grid.tiles[c.y * w + c.x] = t;
    if (!before && t) state.events.push({ type: 'placed', x: c.x, y: c.y, tileType: t.type });
    else if (before && !t) state.events.push({ type: 'removed', x: c.x, y: c.y, tileType: before.type });
  }
  if (state.selected && !state.grid.tiles[state.selected.y * w + state.selected.x]) state.selected = null;
}

function craftFits(state, group, side) {
  if (!craftMode(state.level)) return true;
  const { w, tiles } = state.grid;
  const nextTiles = tiles.slice();
  for (const cell of group.cells) nextTiles[cell.y * w + cell.x] = cell[side];
  const projected = stock({ ...state, grid: { ...state.grid, tiles: nextTiles } });
  if (Object.values(projected).every((n) => n >= -1e-9)) return true;
  const { x, y } = group.cells[0];
  state.events.push({ type: 'place_denied', x, y, reason: 'Не хватает материалов' });
  return false;
}

export function canUndo(state) {
  return !!(state.history && state.history.undo.length);
}

/** Отменить последнее действие. */
export function undo(state) {
  const h = hist(state);
  if (h.open) commit(state);
  const g = h.undo.at(-1);
  if (!g || !craftFits(state, g, 'before')) return false;
  h.undo.pop();
  apply(state, g, 'before');
  h.redo.push(g);
  state.events.push({ type: 'undo' });
  return true;
}

/** Повторить отменённое. */
export function redo(state) {
  const h = hist(state);
  const g = h.redo.at(-1);
  if (!g || !craftFits(state, g, 'after')) return false;
  h.redo.pop();
  apply(state, g, 'after');
  h.undo.push(g);
  state.events.push({ type: 'redo' });
  return true;
}
