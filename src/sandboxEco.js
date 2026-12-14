// Цель песочницы (13.12, просьба Skav): продаёшь произведённое за жетоны, на жетоны покупаешь участки карты
// (как в Forager), исследования улучшений и фигурку. Чистые функции, без DOM; состояние — state.eco.
import { stock } from './economy.js';

/** Участок карты: 12×8 клеток. Песочница 48×32 — это 4×4 участка. */
export const PLOT_W = 12;
export const PLOT_H = 8;
/** Стартовый участок — тот, где склад (24, 15). */
export const START_PLOT = '2,1';

/** Цена продажи, жетонов за кг (детали — за штуку). Чем дальше по цепочке, тем дороже. */
export const SELL = {
  ore: 0.2, coal: 0.3, cu_ore: 0.4, bauxite: 0.5, parts: 1.5, iron: 1, copper: 2, cu_pure: 3, aluminium: 10,
  sheet: 2, wire: 3, gear: 3, plate: 2, bar: 2, motor: 25, frame: 20, pump: 30,
};
const PART_KG = 2;

/** Исследования: открывают улучшения в мастерской песочницы. */
export const RESEARCH = {
  bearings: { price: 40 }, fins: { price: 30 }, alloy: { price: 60 },
  carbide: { price: 80 }, buckets: { price: 80 }, airfoil: { price: 90 },
};
export const FIGURINE_PRICE = 600;

/** Состояние экономики песочницы (создаётся при первом обращении, сбрасывается с уровнем). */
export function ecoOf(state) {
  const lv = state.level && state.level.id;
  if (!state.eco || state.eco.level !== lv) state.eco = { level: lv, sold: {}, earned: 0, spent: 0, plots: [state.level?.start ? plotKey(state.level.start.x, state.level.start.y) : START_PLOT], research: [], figurine: false };
  return state.eco;
}

export const ecoOn = (state) => !!(state.level && state.level.sandbox && !state.level.freeBuild);

export function tokens(state) {
  const e = ecoOf(state);
  return Math.floor(Math.max(0, e.earned - e.spent + 1e-9));
}

export const plotKey = (x, y) => `${Math.floor(x / PLOT_W)},${Math.floor(y / PLOT_H)}`;

/** Можно ли строить в клетке: вне песочницы — всегда; в песочнице — только на купленных участках. */
export function cellOwned(state, x, y) {
  if (!ecoOn(state)) return true;
  return ecoOf(state).plots.includes(plotKey(x, y));
}

/** Все участки карты: { key, px, py, owned, buyable, price }. */
export function plots(state) {
  const g = state.grid;
  const e = ecoOf(state);
  const cols = Math.ceil(g.w / PLOT_W);
  const rows = Math.ceil(g.h / PLOT_H);
  const price = plotPrice(state);
  const ownedPlots = new Set(e.plots);
  const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const out = [];
  for (let py = 0; py < rows; py++) {
    for (let px = 0; px < cols; px++) {
      const key = `${px},${py}`;
      const owned = ownedPlots.has(key);
      const buyable = !owned && neighbors.some(([dx, dy]) => ownedPlots.has(`${px + dx},${py + dy}`));
      out.push({ key, px, py, owned, buyable, price });
    }
  }
  return out;
}

/** Цена следующего участка: 60, потом каждый в 1,5 раза дороже. */
export function plotPrice(state) {
  return Math.round(60 * 1.5 ** (ecoOf(state).plots.length - 1));
}

function pay(state, price) {
  if (tokens(state) < price) return false;
  ecoOf(state).spent += price;
  return true;
}

export function buyPlot(state, key) {
  const p = plots(state).find((q) => q.key === key);
  if (!p || !p.buyable || !pay(state, p.price)) return false;
  ecoOf(state).plots.push(key);
  state.events.push({ type: 'plot_bought', key });
  return true;
}

export function buyResearch(state, id) {
  const e = ecoOf(state);
  if (!RESEARCH[id] || e.research.includes(id) || !pay(state, RESEARCH[id].price)) return false;
  e.research.push(id);
  state.events.push({ type: 'research_done', id });
  return true;
}

/** Открыто ли улучшение: вне песочницы — всегда, в песочнице — после исследования. */
export function researched(state, id) {
  return !ecoOn(state) || ecoOf(state).research.includes(id);
}

export function buyFigurine(state) {
  const e = ecoOf(state);
  if (e.figurine || !pay(state, FIGURINE_PRICE)) return false;
  e.figurine = true;
  state.events.push({ type: 'figurine_bought' });
  return true;
}

/** Сколько предмета можно продать (кг; детали — штуки): то, что есть на складе сверх нужного на постройки. */
export function sellable(state, item, available = stock(state)) {
  return wholeTradeAmount(item, Math.max(0, available[item] || 0));
}

function wholeTradeAmount(item, kg) {
  return item === 'parts' ? Math.floor(kg / PART_KG + 1e-9) : Math.floor(kg * 10 + 1e-9) / 10;
}

/** Продать n единиц (кг; детали — штуки). */
export function sell(state, item, n) {
  if (!ecoOn(state) || !Object.hasOwn(SELL, item)) return 0;
  const have = sellable(state, item);
  const q = item === 'parts' ? Math.min(have, Math.floor(n)) : Math.floor(Math.min(have, n) * 10 + 1e-9) / 10;
  if (!(q > 0)) return 0;
  const e = ecoOf(state);
  e.sold[item] = (e.sold[item] || 0) + (item === 'parts' ? q * PART_KG : q);
  e.earned += q * SELL[item];
  state.events.push({ type: 'sold', item, n: q });
  return q;
}

/** Количество ранее проданного, которое можно выкупить на текущий баланс. */
export function buybackAmount(state, item) {
  if (!ecoOn(state) || !Object.hasOwn(SELL, item)) return 0;
  const e = ecoOf(state);
  const kgPerUnit = item === 'parts' ? PART_KG : 1;
  const availableKg = Math.max(0, e.earned - e.spent) * kgPerUnit / SELL[item];
  return wholeTradeAmount(item, Math.min(e.sold[item] || 0, availableKg));
}

/** Вернуть проданные материалы по той же цене, списав жетоны. */
export function buyback(state, item) {
  const n = buybackAmount(state, item);
  if (n <= 0) return 0;
  const e = ecoOf(state);
  e.sold[item] = Math.max(0, e.sold[item] - n * (item === 'parts' ? PART_KG : 1));
  e.earned = Math.max(e.spent, e.earned - n * SELL[item]);
  return n;
}
