// Перебор передаточных чисел редукторов эталона: node tools/balance.mjs <levelId>
// Печатает лучший результат по цели, отношение цели к лучшему и результат «наивного» решения.
import { createState } from '../src/state.js';
import { getLevel, loadLevel, applyTiles } from '../src/levels/levels.js';
import { solve } from '../src/sim/sim.js';
import { C } from '../src/physics.js';

const id = process.argv[2] || 'ch2';
const level = getLevel(id);
if (!level) { console.error(`Нет уровня ${id}`); process.exit(1); }

const Z = [10, 20, 40, 80];
const perGoal = (sim) => {
  const v = sim.storage.rates[level.goal.item] || 0;
  return level.goal.item === 'parts' ? v / C.ORE_PER_PART : v;
};
const fmtGoal = (x) => (level.goal.item === 'parts' ? `${(x * 60).toFixed(2)} дет/мин` : `${x.toFixed(3)} кг/с`);

function rate(tiles) {
  const s = createState();
  loadLevel(s, id);
  applyTiles(s, tiles);
  return perGoal(solve(s));
}

const gearIdx = level.solution.map((t, i) => (t.type === 'gearbox' ? i : -1)).filter((i) => i >= 0);
if (gearIdx.length > 4) { console.error('Больше 4 редукторов — перебор слишком долгий'); process.exit(1); }
const combos = [];
const rec = (k, acc) => {
  if (k === gearIdx.length) { combos.push(acc); return; }
  for (const z1 of Z) for (const z2 of Z) rec(k + 1, [...acc, { z1, z2 }]);
};
rec(0, []);

let best = { r: -1 };
for (const c of combos) {
  const tiles = level.solution.map((t, i) => {
    const j = gearIdx.indexOf(i);
    return j >= 0 ? { ...t, params: c[j] } : t;
  });
  const r = rate(tiles);
  if (r > best.r) best = { r, c };
}
const ref = rate(level.solution);
const naive = rate(level.naive);
console.log(`уровень ${id}, цель ${fmtGoal(level.goal.rate)}`);
console.log(`эталон как есть: ${fmtGoal(ref)}`);
console.log(`лучшее перебором (${combos.length} вариантов): ${fmtGoal(best.r)} при ${JSON.stringify(best.c)}`);
console.log(`цель / лучшее = ${(level.goal.rate / best.r * 100).toFixed(0)} % (нужно 60–85 %)`);
console.log(`наивное: ${fmtGoal(naive)} — ${naive >= level.goal.rate ? 'ПРОХОДИТ (плохо)' : 'не проходит (хорошо)'}`);
