// STUB: заменит TZ-B2
// Решатель: сети валов, ленты, потоки, события (docs/PHYSICS.md §3–7).
import { emptySim } from '../state.js';

/** Пересчитать state.sim. Пока ничего не делает. */
export function step(state, dt) {}

/** Чистое решение без событий. */
export function solve(state) {
  return emptySim();
}

/** События переходов статусов. */
export function diffEvents(prevSim, nextSim) {
  return [];
}
