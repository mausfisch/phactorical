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
// Порог здесь — защита от регресса вдвое, а не приёмка. На облачной машине с двумя ядрами медиана
// solve 9–12 мс и у старых коммитов (проверено на ce2162b, 13.12), поэтому порог 20 мс (под нагрузкой бывает 14).
test('A9: стресс-карта в Node — solve и тик не хуже 20 мс (защита от регресса)', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  applyTiles(s, stressTiles());
  for (let i = 0; i < 60; i++) step(s, 1 / 60);
  // медиана, а не среднее: одна пауза сборщика мусора не должна ронять тест (аудит №5)
  const med = (fn, n) => {
    const a = [];
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      fn();
      a.push(performance.now() - t0);
    }
    a.sort((x, y) => x - y);
    return a[n >> 1];
  };
  const tSolve = med(() => solve(s), 31);
  const tStep = med(() => step(s, 1 / 60), 61);
  ok(tSolve <= 20, `solve ${tSolve.toFixed(2)} мс`);
  ok(tStep <= 20, `тик ${tStep.toFixed(2)} мс`);
});

test('A9: perf.js — среднее и p95 по окну', () => {
  for (let i = 1; i <= 100; i++) record('t', i);
  const st = stats('t');
  eq(st.avg, 50.5);
  eq(st.p95, 96);
  mark('m');
  ok(measure('m') >= 0);
});

test('A9: адаптивное качество — вниз после 2 с тяжёлых кадров, вверх после 5 с лёгких, не выше выбора', async () => {
  const { stepQuality, lodFor } = await import('../src/render/quality.js');
  let q = { level: 0, over: 0, under: 0 };
  for (let i = 0; i < 19; i++) q = stepQuality(q, 30, 0.1);
  eq(q.level, 0);
  q = stepQuality(q, 30, 0.1);
  eq(q.level, 1);
  for (let i = 0; i < 21; i++) q = stepQuality(q, 30, 0.1);
  eq(q.level, 2);
  for (let i = 0; i < 60; i++) q = stepQuality(q, 30, 0.1);
  eq(q.level, 2);
  for (let i = 0; i < 51; i++) q = stepQuality(q, 8, 0.1);
  eq(q.level, 1);
  q = { level: 1, over: 0, under: 0 };
  for (let i = 0; i < 100; i++) q = stepQuality(q, 8, 0.1, 1);
  eq(q.level, 1);
  eq(lodFor(0, 1), 0);
  eq(lodFor(0, 0.5), 1);
  eq(lodFor(2, 1.5), 2);
});

test('A9: кэш спрайтов — фаза по корзинам с периодом 10π, что нельзя кэшировать — не кэшируется', async () => {
  const { phaseBucket, cacheable, spriteKey, _test } = await import('../src/render/spriteCache.js');
  eq(phaseBucket(0), phaseBucket(_test.PHASE_PERIOD));
  eq(phaseBucket(1), phaseBucket(1 + 10 * Math.PI));
  ok(phaseBucket(0.1) !== phaseBucket(0.3));
  const a = { phase: 1, angle: 0, scale: 1, lift: 0 };
  const o = { pass: 'color', status: 'ok', step: 3, lod: 0 };
  ok(cacheable('shaft', a, o, 0, 0));
  ok(cacheable('belt', a, o, 0, 0)); // ленты кэшируются: предметы и фаза ленты — в ключе
  ok(!cacheable('storage', a, o, 0, 0));
  ok(!cacheable('steam', a, o, 0, 0));
  ok(!cacheable('shaft', a, { ...o, status: 'stalled' }, 0, 0));
  ok(!cacheable('shaft', { ...a, scale: 0.98 }, o, 0, 0));
  ok(!cacheable('shaft', a, { ...o, fade: 0.5 }, 0, 0));
  ok(!cacheable('shaft', a, { ...o, load: { heat: 0.3 } }, 0, 0));
  ok(!cacheable('shaft', a, o, 0.01, 0));
  eq(spriteKey('shaft', 1, a, o, 1, 'opart'), spriteKey('shaft', 1, { ...a, phase: 1 + 10 * Math.PI }, o, 1, 'opart'));
  ok(spriteKey('shaft', 1, a, o, 1, 'opart') !== spriteKey('shaft', 1, a, { ...o, step: 4 }, 1, 'opart'));
});

test('A9: кэш спрайтов сам выключается при доле попаданий < 60 %', async () => {
  const { worthIt } = await import('../src/render/spriteCache.js');
  ok(worthIt(80, 20));
  ok(!worthIt(40, 60));
  ok(worthIt(5, 10)); // мало данных — не решаем
});


test('B14: 400 деталей на большой карте укладываются в регрессионный порог A9', () => {
  const state = createState();
  loadLevel(state, 'free', { seed: 427 });
  const tiles = stressTiles(128, 96).slice(0, 400);
  eq(tiles.length, 400);
  applyTiles(state, tiles);
  for (let i = 0; i < 60; i++) step(state, 1 / 60);
  for (const [label, run] of [['solve', () => solve(state)], ['тик', () => step(state, 1 / 60)]]) {
    const times = Array.from({ length: 31 }, () => {
      const t = performance.now();
      run();
      return performance.now() - t;
    }).sort((a, b) => a - b);
    ok(times[15] < 20, `${label} ${times[15].toFixed(2)} мс`);
  }
});
