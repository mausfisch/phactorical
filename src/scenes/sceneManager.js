// Реестр и переключение сцен (docs/ARCHITECTURE.md §9). Владелец — TZ-00.
// Сцена: { enter(state, arg), exit(state), update(state, dt), draw(ctx, state) }.

const registry = {};
let active = null;

/** Регистрирует сцену под именем. */
export function registerScene(name, scene) {
  registry[name] = scene;
}

/**
 * Выход из текущей сцены, вход в новую. Безопасен для вызова изнутри enter:
 * последний вызов побеждает.
 */
export function setScene(state, name, arg) {
  const next = registry[name];
  if (!next) throw new Error(`Нет сцены «${name}»`);
  const prev = active ? registry[active] : null;
  if (prev && prev.exit) prev.exit(state);
  active = name;
  state.scene = name;
  if (next.enter) next.enter(state, arg);
}

/** Текущая сцена по state.scene или null. */
export function currentScene(state) {
  return registry[state.scene] || null;
}
