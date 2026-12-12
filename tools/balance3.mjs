// Баланс главы 3: node tools/balance3.mjs
// Перебор передач эталона (z ∈ {10,20,40,80}, только разные отношения) × pBar ∈ {2,4,6,8} × cutoff 0,10…1,00 (шаг 0,05).
// 10 бар не перебираем: котёл рвётся (≈ 9 бар). 8 бар — выше паспорта 6, u ≈ 0,9: считаем отдельно.
// Печатает лучшее, лучшее при c = 1, лучшее при 2 бар, отношение цели к лучшему, эталон и наивное.
// Перебор — стационарным решателем (быстро); лучшие варианты перепроверяются динамикой с котлом за 120 с.
import { createState } from '../src/state.js';
import { getLevel, loadLevel, applyTiles } from '../src/levels/levels.js';
import { solve } from '../src/sim/sim.js';
import { C } from '../src/physics.js';
import { layout } from '../src/levels/ch3.js';
import { step } from '../src/sim/sim.js';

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
const best = { all: { r: -1 }, c1: { r: -1 }, p2: { r: -1 }, p8: { r: -1 } };
for (const pBar of [2, 4, 6, 8]) {
  for (const cutoff of CUT) {
    for (const gMain of G) {
      for (const gDrill of G) {
        const r = rate(layout({ pBar, cutoff }, gMain, gDrill));
        const v = { r, pBar, cutoff, gMain, gDrill };
        if (pBar === 8) {
          if (r > best.p8.r) best.p8 = v;
          continue;
        }
        if (r > best.all.r) best.all = v;
        if (cutoff === 1 && r > best.c1.r) best.c1 = v;
        if (pBar === 2 && r > best.p2.r) best.p2 = v;
      }
    }
  }
}
const show = (v) => `${pm(v.r)} — ${v.pBar} бар, c = ${v.cutoff}, магистраль ${v.gMain.z1}/${v.gMain.z2}, бур ${v.gDrill.z1}/${v.gDrill.z2}`;
console.log(`глава 3, цель ${pm(level.goal.rate)}; перебор ${4 * CUT.length * G.length ** 2} вариантов за ${((Date.now() - t0) / 1000).toFixed(1)} с`);
console.log(`лучшее:          ${show(best.all)}`);
console.log(`лучшее при c = 1: ${show(best.c1)}`);
console.log(`лучшее при 2 бар: ${show(best.p2)}`);
console.log(`при 8 бар (выше паспорта, u ≈ 0,9): ${show(best.p8)}`);
console.log(`цель / лучшее = ${((level.goal.rate / best.all.r) * 100).toFixed(0)} % (нужно 60–85 %)`);
console.log(`c = 1 ${best.c1.r < level.goal.rate ? 'не проходит (хорошо)' : 'ПРОХОДИТ (плохо)'}`);
const ref = rate(level.solution);
const naive = rate(level.naive);
console.log(`эталон: ${pm(ref)} ${ref >= level.goal.rate ? '✓' : '✗'}; наивное: ${pm(naive)} ${naive >= level.goal.rate ? 'ПРОХОДИТ (плохо)' : 'не проходит (хорошо)'}`);

// установившийся режим динамики с котлом: 120 с, скорость к концу
function steady(tiles) {
  const s = createState();
  loadLevel(s, 'ch3');
  applyTiles(s, tiles);
  for (let i = 0; i < 1200; i++) { step(s, 0.1); s.events.length = 0; }
  return { r: (s.sim.storage.rates.parts || 0) / C.ORE_PER_PART, p: s.sim.tiles['4,6'].info.pBoiler };
}
for (const [name, v] of [['лучшее', best.all], ['лучшее c = 1', best.c1], ['при 8 бар', best.p8]]) {
  const d = steady(layout({ pBar: v.pBar, cutoff: v.cutoff }, v.gMain, v.gDrill));
  console.log(`динамика, ${name}: ${pm(d.r)}, котёл ${d.p.toFixed(2)} бар`);
}
const ds = steady(level.solution);
const dn = steady(level.naive);
console.log(`динамика: эталон ${pm(ds.r)} (котёл ${ds.p.toFixed(2)} бар), наивное ${pm(dn.r)} (котёл ${dn.p.toFixed(2)} бар)`);
