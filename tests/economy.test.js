// 13.12: бюджет глав — эталон влезает, перерасход не даёт ставить, снос возвращает деньги.
import { test, eq, ok } from './lib.js';
import { createState } from '../src/state.js';
import { loadLevel, getLevel } from '../src/levels/levels.js';
import { levelBudget, costOfTiles, moneyLeft, spent } from '../src/economy.js';
import { place, remove, canPlace } from '../src/input/placement.js';

test('бюджет: у каждой главы есть, эталон влезает с запасом, в песочнице бюджета нет', () => {
  for (const id of ['ch1', 'ch2', 'ch3', 'ch4']) {
    const L = getLevel(id);
    const b = levelBudget(L);
    const c = costOfTiles(L.solution);
    ok(b >= c && b <= c * 1.5 + 10, `${id}: бюджет ${b}, эталон ${c}`);
  }
  eq(levelBudget(getLevel('sandbox')), null);
});

test('бюджет: перерасход не ставится, снос возвращает', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  const b = levelBudget(s.level);
  let x = 0;
  let placed = 0;
  while (moneyLeft(s) >= 2 && x < 24 * 16) {
    const cx = x % s.grid.w;
    const cy = Math.floor(x / s.grid.w);
    if (canPlace(s, 'shaft', cx, cy, 0).ok) { place(s, 'shaft', cx, cy, 0); placed++; }
    x++;
  }
  ok(spent(s) <= b, 'перерасход');
  const free = [...Array(s.grid.w * s.grid.h).keys()].find((i) => !s.grid.tiles[i] && canPlace({ ...s, level: { ...s.level, budget: 1e9 } }, 'shaft', i % s.grid.w, Math.floor(i / s.grid.w), 0).ok);
  if (free != null) eq(canPlace(s, 'shaft', free % s.grid.w, Math.floor(free / s.grid.w), 0).reason, 'Не хватает бюджета');
  const i = s.grid.tiles.findIndex((t) => t && t.type === 'shaft');
  const before = moneyLeft(s);
  remove(s, i % s.grid.w, Math.floor(i / s.grid.w));
  eq(moneyLeft(s), before + 2);
  ok(placed > 0);
});
