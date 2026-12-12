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
