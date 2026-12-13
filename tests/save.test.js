// Сохранение прогресса (TZ-A4 T1).
import { test, eq, ok } from './lib.js';
import { loadProgress, saveProgress, markCompleted, isUnlocked, levelOrder } from '../src/save.js';

const fake = () => ({ data: {}, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); } });

test('save: пустое хранилище — чистый прогресс', () => {
  eq(loadProgress(fake()), { completed: [], volume: 0.8, settings: {} }); // settings — TZ-A14 [contract]
});

test('save: битый JSON и бросающее хранилище не ломают игру', () => {
  const f = fake();
  f.setItem('phactorical.progress', '{bad json');
  eq(loadProgress(f).completed, []);
  const thrower = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  eq(loadProgress(thrower).completed, []);
  saveProgress({ completed: ['ch1'] }, thrower);
  eq(loadProgress(undefined).completed, []);
});

test('save: markCompleted без повторов и сохраняет', () => {
  const s = { progress: { completed: [], volume: 0.8 } };
  const g = fake();
  markCompleted(s, 'ch1', g);
  markCompleted(s, 'ch1', g);
  eq(s.progress.completed, ['ch1']);
  eq(JSON.parse(g.getItem('phactorical.progress')).completed, ['ch1']);
});

test('save: глава открыта, если пройдена предыдущая; песочница — после главы 1', () => {
  const order = ['ch1', 'ch2', 'ch3', 'rocket'];
  ok(isUnlocked({ completed: [] }, 'ch1', order));
  ok(!isUnlocked({ completed: [] }, 'ch2', order));
  ok(isUnlocked({ completed: ['ch1', 'ch2'] }, 'ch3', order));
  ok(!isUnlocked({ completed: [] }, 'sandbox', order));
  ok(isUnlocked({ completed: ['ch1'] }, 'sandbox', order));
  ok(isUnlocked({ completed: [] }, 'ch3', order, true), 'unlockall');
  eq(levelOrder([{ id: 'ch1' }, { id: 'ch2' }, null]), ['ch1', 'ch2', 'ch3', 'rocket']);
});
