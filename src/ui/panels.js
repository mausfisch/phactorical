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

// ── Боковые панели песочницы (TZ-A8): чертежи (B) и статистика (T); открыта одна за раз ──
const side = { blueprints: false, stats: false };

/** Открыть/закрыть боковую панель; force — явное состояние. */
export function togglePanel(id, force) {
  const next = force ?? !side[id];
  for (const k of Object.keys(side)) side[k] = false;
  side[id] = next;
}

export function isPanelOpen(id) {
  return !!side[id];
}
