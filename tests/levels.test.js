import { terrainKind } from '../src/input/placement.js';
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
      ok(COMPONENTS[t.type].placeOn.includes(terrainKind(pm.terrain[t.y * pm.w + t.x])), `${level.id}: ${t.type} на ${pm.terrain[t.y * pm.w + t.x]}`);
      ok(!pm.preplaced.some((p) => p.x === t.x && p.y === t.y), `${level.id}: ${t.type} на занятой клетке`);
    }
    ok(level.solution.length > 0 && level.naive.length > 0, `${level.id}: нет эталонов`);
  }
});

test('formulas: 45 формул (23 учебника + 6 модулей TZ-B7 + 8 прочности TZ-B8 + котёл TZ-B4 + ветер и тормоз TZ-A13 + 5 завода TZ-B9), уникальные id, у каждой есть к чему относиться', async () => {
  const { FORMULAS } = await import('../src/formulas.js');
  eq(FORMULAS.length, 45);
  eq(new Set(FORMULAS.map((f) => f.id)).size, 45);
  for (const f of FORMULAS) {
    ok(f.appliesTo && f.appliesTo.length > 0, `${f.id}: appliesTo`);
    ok(f.html && f.title && f.explain, `${f.id}: тексты`);
    ok(f.unlock === 'start' || (f.unlock && f.unlock.event), `${f.id}: unlock`);
    ok([1, 2, 3, 4].includes(f.chapter), `${f.id}: глава`);
  }
});

test('formulas: открытые и закрытые для типа', async () => {
  const { formulasFor, formulaById } = await import('../src/formulas.js');
  const r = formulasFor('crank', new Set(['lever']));
  eq(r.unlocked.length, 1); eq(r.unlocked[0].id, 'lever'); ok(r.locked.length >= 3);
  eq(formulaById('gear_ratio').chapter, 2);
});

test('formulas: подстановка не бросает и без результатов решателя', async () => {
  const { FORMULAS } = await import('../src/formulas.js');
  const { makeTile } = await import('../src/components.js');
  const { C } = await import('../src/physics.js');
  const s = createState();
  for (const f of FORMULAS) for (const type of f.appliesTo) {
    if (type === 'rocket') continue;
    const v = f.values({ tile: makeTile(type), res: undefined, C, state: s });
    ok(typeof v === 'string', `${f.id}/${type}`);
  }
});

test('formulas: подстановка с числами — рычаг и редуктор', async () => {
  const { formulaById } = await import('../src/formulas.js');
  const { makeTile } = await import('../src/components.js');
  const { C } = await import('../src/physics.js');
  const lever = formulaById('lever').values({ tile: makeTile('crank', 0, { R: 0.6, alphaDeg: 90 }), res: undefined, C, state: createState() });
  eq(lever, '200 Н · 0,600 м · sin 90° = 120 Н·м');
  const gr = formulaById('gear_ratio').values({ tile: makeTile('gearbox', 0, { z1: 40, z2: 10 }), res: { omega: 1.1, info: { wIn: 1.1, wOut: 4.4 } }, C, state: createState() });
  eq(gr, '1,10 рад/с · 40/10 = 4,40 рад/с');
});

test('progression: цель держится hold секунд подряд', () => {
  const s = createState(); loadLevel(s, 'ch1');
  s.sim.storage.rates.ore = 0.31; progression.update(s, 5); ok(!s.goals[0].done);
  s.sim.storage.rates.ore = 0.29; progression.update(s, 0.1); eq(s.goals[0].held, 0);
  s.sim.storage.rates.ore = 0.31; progression.update(s, 5); progression.update(s, 5); ok(s.goals[0].done);
  ok(s.events.some((e) => e.type === 'level_complete'));
});

test('progression: формула открывается событием один раз', () => {
  const s = createState(); loadLevel(s, 'ch1');
  ok(s.unlockedFormulas.has('lever') && s.unlockedFormulas.has('hoist_load'));
  ok(!s.unlockedFormulas.has('source_line'));
  s.events = [{ type: 'stalled', x: 2, y: 3 }]; progression.update(s, 0); ok(s.unlockedFormulas.has('source_line'));
  eq(s.events.filter((e) => e.type === 'formula_unlocked').length, 1);
  progression.update(s, 0); eq(s.events.filter((e) => e.type === 'formula_unlocked').length, 1);
});

test('progression: пороги 25/50/75 % и событие начала удержания', () => {
  const s = createState(); loadLevel(s, 'ch1');
  s.sim.storage.rates.ore = 0.16; progression.update(s, 0.1);
  eq(s.events.filter((e) => e.type === 'goal_progress').map((e) => e.ratio), [0.25, 0.5]);
  ok(s.unlockedFormulas.has('power'));
  s.sim.storage.rates.ore = 0.4; progression.update(s, 0.1);
  ok(s.events.some((e) => e.type === 'goal_hold_start'));
  progression.update(s, 0); // пауза: таймер стоит
  eq(Math.round(s.goals[0].held * 10), 1);
});

test('progression: перезагрузка уровня сбрасывает цель и формулы главы', () => {
  const s = createState(); loadLevel(s, 'ch1');
  s.events = [{ type: 'stalled', x: 0, y: 0 }]; progression.update(s, 0);
  s.sim.storage.rates.ore = 0.31; progression.update(s, 3);
  loadLevel(s, 'ch1');
  eq(s.goals[0].held, 0); ok(!s.unlockedFormulas.has('source_line')); eq(s.goals[0].fired, []);
});

test('баланс главы 1: эталон проходит, наивное — нет', () => {
  ok(run('ch1', getLevel('ch1').solution, 12).goals[0].done);
  ok(!run('ch1', getLevel('ch1').naive, 12).goals[0].done);
});

test('баланс главы 2: эталон проходит, наивное — нет', () => {
  ok(run('ch2', getLevel('ch2').solution, 12).goals[0].done);
  ok(!run('ch2', getLevel('ch2').naive, 12).goals[0].done);
  // TZ-B9: «Завод» — ТЭЦ без градирни не даёт тока, эталон берёт цель
  ok(run('ch4', getLevel('ch4').solution, 12).goals[0].done);
  ok(!run('ch4', getLevel('ch4').naive, 12).goals[0].done);
});
