// STUB: заменит TZ-B3
// Формулы-учебник (docs/ARCHITECTURE.md §12).

export const FORMULAS = [];

/** @param {string} id */
export function formulaById(id) {
  return FORMULAS.find((f) => f.id === id);
}

/** @returns {{unlocked: object[], locked: object[]}} */
export function formulasFor(type, unlockedSet) {
  return { unlocked: [], locked: [] };
}
