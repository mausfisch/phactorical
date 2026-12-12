// Дотошная физика ядра: инерция, динамика сети, трение, энергия (TZ-B6).
import { test, eq, ok, close } from './lib.js';
import { MATERIALS, FRICTION, GEOM } from '../src/materials.js';
import { inertiaDisc, inertiaRing, rodMass } from '../src/physics.js';
import { tileInertia } from '../src/sim/dynamics.js';
import { makeTile, COMPONENTS } from '../src/components.js';

test('B6 материалы: все поля положительные, сталь ρ = 7850', () => {
  for (const [id, m] of Object.entries(MATERIALS)) {
    for (const k of ['rho', 'E', 'G', 'sigmaY', 'tauY', 'sigmaF', 'cp', 'k', 'alpha']) ok(m[k] > 0, `${id}.${k}`);
    ok(m.tauY < m.sigmaY, `${id}: τ_y < σ_y`);
  }
  eq(MATERIALS.steel.rho, 7850);
  for (const [id, f] of Object.entries(FRICTION)) ok(f.muS >= f.muK && f.muK > 0, `${id}: μ_s ≥ μ_k > 0`);
});

test('B6 инерция: диск ½mr², обод mr², масса стержня ρ·π·d²/4·L', () => {
  close(inertiaDisc(10, 0.5), 1.25, 1e-12);
  close(inertiaRing(10, 0.5), 2.5, 1e-12);
  close(rodMass(0.05, 5, 7850), 7850 * Math.PI * 0.05 ** 2 / 4 * 5, 1e-9);
  close(rodMass(0.05, 5, 7850), 77.1, 0.1);
});

test('B6 инерция деталей: у каждой механической детали J > 0, груз подъёмника приводится к барабану', () => {
  for (const type of Object.keys(COMPONENTS)) {
    if (!COMPONENTS[type].mech) continue;
    ok(GEOM[type], `нет геометрии ${type}`);
    ok(tileInertia(makeTile(type, 0)) > 0, `${type}: J`);
  }
  const h1 = tileInertia(makeTile('hoist', 0, { m: 40, r: 0.15 }));
  const h2 = tileInertia(makeTile('hoist', 0, { m: 80, r: 0.15 }));
  close(h2 - h1, 40 * 0.15 ** 2, 1e-9); // +Δm·r²
  close(tileInertia(makeTile('shaft', 0)), 0.5 * rodMass(0.05, 5, 7850) * 0.025 ** 2, 1e-9);
});

// ── T2: динамика сети ──
import { stepSourced, stepCoast } from '../src/sim/dynamics.js';
import { solve, step } from '../src/sim/sim.js';
import { createState, setTile } from '../src/state.js';
import { loadLevel, applyTiles, getLevel } from '../src/levels/levels.js';

test('B6 разгон: линейный источник на постоянную нагрузку — аналитика ω(t) = ω_уст(1 − e^(−t/τ))', () => {
  const n = { w: 0, M0: 120, w0: 2.5, Mref: 60, J: 3, Ms: 0, wCap: Infinity };
  const tau = n.J / (n.M0 / n.w0);
  const wss = n.w0 * (1 - n.Mref / n.M0);
  for (const T of [tau, 3 * tau]) {
    let w = 0;
    const steps = 7;
    for (let i = 0; i < steps; i++) w = stepSourced({ ...n, w }, T / steps).w;
    close(w / (wss * (1 - Math.exp(-T / tau))), 1, 0.005, `t = ${T}`);
  }
});

test('B6 выбег: Кулоново трение останавливает за конечное время', () => {
  const n = { w: 2, J: 3, Mref: 0, Mk: 1.5 };
  close(stepCoast(n, 1).w, 1.5, 1e-12);
  eq(stepCoast(n, 10).w, 0);
  // работа трения равна потере кинетической энергии
  close(stepCoast(n, 1).Pout * 1, 0.5 * 3 * (4 - 2.25), 1e-9);
});

test('B6 залипание: при M₀ − M_ref ≤ M_покоя сеть не трогается', () => {
  const r = stepSourced({ w: 0, M0: 50, w0: 2, Mref: 49, J: 1, Ms: 2, wCap: Infinity }, 0.5);
  eq(r.w, 0);
  ok(r.stuck);
  ok(stepSourced({ w: 0, M0: 50, w0: 2, Mref: 40, J: 1, Ms: 2, wCap: Infinity }, 0.5).w > 0);
});

function runLevel(id, seconds, dt = 0.1) {
  const s = createState();
  loadLevel(s, id);
  applyTiles(s, getLevel(id).solution);
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    step(s, dt);
    s.events.length = 0;
  }
  return s;
}

test('B6 главное: через 20 с динамика совпадает со стационарным решателем (ch1, ch2) в пределах 0,5 %', () => {
  for (const id of ['ch1', 'ch2']) {
    const s = runLevel(id, 20);
    const steady = solve(s);
    let n = 0;
    for (const [k, r] of Object.entries(steady.tiles)) {
      if (!(r.omega > 0)) continue;
      close(s.sim.tiles[k].omega / r.omega, 1, 0.005, `${id} ${k}`);
      n++;
    }
    ok(n > 2, `${id}: мало вращающихся деталей`);
    for (const it of ['ore', 'parts']) {
      const a = steady.storage.rates[it] || 0;
      if (a > 0) close(s.sim.storage.rates[it] / a, 1, 0.005, `${id} ${it}`);
    }
  }
});

test('B6 разгон виден: водяное колесо главы 2 за 0,1 с не набирает и половины скорости', () => {
  const s = runLevel('ch2', 0.1);
  const steady = solve(s);
  const src = Object.keys(steady.tiles).find((k) => s.grid.tiles[Number(k.split(',')[1]) * s.grid.w + Number(k.split(',')[0])].type === 'waterwheel');
  ok(s.sim.tiles[src].omega < 0.5 * steady.tiles[src].omega, `${s.sim.tiles[src].omega} vs ${steady.tiles[src].omega}`);
  ok(s.sim.tiles[src].omega > 0);
});

test('B6 выбег в игре: убрали ворот — подъёмник докручивается и встаёт', () => {
  const s = runLevel('ch1', 5);
  const crank = getLevel('ch1').solution.find((t) => t.type === 'crank');
  const hoist = getLevel('ch1').solution.find((t) => t.type === 'hoist');
  const hk = `${hoist.x},${hoist.y}`;
  const w0 = s.sim.tiles[hk].omega;
  setTile(s, crank.x, crank.y, null);
  step(s, 0.01);
  const w1 = s.sim.tiles[hk].omega;
  ok(w1 > 0 && w1 < w0, `после снятия ${w1} (было ${w0})`);
  for (let i = 0; i < 50; i++) step(s, 0.1);
  eq(s.sim.tiles[hk].omega, 0);
});

test('B6 энергия: за разгон и 60 с работы ch2 источник = ΔE_кин + полезная + потери (0,5 %)', () => {
  const s = runLevel('ch2', 60);
  const e = s.sim.energy;
  ok(e && e.src > 0, 'нет учёта энергии');
  close((e.kin + e.useful + e.loss) / e.src, 1, 0.005);
  const s2 = runLevel('ch2', 3, 0.05); // только разгон
  const e2 = s2.sim.energy;
  ok(e2.kin > 0.05 * e2.src, 'разгон должен копить заметную кинетическую энергию');
  close((e2.kin + e2.useful + e2.loss) / e2.src, 1, 0.005);
});
