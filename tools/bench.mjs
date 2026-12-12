// Бенчмарк симуляции на стресс-карте (TZ-A9): node tools/bench.mjs [тиков]
import { createState } from '../src/state.js';
import { loadLevel, applyTiles } from '../src/levels/levels.js';
import { solve, step } from '../src/sim/sim.js';
import { stressTiles } from './stress-map.mjs';

const TICKS = +process.argv[2] || 1000;
const s = createState();
loadLevel(s, 'sandbox');
applyTiles(s, stressTiles());
s.settings.fragility = 'warn';
const n = s.grid.tiles.filter(Boolean).length;
for (let i = 0; i < 60; i++) step(s, 1 / 60); // прогрев JIT

function run(fn, k) {
  const t = new Float64Array(k);
  for (let i = 0; i < k; i++) {
    const a = performance.now();
    fn();
    t[i] = performance.now() - a;
  }
  t.sort();
  const avg = t.reduce((x, y) => x + y, 0) / k;
  return `среднее ${avg.toFixed(2)} мс, p95 ${t[Math.floor(k * 0.95)].toFixed(2)} мс`;
}
console.log(`стресс-карта: ${n} тайлов, сетей ${s.sim.networks.length}, лент ${s.sim.belts.length}, машин ${(s.sim.machines || []).length}`);
console.log(`solve (стационарно): ${run(() => solve(s), Math.min(TICKS, 300))}`);
console.log(`step (динамика + нагрузки, 1/60 с): ${run(() => step(s, 1 / 60), TICKS)}`);
