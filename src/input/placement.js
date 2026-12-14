// Правила установки, удаления и поворота (чистые функции). Владелец — TZ-A1.
import { COMPONENTS, makeTile } from '../components.js';
import { getTile, setTile, getTerrain, inBounds } from '../state.js';
import { touch } from '../edit/history.js';
import { canAfford, costOf, craftShort } from '../economy.js';
import { cellOwned } from '../sandboxEco.js';
import { ITEM_NAMES } from '../recipes.js';

const NEEDS = { ore: 'Нужна руда', river: 'Только на реке', dock: 'Только у пристани' };
// TZ-A10: ошибка объясняет, куда можно (HIG: что случилось и как исправить)
const WHERE = { ground: 'землю', ore: 'руду', river: 'реку', dock: 'пристань' };
const whereList = (list) => {
  const w = list.map((t) => WHERE[t]).filter(Boolean);
  return w.length > 1 ? `${w.slice(0, -1).join(', ')} или ${w[w.length - 1]}` : w[0] || '';
};

/**
 * Можно ли поставить компонент. Проверки идут в порядке из TZ-A1, задача 2.
 * @returns {{ok:boolean, reason:string}}
 */
export function canPlace(state, type, x, y, rot) {
  const def = COMPONENTS[type];
  if (!inBounds(state, x, y)) return { ok: false, reason: 'За краем карты' };
  if (!def || (!def.placeable && !(type === 'storage' && state.level?.sandbox))) return { ok: false, reason: 'Этот объект нельзя ставить' };
  const palette = state.level && state.level.palette;
  if (!palette || !palette.includes(type)) return { ok: false, reason: 'Ещё не открыто' };
  if (getTile(state, x, y)) return { ok: false, reason: 'Клетка занята' };
  const terrain = getTerrain(state, x, y);
  if (terrain === 'rock') return { ok: false, reason: 'Здесь скала' };
  const kind = terrainKind(terrain);
  if (!def.placeOn.includes(kind)) {
    const need = def.placeOn.find((t) => NEEDS[t]);
    return { ok: false, reason: need && def.placeOn.length === 1 ? NEEDS[need] : `${def.name} ставится только на ${whereList(def.placeOn)}` };
  }
  if (!cellOwned(state, x, y)) return { ok: false, reason: 'Участок не куплен' }; // 13.12: участки песочницы
  if (!canAfford(state, costOf(type))) return { ok: false, reason: 'Не хватает бюджета' }; // 13.12: бюджет глав
  const short = craftShort(state, type); // 13.12: песочница строится из произведённого
  if (short) return { ok: false, reason: `Не хватает: ${ITEM_NAMES[short.item] || short.item}` };
  return { ok: true, reason: '' };
}

/** Медь, бокситы, угольный пласт (TZ-B9) — для установки это «руда». */
export function terrainKind(terrain) {
  return terrain === 'cu' || terrain === 'al' || terrain === 'coalbed' ? 'ore' : terrain;
}

/** Ставит компонент; при отказе пушит place_denied. */
export function place(state, type, x, y, rot) {
  const check = canPlace(state, type, x, y, rot);
  if (!check.ok) {
    state.events.push({ type: 'place_denied', x, y, reason: check.reason });
    return false;
  }
  touch(state, x, y); // история отмены (TZ-A8)
  setTile(state, x, y, makeTile(type, rot));
  state.events.push({ type: 'placed', x, y, tileType: type });
  return true;
}

/** Удаляет компонент (кроме заблокированных частей карты). */
export function remove(state, x, y) {
  const tile = getTile(state, x, y);
  if (!tile) return false;
  if (tile.locked) {
    state.events.push({ type: 'place_denied', x, y, reason: 'Это часть карты' });
    return false;
  }
  touch(state, x, y);
  setTile(state, x, y, null);
  if (state.selected && state.selected.x === x && state.selected.y === y) state.selected = null;
  state.events.push({ type: 'removed', x, y, tileType: tile.type });
  return true;
}

/** Поворачивает компонент на 90° по часовой. */
export function rotate(state, x, y) {
  const tile = getTile(state, x, y);
  if (!tile || tile.locked) return false;
  touch(state, x, y);
  tile.rot = (tile.rot + 1) % 4;
  state.events.push({ type: 'rotated', x, y });
  return true;
}

/**
 * Прямая от (x0,y0) по доминирующей оси до проекции (x1,y1).
 * @returns {{cells:{x:number,y:number}[], rot:number}} rot — направление движения
 */
export function lineCells(x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const cells = [];
  if (Math.abs(dx) >= Math.abs(dy)) {
    const step = dx >= 0 ? 1 : -1;
    for (let i = 0; i <= Math.abs(dx); i++) cells.push({ x: x0 + i * step, y: y0 });
    return { cells, rot: step > 0 ? 0 : 2 };
  }
  const step = dy > 0 ? 1 : -1;
  for (let i = 0; i <= Math.abs(dy); i++) cells.push({ x: x0, y: y0 + i * step });
  return { cells, rot: step > 0 ? 1 : 3 };
}
