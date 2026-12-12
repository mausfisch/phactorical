import { test, eq, close } from './lib.js';
import { makeFrame, visibleSides, normalColor } from '../src/render/painter.js';

test('painter: кадр тайла — центр, поворот, масштаб, подъём', () => {
  const F = makeFrame(2, 3, 0);
  eq(F.w(0, 0, 0), { x: 2.5, y: 3.5, z: 0 });
  close(F.w(0.5, 0, 0).x, 3.0);
  close(makeFrame(2, 3, Math.PI / 2).w(0.5, 0, 0).y, 4.0);
  close(makeFrame(2, 3, Math.PI / 2).w(0, 0.5, 0).x, 2.0); // справа от «юга» — запад
  const S = makeFrame(0, 0, 0, { scale: 0.5 });
  close(S.w(0.5, 0, 1).x, 0.75); close(S.w(0, 0, 1).z, 0.5);
  close(makeFrame(0, 0, 0, { lift: 0.2 }).w(0, 0, 1).z, 1.2);
  close(makeFrame(0, 0, 0, { du: 0.1 }).w(0, 0, 0).x, 0.6);
});

test('painter: видимые боковые грани', () => {
  eq(visibleSides(makeFrame(0, 0, 0)).sort(), ['+u', '+v']);
  eq(visibleSides(makeFrame(0, 0, Math.PI)).sort(), ['-u', '-v']);
  eq(visibleSides(makeFrame(0, 0, Math.PI / 2)).sort(), ['+u', '-v']);
});

test('painter: кодирование нормали', () => {
  eq(normalColor(0, 0, 1), 'rgb(128,128,255)');
  eq(normalColor(1, 0, 0), 'rgb(255,128,128)');
  eq(normalColor(0, 0, 0), 'rgb(128,128,128)');
});

test('lighting: вне браузера выключено и не падает', async () => {
  const L = await import('../src/render/lighting.js');
  eq(L.initLighting(), false);
  eq(L.lightingActive({ settings: { lighting: true } }), false);
  eq(L.renderLightMap({ width: 1, height: 1 }, {}), null);
});
