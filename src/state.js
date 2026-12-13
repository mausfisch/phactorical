// Состояние игры. См. docs/ARCHITECTURE.md §5.

/** Пустой результат симуляции (ARCHITECTURE §7). */
export function emptySim() {
  return {
    tiles: {},
    networks: [],
    belts: [],
    storage: {
      rates: { ore: 0, coal: 0, parts: 0, plate: 0, gear: 0, bar: 0 }, // заводские предметы (TZ-B9) добавляет решатель
      totals: { ore: 0, coal: 0, parts: 0, plate: 0, gear: 0, bar: 0 },
    },
    iterations: 0,
  };
}

/** Новое состояние: сцена меню, поле 1×1. */
export function createState() {
  return {
    scene: 'menu',
    level: null,
    grid: { w: 1, h: 1, terrain: ['ground'], tiles: [null] },
    camera: { x: 0, y: 0, zoom: 1 },
    tool: null,
    selected: null,
    hover: null,
    physicsView: false,
    speed: 1,
    paused: false,
    time: 0,
    sim: emptySim(),
    goals: [],
    unlockedFormulas: new Set(),
    progress: { completed: [], volume: 0.8 },
    events: [],
    settings: { volume: 0.8, muted: false, theme: 'opart', lighting: true },
    ui: {},
  };
}

/** Ключ клетки: 'x,y'. */
export function key(x, y) {
  return `${x},${y}`;
}

/** Обратное к key: 'x,y' → [x, y]. Кэш — без аллокаций в горячих циклах (TZ-A9); массив только читать. */
const XY = new Map();
export function parseKey(k) {
  let v = XY.get(k);
  if (!v) {
    const i = k.indexOf(',');
    v = [Number(k.slice(0, i)), Number(k.slice(i + 1))];
    XY.set(k, v);
  }
  return v;
}

/** Клетка внутри поля? */
export function inBounds(state, x, y) {
  const g = state.grid;
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < g.w && y < g.h;
}

/** Тайл в клетке или null (в том числе вне поля). */
export function getTile(state, x, y) {
  if (!inBounds(state, x, y)) return null;
  return state.grid.tiles[y * state.grid.w + x] || null;
}

/** Ставит тайл (или null). Вне поля — ничего не делает. */
export function setTile(state, x, y, tile) {
  if (!inBounds(state, x, y)) return;
  state.grid.tiles[y * state.grid.w + x] = tile || null;
}

/** Рельеф клетки; вне поля — 'rock'. */
export function getTerrain(state, x, y) {
  if (!inBounds(state, x, y)) return 'rock';
  return state.grid.terrain[y * state.grid.w + x];
}

/** Сброс всего, что относится к прохождению уровня (сетку не трогает). */
export function resetLevelState(state) {
  state.sim = emptySim();
  state.goals = [];
  state.unlockedFormulas = new Set();
  state.events.length = 0;
  state.selected = null;
  state.hover = null;
  state.tool = null;
  state.time = 0;
  state.paused = false;
  state.ui = {};
  state.history = null; // действия отмены относятся к сетке, на которой они сделаны
  state.editSel = null;
  state.paste = null;
  state.blueprintDraft = null;
}
