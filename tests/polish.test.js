// Полировка «как Apple» (TZ-A10): подсказки, строки инспектора, камера.
import { test, eq, ok, close } from './lib.js';
import { tipDelay, splitKey, FIRST_DELAY } from '../src/ui/tooltip.js';
import { splitRows, lockedLine } from '../src/ui/inspector.js';
import { rubber, rubberClamp, stepCamera, PAN_TAU } from '../src/render/camera.js';

test('подсказки: задержка только у первой, следующие сразу (окно 600 мс)', () => {
  eq(tipDelay(10000, -1e9, false), FIRST_DELAY);
  eq(tipDelay(10000, 0, true), 0);
  eq(tipDelay(10000, 9700, false), 0);
  eq(tipDelay(10000, 9000, false), FIRST_DELAY);
  eq(splitKey('Звук [M]'), { text: 'Звук', key: 'M' });
  eq(splitKey('Вал'), { text: 'Вал', key: '' });
});

test('инспектор: до 7 строк на виду; напряжённая нагрузка — на виду, спокойная — в «Подробнее»', () => {
  const base = Array.from({ length: 9 }, (_, i) => [`k${i}`, `${i}`]);
  const dyn = [['J', '1']];
  const load = [['Кручение τ', '84 МПа']];
  let r = splitRows(base, dyn, load, { u: 0.3 });
  eq(r.main.length, 7);
  ok(r.more.some((x) => x[0] === 'Кручение τ'));
  r = splitRows(base, dyn, load, { u: 0.8 });
  eq(r.main.length, 7);
  eq(r.main[6][0], 'Кручение τ');
  eq(lockedLine(1), 'Ещё 1 формула откроется по ходу игры');
  eq(lockedLine(3), 'Ещё 3 формулы откроются по ходу игры');
  eq(lockedLine(5), 'Ещё 5 формул откроются по ходу игры');
  eq(lockedLine(12), 'Ещё 12 формул откроются по ходу игры');
});

test('камера: резинка растёт всё медленнее и не выходит за масштаб', () => {
  eq(rubber(0), 0);
  ok(rubber(1) < 1 && rubber(2) > rubber(1) && rubber(100) < 4);
  ok(rubber(2) - rubber(1) < rubber(1) - rubber(0));
  eq(rubberClamp(3, 0, 10), 3);
  ok(rubberClamp(-5, 0, 10) > -5 && rubberClamp(-5, 0, 10) < 0);
});

test('камера: инерция сохраняет скорость отпускания и затухает без отскока к x₀ + v·τ', () => {
  const grid = { w: 100, h: 100 };
  const cam = { x: 50, y: 50, vx: 10, vy: 0 };
  let prev = cam.x;
  for (let i = 0; i < 300; i++) {
    stepCamera(cam, grid, 1 / 60);
    ok(cam.x >= prev - 1e-9, 'камера поехала назад');
    prev = cam.x;
  }
  close(cam.x, 50 + 10 * PAN_TAU, 0.01);
  eq(cam.vx, 0);
});

test('камера: за краем пружина возвращает к краю без перелёта', () => {
  const grid = { w: 20, h: 20 };
  const cam = { x: -2, y: 10, vx: -5, vy: 0 };
  let min = cam.x;
  for (let i = 0; i < 120; i++) {
    stepCamera(cam, grid, 1 / 60);
    min = Math.min(min, cam.x);
    ok(cam.x <= 1e-9, `перелёт внутрь: ${cam.x}`);
  }
  eq(cam.x, 0);
  ok(min > -3.5, `ушла слишком далеко: ${min}`);
});

test('отказ в установке: тряска по ключевым точкам 0, −10, 10, −6, 6, −3, 0 за 360 мс', async () => {
  const { shakeX } = await import('../src/render/renderer.js');
  eq(shakeX(0), 0);
  close(shakeX(0.06), -10);
  close(shakeX(0.12), 10);
  close(shakeX(0.3), -3);
  eq(shakeX(0.36), 0);
  eq(shakeX(-1), 0);
});

test('отказ объясняет, что не так и как исправить: «Вал — только на земле или руде»', async () => {
  const { canPlace } = await import('../src/input/placement.js');
  const { createState } = await import('../src/state.js');
  const { loadLevel } = await import('../src/levels/levels.js');
  const s = createState();
  loadLevel(s, 'ch2');
  const i = s.grid.terrain.indexOf('river');
  const r = canPlace(s, 'shaft', i % s.grid.w, Math.floor(i / s.grid.w), 0).reason;
  eq(r, 'Вал ставится только на землю или руду');
});
