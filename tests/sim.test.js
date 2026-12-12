import { test, eq, close, ok } from './lib.js';
import { createState, setTile, getTile } from '../src/state.js';
import { makeTile } from '../src/components.js';
import { buildMechGraph, mechComponents, buildBelts, itemTarget } from '../src/sim/topology.js';

const TERRAIN = { '.': 'ground', o: 'ore', '~': 'river', D: 'dock', '#': 'rock' };

/** Поле w×h из строк рельефа и список тайлов [type, x, y, rot, params?]. */
export function mk(w, h, rows, tiles) {
  const s = createState();
  const terrain = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) terrain.push(TERRAIN[rows[y][x]] || 'ground');
  s.grid = { w, h, terrain, tiles: new Array(w * h).fill(null) };
  for (const [type, x, y, rot, params] of tiles) setTile(s, x, y, makeTile(type, rot || 0, params || {}));
  return s;
}

// ворот → вал → подъёмник → склад
const s1 = () => mk(4, 1, ['..o.'], [
  ['crank', 0, 0, 0, { R: 0.4, alphaDeg: 90 }], ['shaft', 1, 0, 0], ['hoist', 2, 0, 0, { m: 40, r: 0.15 }], ['storage', 3, 0, 0]]);

test('topology: сеть валов и цель предметов', () => {
  const s = s1();
  const g = buildMechGraph(s);
  const comps = mechComponents(s, g);
  eq(comps.length, 1);
  eq(comps[0].sources, ['0,0']);
  eq(itemTarget(s, 2, 0), '3,0');
  eq(itemTarget(s, 1, 0), null);
});

test('topology: боковой вход ленты — одна группа', () => {
  // (2,1) смотрит вверх и вливается в бок ленты (2,0); у привода вход только сзади
  const s2 = mk(3, 2, ['...', '...'], [['belt', 0, 0, 0], ['beltdrive', 1, 0, 0], ['belt', 2, 0, 0], ['belt', 2, 1, 3]]);
  const b2 = buildBelts(s2);
  eq(b2.length, 1); eq(b2[0].drive, '1,0'); eq(b2[0].exit, '2,0'); eq(b2[0].target, null);
  eq(b2[0].tiles.length, 4); ok(!b2[0].loop);
});

test('topology: кольцо из лент', () => {
  const s3 = mk(2, 2, ['..', '..'], [['belt', 0, 0, 0], ['belt', 1, 0, 1], ['belt', 1, 1, 2], ['belt', 0, 1, 3]]);
  const b = buildBelts(s3);
  eq(b.length, 1); ok(b[0].loop); eq(b[0].exit, null);
});

test('topology: валы не соединяются без встречного порта', () => {
  // вал вдоль x и вал вдоль y рядом — не связаны
  const s = mk(2, 1, ['..'], [['shaft', 0, 0, 0], ['shaft', 1, 0, 1]]);
  eq(mechComponents(s, buildMechGraph(s)).length, 2);
});
