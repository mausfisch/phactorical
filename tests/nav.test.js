// TZ-A18 T1–T2: перелёт с зумом, «домой», закладки вида.
import { test, eq, ok } from './lib.js';
import { createState } from '../src/state.js';
import { loadLevel } from '../src/levels/levels.js';
import { flyTo, stepCamera } from '../src/render/camera.js';
import { goHome, saveView, loadView } from '../src/input/input.js';

const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;

test('flyTo: через 450 мс камера в цели, зум тоже', () => {
  const s = createState();
  loadLevel(s, 'ch2');
  flyTo(s.camera, 3, 4, 1.5);
  for (let i = 0; i < 30; i++) stepCamera(s.camera, s.grid, 1 / 60);
  ok(near(s.camera.x, 3) && near(s.camera.y, 4) && near(s.camera.zoom, 1.5), JSON.stringify(s.camera));
  eq(s.camera.fly, null);
});

test('закладки: Shift сохраняет, Alt возвращает; пустая — ничего', () => {
  const s = createState();
  loadLevel(s, 'ch2');
  s.camera.x = 2; s.camera.y = 5; s.camera.zoom = 1.2;
  saveView(s, 1);
  s.camera.x = 8; s.camera.y = 1;
  ok(loadView(s, 1));
  for (let i = 0; i < 30; i++) stepCamera(s.camera, s.grid, 1 / 60);
  ok(near(s.camera.x, 2) && near(s.camera.y, 5));
  ok(!loadView(s, 3));
});

test('H: к складу главы', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  goHome(s);
  const f = s.camera.fly;
  const t = s.grid.tiles[Math.floor(f.y1) * s.grid.w + Math.floor(f.x1)];
  eq(t && t.type, 'storage');
});
