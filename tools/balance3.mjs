// Баланс главы 3: node tools/balance3.mjs
// Перебор передач эталона (z ∈ {10,20,40,80}, только разные отношения) × pBar ∈ {2,4,6} × cutoff 0,10…1,00 (шаг 0,05).
// Печатает лучшее, лучшее при c = 1, лучшее при 2 бар, отношение цели к лучшему, эталон и наивное.
// Режим: стационарный решатель (он же — установившийся режим динамики, см. tests/steam.test.js).
import { createState } from '../src/state.js';
import { getLevel, loadLevel, applyTiles } from '../src/levels/levels.js';
import { solve } from '../src/sim/sim.js';
import { C } from '../src/physics.js';
import { layout } from '../src/levels/ch3.js';

const level = getLevel('ch3');
const Z = [10, 20, 40, 80];
const ratios = new Map();
for (const z1 of Z) for (const z2 of Z) if (!ratios.has(z1 / z2)) ratios.set(z1 / z2, { z1, z2 });
const G = [...ratios.values()];
const CUT = Array.from({ length: 19 }, (_, i) => Math.round((0.1 + i * 0.05) * 100) / 100);

export function rate(tiles) {
  const s = createState();
  loadLevel(s, 'ch3');
  applyTiles(s, tiles);
  return (solve(s).storage.rates.parts || 0) / C.ORE_PER_PART;
}
const pm = (x) => `${(x * 60).toFixed(2)} дет/мин`;

const t0 = Date.now();
const best = { all: { r: -1 }, c1: { r: -1 }, p2: { r: -1 } };
for (const pBar of [2, 4, 6]) {
  for (const cutoff of CUT) {
    for (const gMain of G) {
      for (const gDrill of G) {
        const r = rate(layout({ pBar, cutoff }, gMain, gDrill));
        const v = { r, pBar, cutoff, gMain, gDrill };
        if (r > best.all.r) best.all = v;
        if (cutoff === 1 && r > best.c1.r) best.c1 = v;
        if (pBar === 2 && r > best.p2.r) best.p2 = v;
      }
    }
  }
}
const show = (v) => `${pm(v.r)} — ${v.pBar} бар, c = ${v.cutoff}, магистраль ${v.gMain.z1}/${v.gMain.z2}, бур ${v.gDrill.z1}/${v.gDrill.z2}`;
console.log(`глава 3, цель ${pm(level.goal.rate)}; перебор ${3 * CUT.length * G.length ** 2} вариантов за ${((Date.now() - t0) / 1000).toFixed(1)} с`);
console.log(`лучшее:          ${show(best.all)}`);
console.log(`лучшее при c = 1: ${show(best.c1)}`);
console.log(`лучшее при 2 бар: ${show(best.p2)}`);
console.log(`цель / лучшее = ${((level.goal.rate / best.all.r) * 100).toFixed(0)} % (нужно 60–85 %)`);
console.log(`c = 1 ${best.c1.r < level.goal.rate ? 'не проходит (хорошо)' : 'ПРОХОДИТ (плохо)'}`);
const ref = rate(level.solution);
const naive = rate(level.naive);
console.log(`эталон: ${pm(ref)} ${ref >= level.goal.rate ? '✓' : '✗'}; наивное: ${pm(naive)} ${naive >= level.goal.rate ? 'ПРОХОДИТ (плохо)' : 'не проходит (хорошо)'}`);
