// Бюджет глав (13.12, просьба человека): детали стоят денег, у главы — бюджет.
// Цена — по «весу» детали: сколько металла и работы в ней. Потрачено = сумма цен всего, что игрок поставил
// (заготовки карты бесплатны), плюс улучшения. Снос возвращает цену целиком — экспериментировать не страшно.
// Чистые функции, без DOM.
import { COMPONENTS } from './components.js';

export const COST = {
  shaft: 2, bridge: 4, belt: 2, beltdrive: 10, pole: 6, lamp: 4,
  bevel: 8, tee: 8, gearbox: 15, clutch: 12, flywheel: 20, lever2: 10, crankslider: 14, cam: 14, screw: 16,
  crank: 15, waterwheel: 40, windmill: 35, steam: 60, generator: 40,
  hoist: 25, drill: 30, press: 40, brake: 12, ram: 20, hammerhead: 20, bit: 20,
  smelter: 50, electrolyzer: 60, rollmill: 50, wiredraw: 45, assembler: 70,
  tpp_boiler: 80, tpp_turbine: 90, tpp_gen: 70, tpp_tower: 60, storage: 0, coaldock: 0,
};
export const UP_COST = { bearings: 8, alloy: 12, fins: 6, carbide: 15, buckets: 20, airfoil: 18 };

export function costOf(type) {
  return COST[type] ?? 10;
}

/** Цена набора деталей ({type, params}[]). */
export function costOfTiles(tiles) {
  let s = 0;
  for (const t of tiles) {
    if (!t || t.locked || !COMPONENTS[t.type] || !COMPONENTS[t.type].placeable) continue;
    s += costOf(t.type);
    const mods = (t.params && t.params.mods) || '';
    for (const m of String(mods).split(',').filter(Boolean)) s += UP_COST[m] || 0;
  }
  return s;
}

const cache = new WeakMap();
/**
 * Бюджет главы: level.budget, иначе цена эталонного решения × 1,3, вверх до десятков.
 * В песочнице бюджета нет (null).
 */
export function levelBudget(level) {
  if (!level || level.sandbox || !level.solution) return null;
  if (level.budget != null) return level.budget;
  if (!cache.has(level)) cache.set(level, Math.ceil((costOfTiles(level.solution) * 1.3) / 10) * 10);
  return cache.get(level);
}

export function spent(state) {
  return costOfTiles(state.grid ? state.grid.tiles : []);
}

/** Сколько осталось (Infinity — бюджета нет). */
export function moneyLeft(state) {
  const b = levelBudget(state.level);
  return b == null ? Infinity : b - spent(state);
}

/** Хватит ли денег ещё на extra. */
export function canAfford(state, extra) {
  return moneyLeft(state) >= extra;
}

// ── песочница: детали крафтятся из произведённого (13.12, просьба человека) ──
// Цена — в предметах со склада: кг, у деталей (parts) — штуки. Стартовый набор — на первую шахту и молот.
// Доступно = набор + всё, что привезено на склады, − цена всего построенного. Снос возвращает всё.
export const CRAFT = {
  crank: { ore: 5 }, shaft: { parts: 1 }, bridge: { parts: 2 }, belt: { ore: 2 }, beltdrive: { parts: 3 }, storage: { ore: 10 },
  hoist: { parts: 4 }, drill: { parts: 6 }, gearbox: { parts: 4 }, bevel: { parts: 2 }, tee: { parts: 2 }, clutch: { parts: 3 },
  flywheel: { parts: 6, ore: 10 }, waterwheel: { ore: 20, parts: 4 }, windmill: { parts: 8 }, press: { ore: 20, parts: 4 },
  brake: { parts: 2 }, lever2: { parts: 3 }, crankslider: { parts: 3 }, cam: { parts: 3 }, screw: { parts: 3 }, ram: { parts: 3 },
  hammerhead: { parts: 3 }, bit: { parts: 3 },
  smelter: { ore: 30, parts: 6 }, steam: { iron: 10, parts: 6 }, generator: { iron: 8, wire: 2 }, pole: { iron: 1, wire: 1 },
  lamp: { iron: 0.5, wire: 0.5 }, rollmill: { iron: 15, parts: 8 }, wiredraw: { iron: 10, parts: 6 }, electrolyzer: { iron: 15, parts: 10 },
  assembler: { sheet: 10, gear: 10 }, tpp_boiler: { iron: 30, sheet: 10 }, tpp_turbine: { sheet: 20, gear: 10 },
  tpp_gen: { wire: 10, sheet: 10 }, tpp_tower: { iron: 40 },
};
export const START_KIT = { ore: 60, parts: 30 };
// улучшения в песочнице тоже из произведённого (13.12): подшипники — детали, сталь и рёбра — железо,
// твёрдый сплав — железо и детали, ковши и профиль — листы
export const UP_CRAFT = {
  bearings: { parts: 2 }, alloy: { iron: 4 }, fins: { iron: 2 },
  carbide: { iron: 6, parts: 4 }, buckets: { sheet: 4, parts: 2 }, airfoil: { sheet: 6 },
};

const PART_KG = 2; // C.ORE_PER_PART: на складе детали лежат в кг
const toKg = (item, n) => (item === 'parts' ? n * PART_KG : n);

/** Крафт включён: песочница без бюджета. */
export function craftMode(level) {
  return !!(level && level.sandbox && !level.freeBuild);
}

/** Вычесть цену конструкции и её улучшений из запасов в единицах симуляции. */
export function debitCraft(out, tile) {
  if (!tile || tile.locked) return;
  for (const [item, value] of Object.entries(CRAFT[tile.type] || {})) out[item] = (out[item] || 0) - toKg(item, value);
  const mods = String(tile.params?.mods || '').split(',').filter(Boolean);
  for (const mod of mods) for (const [item, value] of Object.entries(UP_CRAFT[mod] || {})) {
    out[item] = (out[item] || 0) - toKg(item, value);
  }
}

/** Сколько предмета доступно для стройки (кг; детали — в кг). */
export function stock(state) {
  const totals = (state.sim && state.sim.storage && state.sim.storage.totals) || {};
  const out = {};
  for (const [k, v] of Object.entries(START_KIT)) out[k] = toKg(k, v);
  for (const [k, v] of Object.entries(totals)) out[k] = (out[k] || 0) + v;
  for (const t of state.grid?.tiles || []) debitCraft(out, t);
  // проданное за жетоны (13.12) уходит со склада
  const sold = state.eco && state.level && state.eco.level === state.level.id ? state.eco.sold : null;
  if (sold) for (const [k, v] of Object.entries(sold)) out[k] = (out[k] || 0) - v;
  return out;
}

/** Чего не хватает на тип (null — хватает). */
export function craftShort(state, type, count = 1, available = null) {
  if (!craftMode(state.level)) return null;
  const st = available || stock(state);
  for (const [k, n] of Object.entries(CRAFT[type] || {})) if ((st[k] || 0) + 1e-9 < toKg(k, n) * count) return { item: k, need: n * count, have: k === 'parts' ? (st[k] || 0) / PART_KG : st[k] || 0 };
  return null;
}

/** Чего не хватает на улучшение id в песочнице (null — хватает или не песочница). */
export function upCraftShort(state, id) {
  if (!craftMode(state.level)) return null;
  const st = stock(state);
  for (const [k, n] of Object.entries(UP_CRAFT[id] || {})) if ((st[k] || 0) + 1e-9 < toKg(k, n)) return { item: k, need: n, have: k === 'parts' ? (st[k] || 0) / PART_KG : st[k] || 0 };
  return null;
}
