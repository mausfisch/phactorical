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
export const UP_COST = { bearings: 8, alloy: 12, fins: 6 };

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
