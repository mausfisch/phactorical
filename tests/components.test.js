import { test, eq } from './lib.js';
import { COMPONENTS, mechPorts, itemPorts, defaultParams, makeTile } from '../src/components.js';

const sortP = (a) => [...a].sort((p, q) => p.dir - q.dir);

test('components: механические порты с поворотом и редуктором', () => {
  eq(sortP(mechPorts(makeTile('gearbox', 0, { z1: 40, z2: 10 }))), [{ dir: 0, g: 4 }, { dir: 2, g: 1 }]);
  eq(sortP(mechPorts(makeTile('gearbox', 1, { z1: 40, z2: 10 }))), [{ dir: 1, g: 4 }, { dir: 3, g: 1 }]);
  eq(sortP(mechPorts(makeTile('bevel', 0))).map((p) => p.dir), [1, 2]);
  eq(sortP(mechPorts(makeTile('tee', 0))).map((p) => p.dir), [0, 1, 2]);
  eq(mechPorts(makeTile('belt', 0)), []);
});

test('components: предметные порты', () => {
  const bp = itemPorts(makeTile('belt', 0)); eq([...bp.in].sort(), [1, 2, 3]); eq(bp.out, 0);
  const pp = itemPorts(makeTile('press', 2)); eq([...pp.in].sort(), [1, 3]); eq(pp.out, 2);
  eq(itemPorts(makeTile('shaft', 0)), { in: [], out: null });
});

test('components: параметры и каталог', () => {
  eq(defaultParams('crank'), { R: 0.25, alphaDeg: 45 });
  eq(defaultParams('steam'), { pBar: 4, cutoff: 1 });
  eq(COMPONENTS.storage.placeable, false); eq(COMPONENTS.coaldock.placeable, false);
  eq(Object.keys(COMPONENTS).length, 38); // 15 + 8 модулей TZ-B7 + муфта TZ-B8 + ветряк, тормоз, фонарь TZ-A13 + 11 завода TZ-B9
});
