import { eq, ok, test } from './lib.js';
import { generateWorld, noise2 } from '../src/levels/worldgen.js';
import { loadLevel } from '../src/levels/levels.js';
import { createState } from '../src/state.js';
import { canPlace, place } from '../src/input/placement.js';
import { buyPlot, cellOwned, ecoOf, sell } from '../src/sandboxEco.js';
import { lastFreeSeed, parseSeed, readSandbox, restoreSandbox, saveSandbox } from '../src/sandboxSave.js';

test('B14: 128×96 по зерну, меняющийся рельеф, все ресурсы и доступная стартовая руда', () => {
  const a = generateWorld(19);
  const b = generateWorld(19);
  eq(a.map, b.map);
  ok(a.map.join('') !== generateWorld(20).map.join(''));
  eq([a.map[0].length, a.map.length], [128, 96]);
  for (const c of ['o', 'c', 'b', 'k', '#', 'C', 'D', '~']) ok(a.map.join('').includes(c), c);
  for (const n of a.richness) ok(n >= 0.5 && n <= 2);
  eq(noise2(3, 1.2, 5.1), noise2(3, 1.2, 5.1));
  ok(noise2(3, 1.2, 5.1) >= 0 && noise2(3, 1.2, 5.1) <= 1);
  const state = createState();
  loadLevel(state, 'free', { seed: 19 });
  const { x, y } = state.level.start;
  ok(canPlace(state, 'hoist', x - 3, y - 2, 0).ok);
  ok(cellOwned(state, x, y));
  ok(!cellOwned(state, 0, 0));
});

test('Песочница: сохранение возвращает постройки, ресурсы, рынок и камеру для того же зерна', () => {
  const db = new Map();
  const backend = { getItem: (id) => db.get(id), setItem: (id, data) => db.set(id, data) };
  const first = createState();
  loadLevel(first, 'free', { seed: 0 });
  const { x, y } = first.level.start;
  ok(place(first, 'crank', x + 1, y, 1));
  first.sim.storage.totals.ore = 450;
  sell(first, 'ore', 400);
  ok(buyPlot(first, `${Math.floor(x / 12) - 1},${Math.floor(y / 8)}`));
  first.camera = { x: x + 2, y, zoom: 1.5 };
  ok(saveSandbox(first, backend));
  eq(lastFreeSeed(backend), 0);
  eq(parseSeed(''), null);
  eq(readSandbox('free', 1, backend), null);
  const resume = createState();
  loadLevel(resume, 'free', { seed: 0 });
  ok(restoreSandbox(resume, readSandbox('free', 0, backend)));
  eq(resume.grid.tiles[y * resume.grid.w + x + 1].type, 'crank');
  eq(resume.sim.storage.totals.ore, 450);
  eq(ecoOf(resume), ecoOf(first));
  eq(resume.ui.resumeCamera, first.camera);
});

test('Полигон: земля и материалы не ограничивают строительство, отдельные склады можно ставить', () => {
  const state = createState();
  loadLevel(state, 'polygon');
  ok(cellOwned(state, 0, 0));
  ok(place(state, 'storage', 0, 0, 0));
  eq(state.grid.tiles[0].type, 'storage');
  eq(sell(state, 'ore', 1), 0);
});
