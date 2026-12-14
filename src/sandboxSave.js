// Локальные слоты песочницы. Каждое зерно свободной игры имеет своё сохранение.
import { COMPONENTS, makeTile } from './components.js';
import { ITEM_NAMES } from './recipes.js';
import { ecoOf, plots } from './sandboxEco.js';
import { getTile, key, setTile } from './state.js';

const PREFIX = 'phactorical.world.v1.';
const LAST_SEED = PREFIX + 'last-free';
const MODES = new Set(['sandbox', 'free', 'polygon']);

function storageBackend(backend) {
  return backend === undefined ? globalThis.localStorage : backend;
}

function slot(id, seed) {
  return PREFIX + (id === 'free' ? id + '.' + seed : id);
}

/** Допустимое зерно ссылки или слота. null обозначает отсутствие зерна. */
export function parseSeed(value) {
  if (typeof value === 'string' && !/^\d+$/.test(value)) return null;
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 0xffffffff ? n : null;
}

/** Сохранённое зерно для кнопки «Продолжить». */
export function lastFreeSeed(backend) {
  try {
    return parseSeed(storageBackend(backend)?.getItem(LAST_SEED));
  } catch {
    return null;
  }
}

/** Прочитать отдельный мир, оставляя несовместимые сохранения без изменений. */
export function readSandbox(id, seed, backend) {
  if (!MODES.has(id)) return null;
  try {
    const data = JSON.parse(storageBackend(backend)?.getItem(slot(id, seed)) || 'null');
    return data?.version === 1 && data.id === id && (id !== 'free' || data.seed === seed) ? data : null;
  } catch {
    return null;
  }
}

function counts(raw) {
  return Object.fromEntries(Object.keys(ITEM_NAMES).filter((item) => Number.isFinite(raw?.[item]) && raw[item] > 0)
    .map((item) => [item, raw[item]]));
}

/** Записать карту, склад, рынок и положение камеры для текущей песочницы. */
export function saveSandbox(state, backend) {
  const { level, grid, sim, camera } = state;
  if (!MODES.has(level?.id)) return false;
  try {
    const storage = storageBackend(backend);
    if (!storage) return false;
    const tiles = [];
    const bins = {};
    for (let i = 0; i < grid.tiles.length; i++) {
      const tile = grid.tiles[i];
      if (!tile) continue;
      if (!tile.locked) tiles.push({ i, type: tile.type, rot: tile.rot, params: tile.params, broken: tile.broken, seized: tile.seized });
      if (tile.type === 'storage') {
        const k = key(i % grid.w, Math.floor(i / grid.w));
        bins[k] = counts(sim.tiles[k]?.info?.totals);
      }
    }
    const data = { version: 1, id: level.id, seed: level.seed, w: grid.w, h: grid.h, tiles, bins, stock: counts(sim.storage.totals),
      eco: level.freeBuild ? null : ecoOf(state), camera: { x: camera.x, y: camera.y, zoom: camera.zoom } };
    storage.setItem(slot(level.id, level.seed), JSON.stringify(data));
    if (level.id === 'free') storage.setItem(LAST_SEED, String(level.seed));
    return true;
  } catch {
    return false;
  }
}

/** Восстановить данные после создания исходного рельефа и заблокированных объектов карты. */
export function restoreSandbox(state, data) {
  const { grid, level, sim } = state;
  if (!data || data.w !== grid.w || data.h !== grid.h || !Array.isArray(data.tiles)) return false;
  for (const saved of data.tiles) {
    if (!saved || !Number.isInteger(saved.i) || saved.i < 0 || saved.i >= grid.tiles.length || grid.tiles[saved.i]) continue;
    if (!level.palette.includes(saved.type) || !COMPONENTS[saved.type]) continue;
    const x = saved.i % grid.w;
    const y = Math.floor(saved.i / grid.w);
    const tile = makeTile(saved.type, Number.isInteger(saved.rot) ? ((saved.rot % 4) + 4) % 4 : 0, saved.params || {});
    if (saved.broken?.reason) tile.broken = { reason: String(saved.broken.reason) };
    if (saved.seized) tile.seized = true;
    setTile(state, x, y, tile);
  }
  sim.storage.totals = counts(data.stock);
  for (const [k, amount] of Object.entries(data.bins || {})) {
    const [x, y] = k.split(',').map(Number);
    if (Number.isInteger(x) && Number.isInteger(y) && getTile(state, x, y)?.type === 'storage') {
      sim.tiles[key(x, y)] = { info: { totals: counts(amount) } };
    }
  }
  if (data.eco && !level.freeBuild) {
    const base = ecoOf(state);
    const allowed = new Set(plots(state).map((plot) => plot.key));
    const money = (value) => Number.isFinite(value) ? Math.max(0, value) : 0;
    base.sold = counts(data.eco.sold);
    base.earned = money(data.eco.earned);
    base.spent = Math.min(base.earned, money(data.eco.spent));
    if (Array.isArray(data.eco.plots)) base.plots = [...new Set([...base.plots, ...data.eco.plots.filter((plot) => allowed.has(plot))])];
    if (Array.isArray(data.eco.research)) base.research = data.eco.research.filter((id) => typeof id === 'string');
    base.figurine = data.eco.figurine === true;
  }
  if ([data.camera?.x, data.camera?.y, data.camera?.zoom].every(Number.isFinite)) state.ui.resumeCamera = data.camera;
  return true;
}
