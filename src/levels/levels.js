// Загрузчик уровней (docs/ARCHITECTURE.md §11). Владелец — TZ-B3.
import ch1 from './ch1.js';
import ch2 from './ch2.js';
import ch3 from './ch3.js';
import ch4 from './ch4.js';
import sandbox from './sandbox.js';
import { free, polygon, freeLevel } from './free.js';
import { LAB_LEVELS } from './labs.js';
import { resetLevelState, emptySim, setTile } from '../state.js';
import { makeTile } from '../components.js';
import { onLevelLoaded } from './progression.js';

/** Уровни по порядку; null — глава ещё не готова (её заполнит своё ТЗ). */
export const LEVELS = [ch1, ch2, ch3, ch4];

const TERRAIN = { '.': 'ground', '~': 'river', o: 'ore', '#': 'rock', D: 'dock', S: 'ground', C: 'dock', c: 'cu', b: 'al', k: 'coalbed' }; // c, b, k — TZ-B9
const PREPLACED = { S: 'storage', C: 'coaldock' };

/** Уровни вне цепочки глав (TZ-A8): песочница. */
export const EXTRA = [sandbox, free, polygon, ...LAB_LEVELS];

/** @param {string} id */
export function getLevel(id) {
  return LEVELS.find((l) => l && l.id === id) || EXTRA.find((l) => l.id === id);
}

/**
 * Разбор ASCII-карты.
 * @param {string[]} lines
 * @returns {{w:number, h:number, terrain:string[], preplaced:{x:number,y:number,type:string,rot:number}[]}}
 */
export function parseMap(lines) {
  const h = lines.length;
  const w = Math.max(0, ...lines.map((l) => l.length));
  const terrain = [];
  const preplaced = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = lines[y][x] || '.';
      terrain.push(TERRAIN[ch] || 'ground');
      if (PREPLACED[ch]) preplaced.push({ x, y, type: PREPLACED[ch], rot: 0 });
    }
  }
  return { w, h, terrain, preplaced };
}

/** Загружает уровень в state. */
export function loadLevel(state, id, { seed = 0 } = {}) {
  const level = id === 'free' ? freeLevel(seed) : getLevel(id);
  if (!level) throw new Error(`Нет уровня ${id}`);
  resetLevelState(state);
  const pm = parseMap(level.map);
  state.grid = { w: pm.w, h: pm.h, terrain: pm.terrain, tiles: new Array(pm.w * pm.h).fill(null) };
  for (const t of [...pm.preplaced, ...(level.preplaced || [])]) {
    setTile(state, t.x, t.y, { ...makeTile(t.type, t.rot || 0, t.params || {}), locked: true });
  }
  state.level = level;
  state.eco = null;
  if (level.richness) state.grid.richness = level.richness;
  state.camera = { x: pm.w / 2, y: pm.h / 2, zoom: 1 };
  state.sim = emptySim();
  onLevelLoaded(state);
}

/** Ставит список тайлов без проверок (для тестов и эталонов). */
export function applyTiles(state, tiles) {
  for (const t of tiles) setTile(state, t.x, t.y, makeTile(t.type, t.rot || 0, t.params || {}));
}
