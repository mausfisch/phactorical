// Модульные станки: кинематика модулей, сборка машин, рецепты-пороги (TZ-B7).
import { test, eq, ok, close } from './lib.js';
import {
  crankWorkAngle, crankSliderForce, camForce, screwEta, screwForce, leverForce, impactEnergy, flywheelEnergy,
} from '../src/physics.js';

test('B7 кривошип: при φ = 90° сила на ползуне F = M/r; рабочий угол по ходу', () => {
  close(crankSliderForce(100, 0.2, Math.PI / 2), 500, 1e-9);
  ok(crankSliderForce(100, 0.2, 0.2) > 500, 'у мёртвой точки сила растёт');
  close(crankWorkAngle(0.05, 0.1), Math.PI / 3, 1e-9); // r(1 − cos φ) = s
  eq(crankWorkAngle(0.5, 0.1), null); // ход больше 2r — не достать
});

test('B7 кулачок и рычаг: F = M·π/h; работа рычага сохраняется F₁s₁ = F₂s₂', () => {
  close(camForce(100, 0.5), (100 * Math.PI) / 0.5, 1e-9);
  const F2 = leverForce(1000, 3, 1);
  close(F2, 3000, 1e-9);
  close(1000 * 0.3, F2 * (0.3 * 1) / 3, 1e-9);
});

test('B7 винт: η = tg λ / tg(λ + φ), самоторможение при λ < φ, F = 2πMη/p', () => {
  const eta = screwEta(0.01, 0.05, 0.1);
  ok(eta > 0.3 && eta < 0.5, `η = ${eta}`); // λ ≈ 3,6° < φ ≈ 5,7° ⇒ η < ½
  ok(screwEta(0.2, 0.05, 0.1) > 0.5, 'крутой винт не самотормозящий');
  close(screwForce(160, 0.01, eta), (2 * Math.PI * 160 * eta) / 0.01, 1e-9);
});

test('B7 удар и маховик: E = ½mv², E = ½Jω²', () => {
  close(impactEnergy(50, 4), 400, 1e-12);
  close(flywheelEnergy(1000, 2), 2000, 1e-12);
});

// ── T1, T3: штоки, машины, рецепты ──
import { mk } from './sim.test.js';
import { buildLinGraph } from '../src/sim/linear.js';
import { RECIPES } from '../src/recipes.js';
import { solve } from '../src/sim/sim.js';

test('B7 штоки: кривошип-шатун рядом с плитой — одна линейная связь; не туда смотрящий шток — нет', () => {
  const s = mk(5, 2, ['.....', '.....'], [
    ['crankslider', 1, 0, 0], ['ram', 2, 0, 0],
    ['crankslider', 1, 1, 2], ['ram', 2, 1, 0], // шток смотрит на запад — не в плиту
  ]);
  const g = buildLinGraph(s);
  eq(g.links, [{ from: '1,0', to: '2,0' }]);
});

const machineAt = (sim, k) => (sim.machines || []).find((m) => m.head === k);

test('B7 пресс: водяное колесо + кривошип + плита штампует; ворот напрямую — нет, и limit говорит почему', () => {
  const sw = mk(3, 1, ['~..'], [['waterwheel', 0, 0, 0], ['crankslider', 1, 0, 0], ['ram', 2, 0, 0]]);
  const m = machineAt(solve(sw), '2,0');
  ok(m, 'машина не найдена');
  const st = m.recipes.find((r) => r.id === 'stamp');
  ok(st.ok, st.limit);
  ok(m.delivers.F >= 40e3, `F = ${m.delivers.F}`);
  ok(m.rate > 0);
  const sc = mk(3, 1, ['...'], [['crank', 0, 0, 0, { R: 0.8, alphaDeg: 90 }], ['crankslider', 1, 0, 0], ['ram', 2, 0, 0]]);
  const m2 = machineAt(solve(sc), '2,0');
  const st2 = m2.recipes.find((r) => r.id === 'stamp');
  ok(!st2.ok);
  ok(/Н·м|кН/.test(st2.limit), `limit без чисел: ${st2.limit}`);
  eq(m2.rate, 0);
});

test('B7 маховик: слабый ворот + маховик + кулачок + боёк куёт, без маховика — нет', () => {
  const tiles = (fly) => [
    ['crank', 0, 0, 0, { R: 0.8, alphaDeg: 90 }],
    fly ? ['flywheel', 1, 0, 0, { m: 800, r: 1.6 }] : ['shaft', 1, 0, 0],
    ['cam', 2, 0, 0, { h: 1.1 }], ['hammerhead', 3, 0, 0, { m: 50 }],
  ];
  const with_ = machineAt(solve(mk(4, 1, ['....'], tiles(true))), '3,0');
  const without = machineAt(solve(mk(4, 1, ['....'], tiles(false))), '3,0');
  const f1 = with_.recipes.find((r) => r.id === 'forge');
  const f0 = without.recipes.find((r) => r.id === 'forge');
  ok(f1.ok, `с маховиком: ${f1.limit}`);
  ok(!f0.ok, 'без маховика не должно ковать');
  ok(/Дж/.test(f0.limit), f0.limit);
  ok(with_.delivers.E >= RECIPES.forge.needs.E_min);
});

test('B7 винт: ворот + редуктор 10→40 + винт + плита даёт ≥ 40 кН, но медленно', () => {
  const s = mk(4, 1, ['....'], [
    ['crank', 0, 0, 0, { R: 0.8, alphaDeg: 90 }], ['gearbox', 1, 0, 0, { z1: 10, z2: 40 }],
    ['screw', 2, 0, 0, { p: 0.01 }], ['ram', 3, 0, 0],
  ]);
  const m = machineAt(solve(s), '3,0');
  ok(m.recipes.find((r) => r.id === 'stamp').ok, m.recipes[0].limit);
  ok(m.delivers.F > 40e3);
  ok(m.rate > 0 && m.rate < 0.02, `rate = ${m.rate}`);
});

test('B7 резец: момент и скорость — пороги рецепта, подсказка про скорость', () => {
  const fast = mk(3, 1, ['~..'], [['waterwheel', 0, 0, 0], ['gearbox', 1, 0, 0, { z1: 40, z2: 10 }], ['bit', 2, 0, 0, { op: 'зубья' }]]);
  const m = machineAt(solve(fast), '2,0');
  ok(m.recipes.find((r) => r.id === 'cutgear').ok, m.recipes.find((r) => r.id === 'cutgear').limit);
  const slow = mk(2, 1, ['~.'], [['waterwheel', 0, 0, 0], ['bit', 1, 0, 0, { op: 'зубья' }]]);
  const m2 = machineAt(solve(slow), '1,0');
  const c = m2.recipes.find((r) => r.id === 'cutgear');
  ok(!c.ok && /рад\/с/.test(c.limit), c.limit);
  eq(m2.bottleneck, 'speed');
});

test('B7 потоки: руда идёт в плиту сбоку, пластины выходят вперёд на склад', async () => {
  const { solveFlow } = await import('../src/sim/flow.js');
  const { buildBelts } = await import('../src/sim/topology.js');
  const s = mk(4, 3, ['....', '....', '..o.'], [['drill', 2, 2, 3], ['ram', 2, 1, 0], ['storage', 3, 1, 0]]);
  const f = solveFlow(s, buildBelts(s), () => 10, [{ head: '2,1', rate: 0.5 }]);
  const ore = 0.04 * 10; // drillRate(10)
  close(f.storage.rates.plate, Math.min(ore, 0.5) * 0.8, 1e-9);
  eq(f.tiles['2,1'].status, 'starved'); // машина быстрее, чем приходит руда
  const g = solveFlow(s, buildBelts(s), () => 10, [{ head: '2,1', rate: 0.1 }]);
  close(g.storage.rates.plate, 0.1 * 0.8, 1e-9);
  eq(g.tiles['2,1'].status, 'ok'); // упирается в скорость машины, вход в избытке
});

test('B7 карточка машины: находится по любой клетке, строки с числами', async () => {
  const { machineOf, machineRows, dynamicRows } = await import('../src/ui/inspector.js');
  const s = mk(3, 1, ['~..'], [['waterwheel', 0, 0, 0], ['crankslider', 1, 0, 0], ['ram', 2, 0, 0]]);
  s.sim = solve(s);
  const m = machineOf(s, '1,0');
  ok(m && m.head === '2,0');
  eq(machineOf(s, '0,0'), null);
  const rows = machineRows(m);
  ok(rows.some(([k, v]) => k === 'Усилие' && /кН/.test(v)), JSON.stringify(rows));
  ok(dynamicRows(s.sim.tiles['0,0']).some(([k]) => k.startsWith('J')));
});
