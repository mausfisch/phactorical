import { close, eq, ok, test } from './lib.js';
import { createState } from '../src/state.js';
import { getLevel, LEVELS, loadLevel } from '../src/levels/levels.js';
import { changeLabValue, LAB_LEVELS, labReading, labValue } from '../src/levels/labs.js';
import { linkedLevel } from '../src/scenes/menuScene.js';

test('лаборатория: отдельные стенды не меняют порядок кампании', () => {
  eq(LEVELS.map((level) => level.id), ['ch1', 'ch2', 'ch3', 'ch4']);
  eq(linkedLevel(new URLSearchParams('demo=1')), 'lab-mine');
  for (const level of LAB_LEVELS) eq(getLevel(level.id), level);
});

test('шахта: изменение угла запускает подъёмник, тяжёлая бадья даёт меньшую подачу', () => {
  const state = createState();
  loadLevel(state, 'lab-mine');
  const [first, second] = state.level.lab.steps;
  const before = labReading(state);
  eq(before.output, 0);
  close(before.startTorque, 200 * 0.4 / Math.SQRT2);
  eq(changeLabValue(state, first.control, 91), false);
  eq(labValue(state, first.control), 45);
  ok(changeLabValue(state, first.control, 90));
  const working = labReading(state);
  close(working.startTorque, 80);
  close(working.output, 0.28892045);
  close(working.input, working.useful + working.losses);
  ok(changeLabValue(state, second.control, 80));
  const heavy = labReading(state);
  ok(heavy.loadTorque > working.loadTorque);
  eq(heavy.output, 0);
});

test('редуктор: на 40 зубьях вдвое медленнее, на 10 зубьях выигрываем в скорости, теряем в моменте', () => {
  const state = createState();
  loadLevel(state, 'lab-gears');
  const [first, second] = state.level.lab.steps;
  const base = labReading(state);
  close(base.wOut, base.wIn);
  ok(changeLabValue(state, first.control, 40));
  const slow = labReading(state);
  close(slow.wOut, slow.wIn / 2);
  ok(slow.MOut > slow.MIn);
  ok(changeLabValue(state, second.control, 10));
  const fast = labReading(state);
  close(fast.wOut, fast.wIn * 2);
  ok(fast.MOut < fast.MIn && fast.losses > 0);
  close(fast.input, fast.useful + fast.losses);
});
