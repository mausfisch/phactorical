// 13.12: O — сторона выхода продукта по кругу (инструмент и деталь).
import { test, eq, ok } from './lib.js';
import { createState, getTile } from '../src/state.js';
import { loadLevel } from '../src/levels/levels.js';
import { cycleOut } from '../src/input/input.js';
import { itemPorts } from '../src/components.js';
import { place } from '../src/input/placement.js';

test('O: у инструмента и у поставленной детали сторона выхода идёт по кругу', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  s.tool = { type: 'drill', rot: 0 };
  ok(cycleOut(s));
  eq(s.tool.params.out, 'L');
  s.tool = null;
  let at = null;
  for (let y = 0; y < s.grid.h && !at; y++) for (let x = 0; x < s.grid.w && !at; x++) if (place(s, 'drill', x, y, 0)) at = { x, y };
  ok(at, 'бур поставлен');
  s.hover = at;
  const before = itemPorts(getTile(s, at.x, at.y)).out;
  ok(cycleOut(s));
  ok(itemPorts(getTile(s, at.x, at.y)).out !== before);
  for (let i = 0; i < 2; i++) cycleOut(s); // у бура три стороны: вал сзади
  eq(getTile(s, at.x, at.y).params.out, undefined);
});

test('O: у ленты выход не выбирается', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  s.tool = { type: 'belt', rot: 0 };
  ok(!cycleOut(s));
});
