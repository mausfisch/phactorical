import { test, eq, ok, close } from './lib.js';
import { streamFn, streamSegments, gearOutline } from '../src/render/menuArt.js';

test('menuArt: на поверхности цилиндра ψ = y центра, вдали ψ ≈ y, внутри — NaN', () => {
  const cyl = [{ x: 100, y: 50, R: 20 }];
  for (const a of [0.3, 1.2, 2.5, 4]) close(streamFn(100 + Math.cos(a) * 20.0001, 50 + Math.sin(a) * 20.0001, cyl), 50, 1e-4);
  close(streamFn(5000, 80, cyl), 80, 1e-3);
  ok(Number.isNaN(streamFn(100, 50, cyl)));
});

test('menuArt: без цилиндров изолинии — горизонтали', () => {
  const s = streamSegments(40, 40, [], { step: 4, dc: 10, c0: 5 });
  ok(s.length > 0);
  for (let i = 0; i < s.length; i += 4) close(s[i + 1], s[i + 3], 1e-9);
});

test('menuArt: контур шестерни — 5 точек на зуб, вершины на m·z/2 + m', () => {
  const p = gearOutline(0, 0, 12, 2, 0);
  eq(p.length, 12 * 5 * 2);
  let rmax = 0;
  for (let i = 0; i < p.length; i += 2) rmax = Math.max(rmax, Math.hypot(p[i], p[i + 1]));
  close(rmax, 14, 1e-9);
});
