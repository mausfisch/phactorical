import { test, eq, close, ok } from './lib.js';
import { createState, setTile, getTile } from '../src/state.js';
import { makeTile } from '../src/components.js';
import { buildMechGraph, mechComponents, buildBelts, itemTarget } from '../src/sim/topology.js';
import { solveMech } from '../src/sim/mech.js';
import { steamSource } from '../src/sim/steam.js';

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

const mech = (s, ctx = {}) => {
  const g = buildMechGraph(s);
  return solveMech(s, g, mechComponents(s, g), { coalIn: {}, beltOf: {}, oreDepth: 20, ...ctx });
};

test('mech: глава 1 — эталон PHYSICS §3.3', () => {
  const m1 = mech(s1());
  close(m1.networks[0].omega, 0.963068); eq(m1.networks[0].status, 'ok');
  close(m1.tiles['2,0'].torque, 58.86); close(m1.tiles['0,0'].info.M0, 80);
  close(m1.networks[0].Mref, 59.454545);
  close(m1.tiles['2,0'].power, 58.86 * 0.963068);
  eq(m1.tiles['0,0'].flowDirs, [0]); eq(m1.tiles['1,0'].flowDirs, [0]);
});

test('mech: ворот по умолчанию — встал', () => {
  const s = mk(4, 1, ['..o.'], [['crank', 0, 0, 0], ['shaft', 1, 0, 0], ['hoist', 2, 0, 0], ['storage', 3, 0, 0]]);
  const m = mech(s);
  eq(m.networks[0].status, 'stalled'); eq(m.networks[0].omega, 0); eq(m.tiles['2,0'].status, 'stalled');
});

test('mech: редуктор ×8 — колесо разгоняет бур', () => {
  const sG = mk(4, 1, ['~.o.'], [['waterwheel', 0, 0, 0], ['gearbox', 1, 0, 0, { z1: 80, z2: 10 }], ['drill', 2, 0, 0], ['storage', 3, 0, 0]]);
  const mG = mech(sG);
  close(mG.networks[0].omega, 0.997895); close(mG.tiles['2,0'].omega, 7.983158);
  close(mG.networks[0].Mref, 1010.526);
  close(mG.tiles['1,0'].info.wOut, 7.983158); close(mG.tiles['1,0'].info.wIn, 0.997895);
});

test('mech: кольцо с редуктором ×2 заклинивает', () => {
  const sJam = mk(3, 3, ['...', '...', '...'], [
    ['bevel', 0, 0, 3], ['gearbox', 1, 0, 0, { z1: 40, z2: 20 }], ['bevel', 2, 0, 0],
    ['bevel', 0, 1, 2], ['tee', 1, 1, 0], ['bevel', 2, 1, 1], ['crank', 1, 2, 3]]);
  const m = mech(sJam);
  eq(m.networks.length, 1); eq(m.networks[0].status, 'jammed'); eq(m.networks[0].omega, 0);
});

test('mech: кольцо без редуктора не заклинивает', () => {
  const s = mk(3, 3, ['...', '...', '...'], [
    ['bevel', 0, 0, 3], ['shaft', 1, 0, 0], ['bevel', 2, 0, 0],
    ['bevel', 0, 1, 2], ['tee', 1, 1, 0], ['bevel', 2, 1, 1], ['crank', 1, 2, 3]]);
  eq(mech(s).networks[0].status, 'ok');
});

test('mech: конфликт источников и нет источника', () => {
  const sC = mk(3, 1, ['...'], [['crank', 0, 0, 0], ['shaft', 1, 0, 0], ['crank', 2, 0, 2]]);
  eq(mech(sC).networks[0].status, 'conflict');
  eq(mech(mk(2, 1, ['.o'], [['shaft', 0, 0, 0], ['hoist', 1, 0, 0]])).networks[0].status, 'no_source');
});

test('mech: источник без нагрузки крутится на ω₀', () => {
  const m = mech(mk(1, 1, ['.'], [['crank', 0, 0, 0, { R: 0.4, alphaDeg: 90 }]]));
  eq(m.networks[0].status, 'ok'); close(m.networks[0].omega, 3.75);
});

test('steam: характеристика паровой машины', () => {
  const t = makeTile('steam', 0, { pBar: 4, cutoff: 1 });
  const a = steamSource(t, Infinity); close(a.M0, 1909.859); eq(a.w0, 8); eq(a.wCap, Infinity);
  const b = steamSource(t, 0.002); close(b.wCap, 0.957702);
  close(b.info.carnot, 0.1050864); close(b.info.cStar, 0.25); close(b.info.coalIn, 0.002);
});
