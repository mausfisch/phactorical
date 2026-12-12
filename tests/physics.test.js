import { test, eq, close, ok } from './lib.js';
import * as P from '../src/physics.js';

const {
  C, leverTorque, crankSource, sourceTorque, operatingPoint, maxPower, hoistTorque, hoistRate,
  gearOut, gearRatio, reflectedTorque, drillRate, beltTorque, beltSpeed, beltCapacity, pressRate, power,
} = P;

test('physics: рычаг и ворот', () => {
  close(leverTorque(200, 0.4, Math.PI / 2), 80);
  close(leverTorque(200, 0.25, Math.PI / 4), 35.35534);
  const cs = crankSource(0.4, 90); close(cs.M0, 80); close(cs.w0, 3.75);
});

test('physics: характеристика источника и рабочая точка', () => {
  close(sourceTorque(80, 3.75, 1.875), 40); eq(sourceTorque(80, 3.75, 5), 0);
  close(operatingPoint(80, 3.75, 58.86), 0.990938);
  eq(operatingPoint(80, 3.75, 80), 0); eq(operatingPoint(80, 3.75, 100), 0); eq(operatingPoint(0, 3.75, 0), 0);
  close(operatingPoint(80, 3.75, 0, 2), 2);
  close(maxPower(80, 3.75), 75);
  close(power(10, 2), 20);
});

test('physics: подъёмник, передачи, бур, лента, молот', () => {
  close(hoistTorque(40, 0.15), 58.86);
  close(hoistRate(40, 0.15, 0.990938, 20), 0.297281);
  const go = gearOut(2, 100, 20, 80, 0.95); close(go.w, 0.5); close(go.M, 380);
  close(gearRatio(40, 10), 4);
  close(reflectedTorque(120, 8, 0.95 * 0.99), 1020.7337);
  close(drillRate(25), 1.0);
  close(beltTorque(8), 14.1264);
  close(beltSpeed(10), 1.5); close(beltCapacity(1.5), 2.25);
  close(pressRate(10), 0.397887);
});

test('physics: константы заморожены', () => {
  ok(Object.isFrozen(C)); eq(C.TILE_M, 5); eq(C.COALDOCK_RATE, 0.002);
});

test('physics: таблица пара и интерполяция', () => {
  const s4 = P.satSteam(4); close(s4.T, 416.8); close(s4.rho, 2.163); close(s4.q, 2654e3);
  close(P.satSteam(5).T, 424.35); close(P.satSteam(0.5).T, 372.8); close(P.satSteam(20).T, 453.0); // выше таблицы — последняя строка (10 бар, TZ-B4)
});

test('physics: работа цикла, момент, КПД, Карно', () => {
  close(P.steamWork(4, 1), 6000); close(P.steamWork(4, 0.25), 2772.589);
  close(P.steamM0(4, 1), 1909.859); eq(P.steamM0(2, 0.1), 0);
  close(P.thermalEfficiency(4, 0.25), 0.0965957);
  close(P.carnot(416.8), 0.1050864);
  close(P.optimalCutoff(4), 0.25); close(P.optimalCutoff(2), 0.5);
});

test('physics: уголь', () => {
  close(P.coalRate(4, 1, 4), 0.00835333);
  close(P.coalSpeedCap(4, 0.25, 0.002), 3.830809); close(P.coalSpeedCap(4, 1, 0.002), 0.957702);
  eq(P.coalSpeedCap(4, 1, 0), 0);
  ok(Number.isFinite(P.coalSpeedCap(4, 0, 0.002)), 'отсечка 0 зажимается до 0.1');
});

test('physics: КПД модели ниже предела Карно', () => {
  for (const p of [2, 4, 6]) for (let c = 0.1; c <= 1.0001; c += 0.05)
    ok(P.thermalEfficiency(p, c) < P.carnot(P.satSteam(p).T), `КПД > Карно при p=${p}, c=${c}`);
});

test('physics: pV-цикл — площадь равна работе', () => {
  const pv = P.pvCycle(4, 0.25); eq(pv.length, 52); eq(pv[0], { V: 0, p: 4e5 });
  const area = Math.abs(pv.reduce((a, A, i) => { const B = pv[(i + 1) % pv.length]; return a + A.V * B.p - B.V * A.p; }, 0)) / 2;
  close(area, P.steamWork(4, 0.25), 0.01);
});

test('physics: Циолковский', () => {
  close(P.tsiolkovsky(3000, 23.2, 3.2), 5943.004); eq(P.tsiolkovsky(3000, 1, 0), 0);
  eq(P.tsiolkovsky(3000, 2, 3), 0);
});

test('physics: ступени ракеты', () => {
  const r2 = P.rocketStages([{ engine: 'kerolox', fuel: 150 }, { engine: 'kerolox', fuel: 20 }]);
  close(r2.dv, 10973.07); close(r2.launchMass, 184.5); ok(r2.ok);
  close(r2.stages[1].m0, 23.2); close(r2.stages[1].m1, 3.2); close(r2.stages[1].dv, 5943.004);
  const r1 = P.rocketStages([{ engine: 'hydrolox', fuel: 200 }]);
  close(r1.dv, 9082.24); close(r1.launchMass, 226); ok(!r1.ok);
  const big = P.rocketStages([{ engine: 'kerolox', fuel: 200 }, { engine: 'kerolox', fuel: 200 }]);
  ok(big.launchMass > 300 && !big.ok);
  const none = P.rocketStages([]); eq(none.ok, false); eq(none.dv, 0); eq(none.launchMass, 1);
});
