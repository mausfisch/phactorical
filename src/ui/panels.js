// STUB: заменит TZ-A2
// Реестр кастомных блоков инспектора (например, pV-диаграмма паровой машины).

const registry = {};

/** @param {string} type @param {{mount:Function, update:Function, unmount:Function}} panel */
export function registerPanel(type, panel) {
  registry[type] = panel;
}

export function getPanel(type) {
  return registry[type];
}
