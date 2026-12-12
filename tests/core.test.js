import { test, eq, close } from './lib.js';
import { sideToDir, dirToSide, opposite, neighbor } from '../src/dirs.js';
import { createState, getTile, getTerrain, key } from '../src/state.js';
import { fmt, fmtPct, fmtPerMin, deg, rad } from '../src/fmt.js';

test('dirs: стороны и направления', () => {
  eq(sideToDir('F', 0), 0); eq(sideToDir('B', 0), 2); eq(sideToDir('L', 0), 3);
  eq(sideToDir('R', 3), 0); eq(dirToSide(1, 0), 'R'); eq(opposite(3), 1);
  eq(neighbor(2, 2, 3), { x: 2, y: 1 });
});

test('state: создание и доступ вне поля', () => {
  const s = createState();
  eq(s.scene, 'menu'); eq(getTile(s, -1, 0), null);
  eq(getTerrain(s, 99, 99), 'rock'); eq(key(3, 4), '3,4');
});

test('fmt: числа и единицы', () => {
  eq(fmt(0.96307, 'рад/с'), '0,963 рад/с');
  eq(fmt(80, 'Н·м'), '80,0 Н·м');
  eq(fmt(9400, 'м/с', 4), '9 400 м/с');
  eq(fmt(0.0083533, 'кг/с'), '0,00835 кг/с');
  eq(fmt(12345, 'Вт'), '12 300 Вт');
  eq(fmt(-1.5, 'м'), '−1,50 м');
  eq(fmt(0, 'Вт'), '0 Вт'); eq(fmt(Infinity), '∞'); eq(fmt(NaN), '—');
  eq(fmtPct(0.78), '78 %'); eq(fmtPerMin(4 / 60, 'дет/мин'), '4,00 дет/мин');
  close(deg(Math.PI), 180); close(rad(90), Math.PI / 2);
});

test('fmt: очень малые числа без экспоненты', () => {
  eq(fmt(1e-5, 'кг/с'), '0,0000100 кг/с');
  eq(fmt(1.234e-7, 'кг/с'), '0,000000123 кг/с');
});
