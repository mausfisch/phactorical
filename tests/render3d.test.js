import { test, eq, ok, close } from './lib.js';
import { primsToInstances, cylinder, torusBucket, TORUS_RATIOS, w3, planeAxes } from '../src/render3d/prims.js';
import { makeFrame } from '../src/render/painter.js';

function collect() {
  const out = [];
  return { out, add(shape, cls, m, color) { out.push({ shape, cls, m: Array.from(m), color }); } };
}
const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const MAT = () => ({ color: '#ffffff', cls: 'glow', side: { color: '#000000', cls: 'body' } });

test('render3d: высота модели — в полуклетках (Z = wz/2), центр клетки — x+0.5', () => {
  const F = makeFrame(3, 4, 0);
  const p = w3(F, 0, 0, 1);
  close(p[0], 3.5); close(p[1], 4.5); close(p[2], 0.5);
});

test('render3d: цилиндр — концы оси Y единичного цилиндра попадают в P и Q, радиус по бокам', () => {
  const s = collect();
  cylinder(s, [1, 2, 0.3], [2, 3, 0.8], 0.05, 'body', '#fff');
  const m = s.out[0].m;
  const a = apply(m, [0, -0.5, 0]);
  const b = apply(m, [0, 0.5, 0]);
  close(a[0], 1); close(a[1], 2); close(a[2], 0.3);
  close(b[0], 2); close(b[1], 3); close(b[2], 0.8);
  close(Math.hypot(m[0], m[1], m[2]), 0.05);
  close(Math.hypot(m[8], m[9], m[10]), 0.05);
});

test('render3d: капсула — цилиндр и две сферы-торца', () => {
  const s = collect();
  primsToInstances(s, makeFrame(0, 0, 0), [{ k: 'capsule', a: [-0.3, 0, 0.3], b: [0.3, 0, 0.3], w: 0.14, mat: 'e' }], MAT);
  eq(s.out.map((i) => i.shape), ['cyl', 'sph', 'sph']);
  close(s.out[1].m[0], 0.07);
});

test('render3d: диск в плоскости h — ось цилиндра вертикальна, верх на высоте c', () => {
  const s = collect();
  primsToInstances(s, makeFrame(0, 0, 0), [{ k: 'disc', c: [0, 0, 0.4], r: 0.2, h: 0, plane: 'h', mat: 'e' }], MAT);
  const m = s.out[0].m;
  const top = apply(m, [0, 0.5, 0]);
  close(top[2], 0.2);
  close(Math.hypot(m[0], m[1], m[2]), 0.2);
});

test('render3d: кольцо — тор в корзине по толщине, нормаль плоскости u смотрит к зрителю', () => {
  const s = collect();
  primsToInstances(s, makeFrame(0, 0, Math.PI), [{ k: 'ring', c: [0, 0, 1], r: 0.5, w: 0.09, plane: 'u', mat: 'e' }], MAT);
  eq(s.out[0].shape, `tor:${torusBucket(0.045 / 0.5)}`);
  const n = [s.out[0].m[8], s.out[0].m[9], s.out[0].m[10]];
  ok(n[0] + n[1] > 0, 'нормаль к зрителю');
  const ax = planeAxes(makeFrame(0, 0, 0), 'h');
  eq(ax.N, [0, 0, 1]);
  ok(TORUS_RATIOS.length >= 5);
});

test('render3d: пластина со скруглением — 2 бруска + 4 цилиндра + крышка; всё не ниже пола', () => {
  const s = collect();
  primsToInstances(s, makeFrame(0, 0, 0), [{ k: 'slab', u: [-0.36, 0.36], v: [-0.3, 0.3], z: [0, 0.16], r: 0.14, mat: 'e-2' }], MAT);
  eq(s.out.filter((i) => i.shape === 'box').length, 4);
  eq(s.out.filter((i) => i.shape === 'cyl').length, 4);
  for (const i of s.out) ok(apply(i.m, [0, -0.5, 0])[2] >= -1e-6 || i.shape !== 'cyl');
});

const det3 = (m) => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);

test('render3d: все матрицы экземпляров правые (det > 0) — иначе three.js рисует изнанку', () => {
  const s = collect();
  const F = makeFrame(0, 0, Math.PI / 2);
  primsToInstances(s, F, [
    { k: 'capsule', a: [0, 0, 0.1], b: [0, 0, 1.5], w: 0.1, mat: 'e' },
    { k: 'capsule', a: [-0.4, 0.1, 0.3], b: [0.4, -0.2, 0.6], w: 0.1, h: 0.1, mat: 'e' },
    { k: 'disc', c: [0, 0, 0.3], r: 0.2, h: 0.1, plane: 'u', mat: 'e' },
    { k: 'disc', c: [0, 0, 0.3], r: 0.2, h: 0.1, plane: 'v', mat: 'e' },
    { k: 'ring', c: [0, 0, 0.3], r: 0.2, w: 0.03, plane: 'v', ticks: 4, mat: 'e' },
    { k: 'ring', c: [0, 0, 0.3], r: 0.2, w: 0.03, plane: 'u', mat: 'e' },
    { k: 'slab', u: [-0.3, 0.3], v: [-0.3, 0.3], z: [0, 0.2], r: 0.1, mat: 'e' },
    { k: 'arc', c: [0, 0, 0.3], r: 0.3, a0: 0, a1: 2, w: 0.05, mat: 'e' },
  ], MAT);
  for (const i of s.out) ok(det3(i.m) > 0, `${i.shape}: det ${det3(i.m)}`);
});
