// Цель главы и открытие формул по событиям (TZ-B3, задача 3). Владелец — TZ-B3.
import { FORMULAS } from '../formulas.js';
import { C } from '../physics.js';

const THRESHOLDS = [0.25, 0.5, 0.75];

/** Стартовые формулы и цель уровня. Вызывается из loadLevel. */
export function onLevelLoaded(state) {
  const level = state.level;
  if (!level) return;
  const set = new Set();
  for (const f of FORMULAS) {
    if (f.chapter < level.index) set.add(f.id);
    else if (f.chapter === level.index && f.unlock === 'start') set.add(f.id);
  }
  for (const id of level.formulasAtStart || []) set.add(id);
  state.unlockedFormulas = set;
  const g = level.goal;
  state.goals = g
    ? [{ ...g, target: g.rate, current: 0, ratio: 0, held: 0, done: false, fired: [] }]
    : [];
}

function currentOf(state, item) {
  const r = (state.sim && state.sim.storage && state.sim.storage.rates) || {};
  const v = r[item] || 0;
  return item === 'parts' ? v / C.ORE_PER_PART : v;
}

function matches(unlock, ev) {
  if (!unlock || unlock === 'start' || unlock.event !== ev.type) return false;
  if (unlock.tileType && unlock.tileType !== ev.tileType) return false;
  if (unlock.ratio != null && unlock.ratio !== ev.ratio) return false;
  return true;
}

/** Каждый кадр: прогресс цели, таймер удержания, открытие формул. dt — игровое время. */
export function update(state, dt) {
  const level = state.level;
  if (!level) return;

  for (const g of state.goals) {
    g.current = currentOf(state, g.item);
    g.ratio = g.target > 0 ? g.current / g.target : 0;
    for (const t of THRESHOLDS) {
      if (g.ratio >= t && !g.fired.includes(t)) {
        g.fired.push(t);
        state.events.push({ type: 'goal_progress', ratio: t });
      }
    }
    if (dt > 0 && !g.done) {
      if (g.ratio >= 1 - 1e-9) {
        if (g.held === 0) state.events.push({ type: 'goal_hold_start' });
        g.held += dt;
        if (g.held >= g.hold) {
          g.done = true;
          state.events.push({ type: 'level_complete', levelId: level.id });
        }
      } else {
        g.held = 0;
      }
    }
  }

  // открытие формул текущей главы по событиям (включая только что добавленные)
  for (let i = 0; i < state.events.length; i++) {
    const ev = state.events[i];
    for (const f of FORMULAS) {
      if (f.chapter !== level.index || state.unlockedFormulas.has(f.id)) continue;
      if (matches(f.unlock, ev)) {
        state.unlockedFormulas.add(f.id);
        state.events.push({ type: 'formula_unlocked', id: f.id });
      }
    }
  }
}
