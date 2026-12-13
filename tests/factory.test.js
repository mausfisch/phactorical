import { test, eq, ok, close } from './lib.js';
import { createState, setTile } from '../src/state.js';
import { makeTile } from '../src/components.js';
import { solve } from '../src/sim/sim.js';
import { C, windmillChar, tppPower, rankineEta } from '../src/physics.js';
import { FACTORY_RECIPES, electrolysisEnergy, deformWork, factoryRecipe } from '../src/recipes.js';

const T = { '.': 'ground', o: 'ore', c: 'cu', b: 'al', k: 'coalbed', D: 'dock', '~': 'river' };
function mk(rows, tiles) {
  const s = createState();
  const h = rows.length;
  const w = rows[0].length;
  const terrain = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) terrain.push(T[rows[y][x]] || 'ground');
  s.grid = { w, h, terrain, tiles: new Array(w * h).fill(null) };
  for (const [type, x, y, rot, params] of tiles) setTile(s, x, y, makeTile(type, rot || 0, params || {}));
  return s;
}

test('завод: числа рецептов из физики — Фарадей и деформация', () => {
  close(electrolysisEnergy(4.5, 3, 0.02698) / 1e6, 48.3, 0.01); // алюминий, МДж/кг (в жизни 47–54)
  close(electrolysisEnergy(0.3, 2, 0.06355) / 1e6, 0.911, 0.01); // рафинирование меди
  close(deformWork(120e6, 7870, 10, 0.6) / 1e3, 58.5, 0.01); // горячая прокатка, кДж/кг
  close(FACTORY_RECIPES.iron.inputs[1].kg, 0.352, 0.01); // уголь на плавку
  eq(factoryRecipe('assembler', { recipe: 'рама' }).id, 'frame');
});

test('завод: ТЭЦ — КПД Ренкина 0,6·(1 − 313/813) и мощность от угля', () => {
  close(rankineEta(), 0.6 * (1 - 313 / 813), 1e-12);
  close(tppPower(0.002), 0.002 * 29e6 * 0.88 * rankineEta() * 0.97, 1e-9);
});

// печь: руда с подъёмника слева, уголь с пристани справа, дутьё — ветряк сзади, железо — на склад
const smelt = () => mk([
  '.....',
  '..o..',
  '.....',
  '..D..',
], [
  ['crank', 2, 0, 1, { R: 0.4, alphaDeg: 90 }], ['hoist', 2, 1, 1, { m: 40, r: 0.15 }],
  ['smelter', 2, 2, 0], ['coaldock', 2, 3, 3], ['windmill', 1, 2, 0], ['storage', 3, 2, 0],
]);

test('завод: плавильная печь — железо идёт на склад, темп ограничен углём', () => {
  const s = smelt();
  const r = solve(s);
  const f = r.tiles['2,2'];
  ok(r.storage.rates.iron > 0, `железо ${r.storage.rates.iron}`);
  const rec = FACTORY_RECIPES.iron;
  close(r.storage.rates.iron, (C.COALDOCK_RATE / rec.inputs[1].kg) * rec.output.kg, 1e-6);
  eq(f.status, 'starved');
  eq(f.info.short, 'coal');
});

test('завод: подъёмник на медной руде добывает медную руду', () => {
  const s = mk(['..c.'], [['crank', 0, 0, 0, { R: 0.4, alphaDeg: 90 }], ['shaft', 1, 0, 0], ['hoist', 2, 0, 0, { m: 40, r: 0.15 }], ['storage', 3, 0, 0]]);
  const r = solve(s);
  ok(r.storage.rates.cu_ore > 0 && r.storage.rates.ore === 0);
});

// электролиз алюминия: бокситы с подъёмника, ток — генератор на ветряке; сети мало — работает долей k
const alu = (Mg) => mk([
  '.....',
  '..b..',
  '.....',
], [
  ['crank', 2, 0, 1, { R: 0.4, alphaDeg: 90 }], ['hoist', 2, 1, 1, { m: 40, r: 0.15 }],
  ['electrolyzer', 2, 2, 0, { recipe: 'алюминий' }], ['storage', 3, 2, 0],
  ['windmill', 0, 2, 0], ['generator', 1, 2, 0, { M: Mg }],
]);

test('завод: электролизёр берёт мощность из сети; не хватает — работает долей k = P_ген/P_нужно', () => {
  const s = alu(1000);
  const r = solve(s);
  const e = r.tiles['2,2'];
  const g = r.tiles['1,2'];
  ok(g.info.Pe > 0, 'генератор даёт ток');
  const { M0, w0 } = windmillChar(4);
  const wg = r.tiles['1,2'].omega;
  close(g.info.Pe, C.ETA_GEN * 1000 * wg, 1e-9);
  const k = e.info.grid.k;
  ok(k > 0 && k < 1, `k = ${k}`);
  close(k, g.info.Pe / e.info.Pneed, 1e-9);
  eq(e.status, 'low_power');
  const rec = FACTORY_RECIPES.aluminium;
  close(r.storage.rates.aluminium, ((k * C.P_ELECTROLYZER) / rec.energy.E) * rec.output.kg, 1e-6);
  ok(w0 > 0 && M0 > 0);
});

test('завод: фонарь без сети не горит, с генератором — горит', () => {
  const off = solve(mk(['...'], [['lamp', 1, 0, 0]]));
  eq(off.tiles['1,0'].status, 'no_power');
  eq(off.tiles['1,0'].info.lit, 0);
  const on = solve(mk(['....'], [['windmill', 0, 0, 0], ['generator', 1, 0, 0, { M: 500 }], ['lamp', 2, 0, 0]]));
  eq(on.tiles['2,0'].info.lit, 1);
});

test('завод: ЛЭП — опоры соединяют сеть через пролёт до 5 клеток', () => {
  const s = mk(['.........'], [['windmill', 0, 0, 0], ['generator', 1, 0, 0, { M: 500 }], ['pole', 2, 0, 0], ['pole', 7, 0, 0], ['lamp', 8, 0, 0]]);
  eq(solve(s).tiles['8,0'].info.lit, 1);
  const far = mk(['..........'], [['windmill', 0, 0, 0], ['generator', 1, 0, 0, { M: 500 }], ['pole', 2, 0, 0], ['pole', 8, 0, 0], ['lamp', 9, 0, 0]]);
  eq(solve(far).tiles['9,0'].info.lit, 0);
});

// ТЭЦ: уголь с пристани → котёл (сзади турбины), турбогенератор спереди, градирня сбоку, фонарь у генератора
const tpp = (withTower) => mk([
  '.....',
  'D....',
  '.....',
], [
  ['coaldock', 0, 1, 0], ['tpp_boiler', 1, 1, 0], ['tpp_turbine', 2, 1, 0], ['tpp_gen', 3, 1, 0], ['lamp', 4, 1, 0],
  ...(withTower ? [['tpp_tower', 2, 0, 0]] : []),
]);

test('завод: ТЭЦ из четырёх блоков даёт P = ṁ·q·η_котла·η_цикла·η_ген', () => {
  const r = solve(tpp(true));
  const t = r.tiles['2,1'];
  eq(t.status, 'ok');
  close(t.info.tpp.Pe, tppPower(C.COALDOCK_RATE), 1e-9);
  close(r.tiles['3,1'].info.Pe, tppPower(C.COALDOCK_RATE), 1e-9);
  eq(r.tiles['4,1'].info.lit, 1);
});

test('завод: ТЭЦ без градирни не работает и говорит, чего не хватает', () => {
  const r = solve(tpp(false));
  const t = r.tiles['2,1'];
  eq(t.status, 'tpp_incomplete');
  ok(t.info.tpp.missing.includes('градирня сбоку'));
  eq(r.tiles['4,1'].status, 'no_power');
});

test('завод: две турбины делят топливо общего котла; неполная турбина его не расходует', () => {
  const s = mk(['.....D....', '..........', '..........'], [
    ['coaldock', 5, 0, 1], ['tpp_boiler', 5, 1, 0],
    ['tpp_turbine', 4, 1, 2], ['tpp_gen', 3, 1], ['tpp_tower', 4, 2],
    ['tpp_turbine', 6, 1, 0], ['tpp_gen', 7, 1], ['tpp_tower', 6, 2],
  ]);
  const expected = tppPower(C.COALDOCK_RATE);
  const shared = solve(s);
  for (const key of ['3,1', '7,1']) close(shared.tiles[key].info.Pe, expected / 2, 1e-9);
  close(shared.tiles['5,1'].info.tpp.coal, C.COALDOCK_RATE, 1e-9);
  close(shared.tiles['5,1'].info.tpp.Pe, expected, 1e-9);
  setTile(s, 4, 2, null);
  const single = solve(s);
  eq(single.tiles['4,1'].status, 'tpp_incomplete');
  close(single.tiles['7,1'].info.Pe, expected, 1e-9);
});
