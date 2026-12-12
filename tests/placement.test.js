import { test, eq, ok } from './lib.js';
import { canPlace, place, remove, rotate, lineCells } from '../src/input/placement.js';
import { createState, getTile, setTile } from '../src/state.js';

function small() {
  const s = createState();
  s.grid = { w: 4, h: 1, terrain: ['ground', 'ore', 'river', 'rock'], tiles: [null, null, null, null] };
  s.level = { palette: ['shaft', 'hoist', 'waterwheel'] };
  return s;
}

test('placement: причины отказа по порядку', () => {
  const s = small();
  eq(canPlace(s, 'shaft', 9, 0, 0).reason, 'За краем карты');
  eq(canPlace(s, 'storage', 0, 0, 0).reason, 'Этот объект нельзя ставить');
  eq(canPlace(s, 'gearbox', 0, 0, 0).reason, 'Ещё не открыто');
  eq(canPlace(s, 'hoist', 0, 0, 0).reason, 'Нужна руда');
  eq(canPlace(s, 'waterwheel', 0, 0, 0).reason, 'Только на реке');
  eq(canPlace(s, 'shaft', 3, 0, 0).reason, 'Здесь скала');
});

test('placement: установка, занятость, событие', () => {
  const s = small();
  ok(place(s, 'shaft', 0, 0, 0));
  eq(canPlace(s, 'shaft', 0, 0, 0).reason, 'Клетка занята');
  ok(canPlace(s, 'shaft', 1, 0, 0).ok); // вал на руде можно
  eq(s.events.at(-1), { type: 'placed', x: 0, y: 0, tileType: 'shaft' });
});

test('placement: отказ пушит place_denied', () => {
  const s = small();
  ok(!place(s, 'hoist', 0, 0, 0));
  eq(s.events.at(-1), { type: 'place_denied', x: 0, y: 0, reason: 'Нужна руда' });
});

test('placement: поворот и удаление', () => {
  const s = small();
  place(s, 'shaft', 0, 0, 0);
  ok(rotate(s, 0, 0)); eq(getTile(s, 0, 0).rot, 1);
  eq(s.events.at(-1), { type: 'rotated', x: 0, y: 0 });
  s.selected = { x: 0, y: 0 };
  ok(remove(s, 0, 0)); eq(getTile(s, 0, 0), null); eq(s.selected, null);
  eq(s.events.at(-1), { type: 'removed', x: 0, y: 0, tileType: 'shaft' });
  setTile(s, 1, 0, { type: 'storage', rot: 0, params: {}, locked: true });
  ok(!remove(s, 1, 0)); eq(s.events.at(-1).reason, 'Это часть карты');
  ok(!remove(s, 2, 0)); ok(!rotate(s, 2, 0)); // пустые клетки
});

test('placement: линия по доминирующей оси', () => {
  eq(lineCells(0, 0, 3, 1), { cells: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }], rot: 0 });
  eq(lineCells(2, 5, 2, 3).rot, 3);
  eq(lineCells(2, 5, 2, 3).cells, [{ x: 2, y: 5 }, { x: 2, y: 4 }, { x: 2, y: 3 }]);
  eq(lineCells(1, 1, 1, 1), { cells: [{ x: 1, y: 1 }], rot: 0 });
});
