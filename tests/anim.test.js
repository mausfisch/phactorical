import { test, eq, close, ok } from './lib.js';
import { ease, shortestAngle, popScale, advanceAnim, animOf, ghosts } from '../src/render/anim.js';
import { createState, setTile } from '../src/state.js';
import { makeTile } from '../src/components.js';
import { getTheme } from '../src/render/theme.js';

const A = () => getTheme().anim;

function field() {
  const s = createState();
  s.grid = { w: 3, h: 1, terrain: ['ground', 'ground', 'ground'], tiles: [null, null, null] };
  return s;
}

test('anim: функции плавности', () => {
  eq(ease.outBack(0), 0); close(ease.outBack(1), 1);
  close(ease.outCubic(0.5), 0.875); close(ease.inOutSine(0.5), 0.5);
  close(shortestAngle(0, 1.5 * Math.PI), -0.5 * Math.PI);
  close(shortestAngle(0, 0.5 * Math.PI), 0.5 * Math.PI);
  close(shortestAngle(3 * Math.PI / 2, 0), 2 * Math.PI);
});

// TZ-A10: появление с 0,97 без перелёта (правило человека: «никогда с нуля», Apple: без отскока)
test('anim: появление с 0,97, монотонно, без перелёта', () => {
  const d = A().popDur;
  let prev = 0;
  for (let t = 0; t <= d; t += d / 50) {
    const v = popScale(t, d);
    ok(v >= prev - 1e-12 && v <= 1 + 1e-12, `t ${t}: ${v}`);
    prev = v;
  }
  close(popScale(0, d), 0.97);
  close(popScale(d, d), 1);
});

test('anim: установка, удаление, поворот', () => {
  const s = field();
  setTile(s, 0, 0, makeTile('shaft', 0));
  s.events.push({ type: 'placed', x: 0, y: 0, tileType: 'shaft' });
  advanceAnim(s, 0.016);
  ok(animOf(s, '0,0').scale < 1);
  s.events.length = 0;
  for (let i = 0; i < 40; i++) advanceAnim(s, 0.016);
  close(animOf(s, '0,0').scale, 1);

  // поворот: через половину rotDur угол между старым и новым
  s.grid.tiles[0].rot = 1;
  s.events.push({ type: 'rotated', x: 0, y: 0 });
  advanceAnim(s, A().rotDur / 2);
  const mid = animOf(s, '0,0').angle;
  ok(mid > 0.05 && mid < Math.PI / 2 - 0.05, `угол ${mid}`);
  s.events.length = 0;
  advanceAnim(s, A().rotDur);
  close(animOf(s, '0,0').angle, Math.PI / 2);

  // удаление: призрак есть, потом исчезает
  const tile = s.grid.tiles[0];
  s.grid.tiles[0] = null;
  s.events.push({ type: 'removed', x: 0, y: 0, tileType: tile.type });
  advanceAnim(s, 0.016);
  eq(ghosts(s).length, 1); eq(ghosts(s)[0].tile.type, 'shaft');
  s.events.length = 0;
  advanceAnim(s, A().removeDur + 0.05);
  eq(ghosts(s).length, 0);
});

test('anim: встряска при остановке затухает', () => {
  const s = field();
  setTile(s, 1, 0, makeTile('crank', 0));
  s.events.push({ type: 'stalled', x: 1, y: 0 });
  advanceAnim(s, 0.03);
  const a = animOf(s, '1,0');
  ok(Math.abs(a.du) + Math.abs(a.dv) > 0, 'есть встряска');
  s.events.length = 0;
  advanceAnim(s, A().shakeDur + 0.1);
  eq(animOf(s, '1,0').du, 0);
});

test('anim: подъём под курсором', () => {
  const s = field();
  setTile(s, 2, 0, makeTile('shaft', 0));
  s.hover = { x: 2, y: 0 };
  for (let i = 0; i < 30; i++) advanceAnim(s, 0.016);
  close(animOf(s, '2,0').lift, A().hoverLift, 0.02);
  s.hover = null;
  for (let i = 0; i < 30; i++) advanceAnim(s, 0.016);
  ok(animOf(s, '2,0').lift < 0.01);
});
