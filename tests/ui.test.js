import { test, eq, ok } from './lib.js';
import { statusText, unlockHint, rowsFor } from '../src/ui/inspector.js';
import { formatGoal } from '../src/ui/goals.js';
import { alphaFromPointer } from '../src/render/overlay.js';
import { makeTile } from '../src/components.js';
import { createState } from '../src/state.js';

test('ui: подписи статусов', () => {
  eq(statusText('ok'), 'Работает');
  eq(statusText('stalled'), 'Встал: не хватает момента');
  eq(statusText('coal_limited'), 'Не хватает угля');
  eq(statusText(undefined), '—');
});

test('ui: когда откроется формула', () => {
  eq(unlockHint('start'), 'в начале главы');
  eq(unlockHint({ event: 'stalled' }), 'когда что-то встанет');
  eq(unlockHint({ event: 'goal_progress', ratio: 0.5 }), 'на полпути к цели');
  eq(unlockHint({ event: 'goal_progress', ratio: 0.75 }), 'когда цель почти достигнута');
  eq(unlockHint({ event: 'placed', tileType: 'drill' }), 'когда поставишь «Бур»');
  eq(unlockHint({ event: 'overloaded' }), 'когда лента перегрузится');
});

test('ui: строки чисел инспектора', () => {
  const s = createState();
  const rows = rowsFor(makeTile('crank', 0, { R: 0.4, alphaDeg: 90 }), { omega: 0.963, torque: 59.45, power: 57.3, info: { M0: 80, w0: 3.75 } }, s);
  eq(rows.map((r) => r[0]), ['M₀', 'ω₀', 'ω', 'M', 'P', 'P max']);
  eq(rows[0][1], '80,0 Н·м');
  eq(rowsFor(makeTile('shaft'), undefined, s).map((r) => r[1]), ['—', '—']);
  const st = rowsFor(makeTile('storage'), { info: { rates: { ore: 0.3, coal: 0, parts: 0.1 }, totals: { ore: 12, coal: 0, parts: 4 } } }, s);
  ok(st.some((r) => r[0] === 'Руда' && r[1].includes('кг/с')));
  ok(st.some((r) => r[0] === 'Детали' && r[1].includes('дет/мин')));
});

test('ui: формат цели', () => {
  eq(formatGoal({ item: 'ore', current: 0.29, target: 0.3, held: 3.2, hold: 10 }), { current: '17,4 кг/мин', target: '18,0 кг/мин', held: '3 / 10 с' }); // в минуту — переделка 13.12
  eq(formatGoal({ item: 'parts', current: 4.1 / 60, target: 4 / 60, held: 0, hold: 10 }).current, '4,10 шт/мин');
});

test('ui: угол силы по положению курсора', () => {
  eq(alphaFromPointer(0, 0, 10, 0), 0);
  eq(alphaFromPointer(0, 0, 0, -10), 90);
  eq(alphaFromPointer(0, 0, -10, -0.1), 180);
  eq(alphaFromPointer(0, 0, 10, -10.5), 45); // шаг 5°
  eq(alphaFromPointer(0, 0, 10, 5), 0); // ниже рукояти — упор в 0
  eq(alphaFromPointer(0, 0, -10, 5), 180);
});

import { goalNumbers as gn2 } from '../src/ui/goals.js';
test('цель: ползучий поток вставшей сети показывается нулём', () => {
  eq(gn2({ item: 'ore', current: 1.9e-7, target: 0.3 }).cur, 0);
  ok(gn2({ item: 'ore', current: 0.1, target: 0.3 }).cur > 5);
});
