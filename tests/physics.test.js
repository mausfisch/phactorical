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
