import { test, eq, close } from './lib.js';
import { toScreen, toGrid, toWorld } from '../src/render/iso.js';
import { zoomAt, clampCamera, panBy, fitCamera } from '../src/render/camera.js';

const cam = { x: 0, y: 0, zoom: 1 };

test('iso: мир → экран', () => {
  eq(toScreen(0, 0, 0, cam, 800, 600), { sx: 400, sy: 300 });
  eq(toScreen(1, 0, 0, cam, 800, 600), { sx: 432, sy: 316 });
  eq(toScreen(0, 1, 0, cam, 800, 600), { sx: 368, sy: 316 });
  eq(toScreen(0, 0, 1, cam, 800, 600), { sx: 400, sy: 284 });
  eq(toScreen(1, 0, 0, { x: 0, y: 0, zoom: 2 }, 800, 600), { sx: 464, sy: 332 });
});

test('iso: экран → клетка', () => {
  const p = toScreen(2.5, 3.5, 0, cam, 800, 600);
  eq(toGrid(p.sx, p.sy, cam, 800, 600), { x: 2, y: 3 });
});

test('camera: зум к курсору держит точку под курсором', () => {
  const c2 = { x: 3, y: 2, zoom: 1 };
  const before = toWorld(500, 350, c2, 800, 600);
  zoomAt(c2, 1.1, 500, 350, 800, 600);
  const after = toWorld(500, 350, c2, 800, 600);
  close(after.wx, before.wx); close(after.wy, before.wy);
  close(c2.zoom, 1.1);
});

test('camera: ограничение полосой за полем и зумом', () => {
  const c3 = { x: -50, y: 99, zoom: 9 };
  clampCamera(c3, { w: 10, h: 8 });
  eq(c3, { x: -6, y: 14, zoom: 2 });
});

test('camera: панорама сдвигает мир вместе с мышью', () => {
  const c = { x: 5, y: 5, zoom: 1 };
  const before = toWorld(400, 300, c, 800, 600);
  panBy(c, 32, 16); // тянем мышь вправо-вниз на одну клетку по x
  close(c.x, 4); close(c.y, 5);
  const after = toWorld(432, 316, c, 800, 600);
  close(after.wx, before.wx); close(after.wy, before.wy);
});

test('camera: вписать поле в экран при загрузке уровня', () => {
  const c = { x: 0, y: 0, zoom: 1 };
  fitCamera(c, { w: 10, h: 8 }, 1280, 720);
  eq([c.x, c.y], [5, 4]);
  close(c.zoom, (0.9 * 720) / (18 * 16 + 48)); // ограничивает высота: (w+h)·TILE_H/2 + 3·TILE_Z
  const d = { x: 0, y: 0, zoom: 1 };
  fitCamera(d, { w: 40, h: 40 }, 400, 300);
  eq(d.zoom, 0.5);
});
