// Снимок результатов симуляции (TZ-A9): хэш JSON state.sim после N шагов на стресс-карте и эталонах глав.
// node tools/snapshot.mjs → печатает хэши; tests/perf.test.js сверяет их с записанными до оптимизации.
import { createHash } from 'node:crypto';
import { createState } from '../src/state.js';
import { loadLevel, applyTiles, getLevel } from '../src/levels/levels.js';
import { step } from '../src/sim/sim.js';
import { stressTiles } from './stress-map.mjs';
import { ITEMS_FACTORY } from '../src/recipes.js';

// Заводские предметы TZ-B9 с нулём в снимок не входят: старые главы должны давать те же числа, что до них.
const NEW_ZERO = new Set(ITEMS_FACTORY);

export function simHash(levelId, tiles, steps, dt = 1 / 60) {
  const s = createState();
  loadLevel(s, levelId);
  applyTiles(s, tiles);
  s.settings.fragility = 'warn';
  for (let i = 0; i < steps; i++) {
    step(s, dt);
    s.events.length = 0;
  }
  // iterations — служебный счётчик итераций решателя, не результат: в снимок не входит
  const json = JSON.stringify(s.sim, (k, v) => (k === 'iterations' || (NEW_ZERO.has(k) && v === 0) ? undefined : typeof v === 'number' ? Number(v.toPrecision(12)) : v));
  return createHash('sha1').update(json).digest('hex').slice(0, 16);
}

export function snapshots() {
  return {
    stress: simHash('sandbox', stressTiles(), 120),
    ch1: simHash('ch1', getLevel('ch1').solution, 300, 0.1),
    ch2: simHash('ch2', getLevel('ch2').solution, 300, 0.1),
    ch3: simHash('ch3', getLevel('ch3').solution, 300, 0.1),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(snapshots(), null, 2));
