import { test, eq, ok, close } from './lib.js';
import { UPGRADES, SLOTS, upgradesFor, modsOf, hasMod, toggleMod, upgradedEta, finsFactor } from '../src/upgrades.js';
import { makeTile } from '../src/components.js';
import { upgradePrims } from '../src/render/models/upgradeVisuals.js';

test('upgrades: вал принимает все три, склад — ни одного', () => {
  eq(upgradesFor('shaft').map((u) => u.id).sort(), ['alloy', 'bearings', 'fins']);
  eq(upgradesFor('storage'), []);
});

test('upgrades: гнёзд два, третье не встаёт; снятие освобождает гнездо', () => {
  const t = makeTile('shaft');
  ok(toggleMod(t, 'bearings').ok);
  ok(toggleMod(t, 'alloy').ok);
  const r = toggleMod(t, 'fins');
  ok(!r.ok && r.reason.includes(String(SLOTS)));
  eq(modsOf(t), ['bearings', 'alloy']);
  ok(toggleMod(t, 'bearings').ok);
  eq(modsOf(t), ['alloy']);
  ok(hasMod(t, 'alloy') && !hasMod(t, 'bearings'));
});

test('upgrades: параметры заменяются целиком (кэш по объекту), пустой список убирает ключ', () => {
  const t = makeTile('shaft');
  const before = t.params;
  toggleMod(t, 'fins');
  ok(t.params !== before);
  toggleMod(t, 'fins');
  ok(!('mods' in t.params));
});

test('upgrades: hasMod не путает похожие id', () => {
  ok(!hasMod({ params: { mods: 'xbearings' } }, 'bearings'));
  ok(hasMod({ params: { mods: 'alloy,bearings' } }, 'bearings'));
});

test('upgrades: подшипники — потери × 0,4; рёбра — теплоотдача × 3', () => {
  const t = makeTile('gearbox');
  close(upgradedEta(t, 0.95), 0.95);
  toggleMod(t, 'bearings');
  close(upgradedEta(t, 0.95), 0.98);
  eq(finsFactor(t), 1);
  toggleMod(t, 'fins');
  eq(finsFactor(t), 3);
});

test('upgrades: каждое улучшение видно на модели', () => {
  for (const id of Object.keys(UPGRADES)) {
    const t = makeTile(UPGRADES[id].applies[0]);
    ok(toggleMod(t, id).ok, id);
    ok(upgradePrims(t).length > 0, id);
  }
  eq(upgradePrims(makeTile('shaft')), []);
});

import { createState, setTile } from '../src/state.js';
import { solve } from '../src/sim/sim.js';

function chain(mods) {
  const s = createState();
  s.grid = { w: 4, h: 1, terrain: ['ground', 'ground', 'ore', 'ground'], tiles: new Array(4).fill(null) };
  setTile(s, 0, 0, makeTile('crank', 0, { R: 0.4, alphaDeg: 90 }));
  setTile(s, 1, 0, makeTile('shaft', 0, mods ? { mods } : {}));
  setTile(s, 2, 0, makeTile('hoist', 0, { m: 40, r: 0.15 }));
  setTile(s, 3, 0, makeTile('storage', 0));
  return s;
}

test('upgrades: подшипники на валу поднимают КПД пути до подъёмника с 0,99 до 0,996', () => {
  const a = chain('');
  const b = chain('bearings');
  const ra = solve(a);
  const rb = solve(b);
  const ea = (ra.tiles || a.sim.tiles)['2,0'].eta;
  const eb = (rb.tiles || b.sim.tiles)['2,0'].eta;
  close(ea, 0.99, 1e-6);
  close(eb, 0.996, 1e-6);
});

import { PRESET_BLUEPRINTS, encodeBlueprint, decodeBlueprint } from '../src/edit/blueprints.js';

test('образцы чертежей: проходят проверку разбора и умещаются в рамку', () => {
  for (const bp of PRESET_BLUEPRINTS) {
    const r = decodeBlueprint(encodeBlueprint(bp));
    ok(r.ok, `${bp.name}: ${r.error}`);
  }
});
