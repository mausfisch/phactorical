// Рецепты обработки — физические пороги, а не готовые станки (TZ-B7 §4). Владелец — TZ-B7.
// Любая машина, головка которой выдаёт нужную физику, рецепт берёт.

/** Все виды предметов на лентах и складах. */
export const ITEMS_ALL = ['ore', 'coal', 'parts', 'plate', 'gear', 'bar'];

export const ITEM_NAMES = { ore: 'Руда', coal: 'Уголь', parts: 'Детали', plate: 'Пластины', gear: 'Шестерни', bar: 'Прутки' };

/**
 * Recipe = { id, name, head, input:{item,kg}, output:{item,kg}, needs, workJ? , revs? }
 *   ram:        F_min [Н] на последних s_w [м] хода — работа на штамповку workJ = F_min·s_w
 *   hammerhead: E_min [Дж] — энергия одного удара
 *   bit:        M_min [Н·м] при omega_min [рад/с], revs — оборотов резца на одну деталь
 */
export const RECIPES = {
  stamp: {
    id: 'stamp', name: 'Штамповка', head: 'ram',
    input: { item: 'ore', kg: 1 }, output: { item: 'plate', kg: 0.8 },
    needs: { F_min: 40e3, s_w: 0.05 }, workJ: 40e3 * 0.05,
  },
  forge: {
    id: 'forge', name: 'Ковка', head: 'hammerhead',
    input: { item: 'plate', kg: 0.8 }, output: { item: 'parts', kg: 0.8 },
    needs: { E_min: 500 },
  },
  cutgear: {
    id: 'cutgear', name: 'Нарезка зубьев', head: 'bit', op: 'зубья',
    input: { item: 'parts', kg: 0.8 }, output: { item: 'gear', kg: 0.7 },
    needs: { M_min: 150, omega_min: 3 }, revs: 12,
  },
  turn: {
    id: 'turn', name: 'Проточка', head: 'bit', op: 'проточка',
    input: { item: 'ore', kg: 1 }, output: { item: 'bar', kg: 0.9 },
    needs: { M_min: 80, omega_min: 8 }, revs: 20,
  },
};

/** Рецепт головки (у резца — по выбранной операции). */
export function recipeFor(headType, params = {}) {
  if (headType === 'bit') return Object.values(RECIPES).find((r) => r.head === 'bit' && r.op === (params.op || 'зубья')) || null;
  return Object.values(RECIPES).find((r) => r.head === headType) || null;
}
