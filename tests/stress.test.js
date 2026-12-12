// Физика меняет детали: нагрузки, нагрев, колебания, усталость, поломки (TZ-B8).
import { test, eq, ok, close } from './lib.js';
import {
  shaftTau, shaftTwist, lewisStress, hoopStress, shaftCriticalSpeed, resonanceAmp, thermalStep, minerDamage,
} from '../src/physics.js';

test('B8 кручение: τ = 16M/(πd³) — d = 50 мм, M = 1 кН·м → 40,7 МПа; угол φ = ML/(G·J_p)', () => {
  close(shaftTau(1000, 0.05) / 1e6, 40.74, 0.01);
  close(shaftTwist(1000, 5, 0.05, 79e9), (1000 * 5) / (79e9 * (Math.PI * 0.05 ** 4) / 32), 1e-12);
  close(shaftTwist(1000, 5, 0.05, 79e9), 0.1031, 0.0005);
});

test('B8 Льюис и обод: σ = F_t/(b·m·Y); σ = ρω²r²', () => {
  close(lewisStress(1000, 0.1, 0.01, 0.3), 1000 / (0.1 * 0.01 * 0.3), 1e-6);
  close(hoopStress(7200, 90, 1.6) / 1e6, 149.3, 0.1);
});

test('B8 критическая скорость и резонанс: ω_c = √(48EI/(L³m)), пик амплитуды ограничен ζ', () => {
  const I = (Math.PI * 0.08 ** 4) / 64;
  close(shaftCriticalSpeed(200e9, 0.08, 5, 197), Math.sqrt((48 * 200e9 * I) / 125 / 197), 1e-9);
  const k = 1000;
  close(resonanceAmp(10, k, 1, 1, 0.05), 10 / k / (2 * 0.05), 1e-9); // ω = ω_c
  ok(resonanceAmp(10, k, 0.5, 1, 0.05) < resonanceAmp(10, k, 0.95, 1, 0.05));
  close(resonanceAmp(10, k, 0, 1, 0.05), 10 / k, 1e-9); // статика
});

test('B8 нагрев: C·dT/dt = P − hA(T − T₀) — установившаяся T₀ + P/hA, постоянная времени C/hA', () => {
  const C = 5000;
  const hA = 10;
  const P = 200;
  let T = 293;
  const tau = C / hA;
  const n = 50;
  for (let i = 0; i < n; i++) T = thermalStep(T, P, C, hA, 293, tau / n);
  close((T - 293) / (P / hA), 1 - Math.exp(-1), 0.01);
  for (let i = 0; i < 400; i++) T = thermalStep(T, P, C, hA, 293, tau / 20);
  close(T, 293 + P / hA, 0.01);
});

test('B8 усталость (Майнер): ниже предела выносливости — вечно, выше — урон растёт линейно по циклам', () => {
  eq(minerDamage(100e6, 160e6, 1e6), 0);
  const d1 = minerDamage(200e6, 160e6, 1000);
  const d2 = minerDamage(200e6, 160e6, 2000);
  ok(d1 > 0);
  close(d2 / d1, 2, 1e-9);
});

// ── игра: состояния, поломки, ремонт, хрупкость ──
import { nextLoadState, repairTile } from '../src/sim/stress.js';
import { mk } from './sim.test.js';
import { step, solve } from '../src/sim/sim.js';
import { createState } from '../src/state.js';
import { loadLevel, applyTiles, getLevel } from '../src/levels/levels.js';

test('B8 задержка 0,3 с: короткий пик не ломает, долгий ломает (только в режиме real)', () => {
  let s = { state: 'ok', over: 0 };
  s = nextLoadState(s, 1.2, 0.2, 'real');
  eq(s.state, 'critical');
  s = nextLoadState(s, 0.5, 0.1, 'real');
  eq(s.state, 'ok');
  let t = { state: 'ok', over: 0 };
  for (let i = 0; i < 4; i++) t = nextLoadState(t, 1.2, 0.1, 'real');
  eq(t.state, 'broken');
  let w = { state: 'ok', over: 0 };
  for (let i = 0; i < 40; i++) w = nextLoadState(w, 1.5, 0.1, 'warn');
  eq(w.state, 'critical');
  eq(nextLoadState({ state: 'ok', over: 0 }, 0.75, 0.1, 'real').state, 'strain');
});

function runSteps(s, seconds, dt = 0.1) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    step(s, dt);
    s.events.length = 0;
  }
  return s;
}

test('B8 эталоны глав 1–2 в режиме warn за 10 минут не ломаются, у главы 2 запас u < 0,7', () => {
  for (const id of ['ch1', 'ch2']) {
    const s = createState();
    loadLevel(s, id);
    applyTiles(s, getLevel(id).solution);
    runSteps(s, 600, 0.5);
    const loads = Object.values(s.sim.tiles).map((r) => r.load).filter(Boolean);
    ok(loads.length > 0, `${id}: нет нагрузок`);
    ok(!loads.some((l) => l.state === 'broken'), `${id}: сломалось`);
    ok(!s.grid.tiles.some((t) => t && (t.broken || t.seized)), `${id}: флаг поломки`);
    ok(Math.max(...loads.map((l) => l.u || 0)) < 0.7, `${id}: u = ${Math.max(...loads.map((l) => l.u || 0))}`);
  }
});

test('B8 заклинило бур за редуктором 10→80: валы держат момент трогания колеса ×8 и ломаются, сеть рвётся; ремонт возвращает', () => {
  const s = mk(5, 1, ['~....'], [['waterwheel', 0, 0, 0], ['gearbox', 1, 0, 0, { z1: 10, z2: 80 }], ['shaft', 2, 0, 0], ['shaft', 3, 0, 0], ['drill', 4, 0, 0]]);
  s.settings.fragility = 'real';
  s.grid.tiles[4].seized = true;
  runSteps(s, 2);
  const broken = s.grid.tiles.filter((t) => t && t.broken);
  ok(broken.length > 0, 'ничего не сломалось');
  ok(s.grid.tiles.some((t) => t && t.type === 'shaft' && t.broken), 'вал цел');
  for (let x = 0; x < 5; x++) repairTile(s, `${x},0`);
  s.settings.fragility = 'warn';
  runSteps(s, 3.5);
  ok(!s.grid.tiles.some((t) => t && (t.broken || t.seized)), 'ремонт не сработал');
  ok(s.sim.tiles['4,0'].omega > 0, 'бур не ожил');
});

test('B8 перегрев: горячий редуктор теряет КПД, заклинивший — останавливает сеть', () => {
  const tiles = [['waterwheel', 0, 0, 0], ['gearbox', 1, 0, 0, { z1: 40, z2: 10 }], ['drill', 2, 0, 0]];
  const cold = solve(mk(3, 1, ['~..'], tiles));
  const sh = mk(3, 1, ['~..'], tiles);
  sh.grid.tiles[1].hot = true;
  const hot = solve(sh);
  ok(hot.tiles['2,0'].omega < cold.tiles['2,0'].omega || hot.tiles['0,0'].power > cold.tiles['0,0'].power, 'горячий редуктор не хуже холодного');
  sh.grid.tiles[1].seized = true;
  eq(solve(sh).tiles['2,0'].omega, 0);
});

test('B8 инспектор: строка запаса прочности с числами', async () => {
  const { loadRows } = await import('../src/ui/inspector.js');
  const rows = loadRows({ u: 0.58, limit: 'tau', tau: 84e6, tauY: 144e6, T: 293.15 });
  ok(rows[0][1].includes('84') && rows[0][1].includes('144') && rows[0][1].includes('58 %') && rows[0][1].includes('запас'), rows[0][1]);
  eq(loadRows({ broken: true })[0][1], 'сломано');
});

test('B8 заклинившая деталь запирает сеть: ω = 0, нагрузка вала — момент трогания, без астрономических чисел', () => {
  const s = mk(5, 1, ['~....'], [['waterwheel', 0, 0, 0], ['gearbox', 1, 0, 0, { z1: 10, z2: 80 }], ['shaft', 2, 0, 0], ['shaft', 3, 0, 0], ['drill', 4, 0, 0]]);
  s.settings.fragility = 'warn';
  runSteps(s, 4); // сначала раскрутились
  s.grid.tiles[4].seized = true;
  runSteps(s, 0.2);
  eq(s.sim.tiles['2,0'].omega, 0);
  const u = s.sim.tiles['2,0'].load.u;
  ok(u > 1 && u < 10, `u = ${u}`);
});

test('B8 провис ленты f = wL²/(8T): натянутая под моментом лента провисает меньше', async () => {
  const { beltSag } = await import('../src/physics.js');
  // w = 8·9,81 Н/м, L = 1 м, T = 500 Н → f = 78,48/4000 = 0,01962 м
  ok(Math.abs(beltSag(8 * 9.81, 1, 500) - 0.01962) < 1e-4, String(beltSag(8 * 9.81, 1, 500)));
  ok(beltSag(80, 1, 1000) < beltSag(80, 1, 500));
});

test('B8 инспектор: при перегрузе пишет «перегруз ×», а не «запас 0,3»', async () => {
  const { loadRows } = await import('../src/ui/inspector.js');
  const v = loadRows({ u: 3.15, limit: 'tau', tau: 454e6, tauY: 144e6, T: 293.15 })[0][1];
  ok(v.includes('перегруз') && !v.includes('запас'), v);
});

const CLUTCH_LINE = (Mslip) => mk(6, 1, ['~.....'], [
  ['waterwheel', 0, 0, 0], ['gearbox', 1, 0, 0, { z1: 10, z2: 80 }], ['clutch', 2, 0, 0, { Mslip }],
  ['shaft', 3, 0, 0], ['shaft', 4, 0, 0], ['drill', 5, 0, 0],
]);

test('B8 муфта: в норме передаёт момент — бур за ней крутится', () => {
  const s = CLUTCH_LINE(5000);
  s.settings.fragility = 'real';
  runSteps(s, 4);
  ok(s.sim.tiles['5,0'].omega > 0, 'бур стоит');
  ok(!s.grid.tiles[2].open, 'муфта разомкнулась без причины');
});

test('B8 муфта спасает: заклинило бур — муфта сбрасывает момент, валы целы, колесо крутится', () => {
  const s = CLUTCH_LINE(5000);
  s.settings.fragility = 'real';
  runSteps(s, 4);
  s.grid.tiles[5].seized = true;
  const events = [];
  for (let i = 0; i < 30; i++) { step(s, 0.1); events.push(...s.events); s.events.length = 0; }
  ok(events.some((e) => e.type === 'slip'), 'нет события slip');
  ok(!s.grid.tiles.some((t) => t && t.broken), 'что-то сломалось: ' + s.grid.tiles.filter((t) => t && t.broken).map((t) => t.type));
  ok(s.sim.tiles['0,0'].omega > 0, 'колесо встало');
});

test('B8 без муфты тот же затор ломает вал (контроль)', () => {
  const s = mk(6, 1, ['~.....'], [
    ['waterwheel', 0, 0, 0], ['gearbox', 1, 0, 0, { z1: 10, z2: 80 }], ['shaft', 2, 0, 0],
    ['shaft', 3, 0, 0], ['shaft', 4, 0, 0], ['drill', 5, 0, 0],
  ]);
  s.settings.fragility = 'real';
  runSteps(s, 4);
  s.grid.tiles[5].seized = true;
  runSteps(s, 3);
  ok(s.grid.tiles.some((t) => t && t.type === 'shaft' && t.broken), 'вал цел');
});

test('B8 маховик разносит, когда скорость обода ωr выше √(σ_т/ρ) ≈ 144 м/с: burst через 0,3 с', async () => {
  const { updateLoads } = await import('../src/sim/stress.js');
  const s = mk(1, 1, ['.'], [['flywheel', 0, 0, 0, { r: 1.6, m: 300 }]]);
  s.settings.fragility = 'real';
  const run = (omega, secs) => {
    let prev = { tiles: {} };
    for (let t = 0; t < secs; t += 0.1) {
      const next = { tiles: { '0,0': { omega, power: 0, torque: 0, loss: 0, net: 'n' } }, networks: [] };
      updateLoads(s, next, prev, 0.1);
      prev = next;
    }
    return prev.tiles['0,0'].load;
  };
  const safe = run(80, 2); // ωr = 128 м/с
  ok(!s.grid.tiles[0].broken && safe.u < 1, `u = ${safe.u}`);
  run(95, 1); // ωr = 152 м/с
  eq(s.grid.tiles[0].broken && s.grid.tiles[0].broken.reason, 'hoop');
  ok(s.events.some((e) => e.type === 'burst'), 'нет burst');
});

test('B8 формула муфты показывает числа и при нулевом моменте', async () => {
  const { FORMULAS } = await import('../src/formulas.js');
  const f = FORMULAS.find((x) => x.id === 'clutch_slip');
  const v = f.values({ tile: { type: 'clutch', params: {} }, res: { load: { M: 0, Ms: 5000, open: 0.5 } } });
  ok(v.includes('5') && v.includes('разомкнута'), v);
});
