// Оптимизация (TZ-A9): результаты симуляции побайтно те же, что до оптимизации; время в щедрых порогах.
import { test, eq, ok } from './lib.js';
import { snapshots } from '../tools/snapshot.mjs';
import { createState } from '../src/state.js';
import { loadLevel, applyTiles } from '../src/levels/levels.js';
import { solve, step } from '../src/sim/sim.js';
import { stressTiles } from '../tools/stress-map.mjs';
import { mark, measure, stats, record } from '../src/perf.js';

// Снимок записан до оптимизации (код коммита до [TZ-A9] T2, tools/snapshot.mjs; счётчик iterations не входит).
const BEFORE = { stress: '00d078f9eabd0543', ch1: 'ef67e6e8993d8661', ch2: 'c8b3afd1e8f544fc', ch3: '74390cfc567cf7c5' };

test('A9: результаты симуляции не изменились (снимки до оптимизации)', () => {
  eq(snapshots(), BEFORE);
});

// Цель ТЗ — solve ≤ 5 мс и тик ≤ 2 мс — пока не достигнута (было 10,8 и 12,5 мс, стало ≈ 6 и ≈ 6).
// Порог здесь — защита от регресса, а не приёмка: 9 мс на обоих.
test('A9: стресс-карта в Node — solve и тик не хуже 9 мс (защита от регресса)', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  applyTiles(s, stressTiles());
  for (let i = 0; i < 60; i++) step(s, 1 / 60);
  let t0 = performance.now();
  for (let i = 0; i < 30; i++) solve(s);
  const tSolve = (performance.now() - t0) / 30;
  t0 = performance.now();
  for (let i = 0; i < 60; i++) step(s, 1 / 60);
  const tStep = (performance.now() - t0) / 60;
  ok(tSolve <= 9, `solve ${tSolve.toFixed(2)} мс`);
  ok(tStep <= 9, `тик ${tStep.toFixed(2)} мс`);
});

test('A9: perf.js — среднее и p95 по окну', () => {
  for (let i = 1; i <= 100; i++) record('t', i);
  const st = stats('t');
  eq(st.avg, 50.5);
  eq(st.p95, 96);
  mark('m');
  ok(measure('m') >= 0);
});
