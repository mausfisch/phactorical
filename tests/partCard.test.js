import { eq, ok, test } from './lib.js';
import { costOf, CRAFT } from '../src/economy.js';
import { cardModel } from '../src/ui/partCard.js';

const items = (list) => list.join(',');

test('A25: бур потребляет мощность, а продукт зависит от залежи', () => {
  const state = { grid: { w: 2, h: 1, terrain: ['ore', 'cu'] }, hover: { x: 0, y: 0 } };
  const card = cardModel('drill', state);
  eq(items(card.ins), 'power');
  eq(items(card.outs), 'ore');
  eq(items(card.ups), 'carbide');
  state.hover.x = 1;
  eq(items(cardModel('drill', state).outs), 'cu_ore');
  state.hover = null;
  eq(items(cardModel('drill', state).outs), 'ore,cu_ore');
  eq(items(cardModel('drill', {}).outs), 'ore');
});

test('A25: у молота руда и вал на входе, детали на выходе, цена и формула темпа удара', () => {
  const card = cardModel('press', { level: {} });
  eq(items(card.ins), 'ore,power');
  eq(items(card.outs), 'parts');
  eq(items(card.ports.mech), 'B');
  eq(items(card.ports.in), 'L,R');
  eq(card.ports.out, 'F');
  eq(card.cost, costOf('press'));
  eq(card.craft, null);
  eq(card.formula.id, 'press_rate');
});

test('A25: ворот отдаёт мощность, песочница показывает цену из склада', () => {
  const card = cardModel('crank', { level: { sandbox: true } });
  eq(items(card.outs), 'power');
  eq(card.cost, costOf('crank'));
  eq(card.craft.ore, CRAFT.crank.ore);
  ok(card.formula.html.includes('sin'));
});

test('A25: сборщик показывает входы и выход рецепта по умолчанию, склад не изобретает потоки', () => {
  const card = cardModel('assembler', {});
  eq(items(card.ins), 'wire,sheet,gear,power');
  eq(items(card.outs), 'motor');
  const storage = cardModel('storage', {});
  eq(storage.ins.length, 0);
  eq(storage.outs.length, 0);
  eq(storage.formula, null);
});
