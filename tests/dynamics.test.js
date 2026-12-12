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
