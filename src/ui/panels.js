// Реестр кастомных блоков инспектора (например, pV-диаграмма паровой машины). Владелец — TZ-A2.

const registry = {};

/**
 * @param {string} type тип компонента
 * @param {{mount:(el, state, x, y)=>void, update:(el, state, x, y)=>void, unmount:(el)=>void}} panel
 */
export function registerPanel(type, panel) {
  registry[type] = panel;
}

export function getPanel(type) {
  return registry[type];
}
