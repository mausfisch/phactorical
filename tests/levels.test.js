import { test, eq, ok } from './lib.js';
import { createState, getTile } from '../src/state.js';
import { COMPONENTS } from '../src/components.js';
import { LEVELS, getLevel, loadLevel, parseMap, applyTiles } from '../src/levels/levels.js';
import * as sim from '../src/sim/sim.js';
import * as progression from '../src/levels/progression.js';

/** Загрузить уровень, поставить тайлы, гонять решатель и прогрессию seconds секунд. */
export function run(levelId, tiles, seconds) {
  const s = createState();
  loadLevel(s, levelId);
  applyTiles(s, tiles);
  for (let i = 0; i < Math.round(seconds / 0.1); i++) {
    sim.step(s, 0.1);
    progression.update(s, 0.1);
    s.events.length = 0;
  }
  return s;
}

test('levels: разбор карты', () => {
  const pm = parseMap(['..o', '~S.']); eq(pm.w, 3); eq(pm.h, 2);
  eq(pm.terrain, ['ground', 'ground', 'ore', 'river', 'ground', 'ground']);
  eq(pm.preplaced, [{ x: 1, y: 1, type: 'storage', rot: 0 }]);
  eq(parseMap(['C']).terrain, ['dock']); eq(parseMap(['C']).preplaced[0].type, 'coaldock');
});

test('levels: загрузка главы 1', () => {
  const s = createState(); loadLevel(s, 'ch1');
  eq(s.grid.w, 10); eq(getTile(s, 5, 3).type, 'storage'); ok(getTile(s, 5, 3).locked); eq(s.level.id, 'ch1');
  eq(s.camera, { x: 5, y: 4, zoom: 1 });
});

test('levels: эталоны из палитры и на допустимом рельефе', () => {
  for (const level of LEVELS.filter(Boolean)) {
    const pm = parseMap(level.map);
    for (const t of [...level.solution, ...level.naive]) {
      ok(level.palette.includes(t.type), `${level.id}: ${t.type} не в палитре`);
      ok(COMPONENTS[t.type].placeOn.includes(pm.terrain[t.y * pm.w + t.x]), `${level.id}: ${t.type} на ${pm.terrain[t.y * pm.w + t.x]}`);
      ok(!pm.preplaced.some((p) => p.x === t.x && p.y === t.y), `${level.id}: ${t.type} на занятой клетке`);
    }
    ok(level.solution.length > 0 && level.naive.length > 0, `${level.id}: нет эталонов`);
  }
});
