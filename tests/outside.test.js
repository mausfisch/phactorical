// 13.12: выход станка можно развернуть (params.out), прежний выход становится входом.
import { test, eq, ok } from './lib.js';
import { itemPorts, outSides } from '../src/components.js';

test('выход станка: по умолчанию вперёд, можно влево; вал сзади не трогаем', () => {
  const t = { type: 'press', rot: 0, params: {} };
  const a = itemPorts(t);
  const b = itemPorts({ ...t, params: { out: 'L' } });
  ok(a.out !== b.out, 'выход не сменился');
  ok(!b.in.includes(b.out), 'выход остался и входом');
  ok(b.in.includes(a.out), 'прежний выход не стал входом');
  ok(!outSides('press').includes('B'), 'сзади вал — туда выход нельзя');
  eq(outSides('belt'), []);
});
