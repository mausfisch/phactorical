import { eq, ok, test } from './lib.js';
import { outerTerrain } from '../src/render/horizon.js';
import { canPlace } from '../src/input/placement.js';
import { createState } from '../src/state.js';

const grid = {
  w: 3, h: 3,
  terrain: ['ground', 'ground', 'river', 'river', 'ground', 'ground', 'ground', 'river', 'ground'],
};

test('A19 T1: русло продолжается влево и через верхнюю и нижнюю границы', () => {
  for (let i = 1; i <= 12; i++) {
    eq(outerTerrain(grid, -i, 1), 'river');
    eq(outerTerrain(grid, 2, -i), 'river');
    eq(outerTerrain(grid, 1, grid.h + i - 1), 'river');
  }
  eq(outerTerrain(grid, -13, 1), null);
  eq(outerTerrain(grid, 1, grid.h + 12), null);
  eq(outerTerrain(grid, 0, 1), null);
});

test('A19 T1: руда редкая и детерминированная, дальние клетки не рисуются и не застраиваются', () => {
  const terrain = Array.from({ length: 12 * 13 }, (_, i) => {
    const x = -1 - i % 12;
    const y = 2 + Math.floor(i / 12);
    const first = outerTerrain(grid, x, y, 8);
    eq(outerTerrain(grid, x, y, 8), first);
    return first;
  });
  const ore = terrain.filter((t) => t === 'ore').length;
  ok(ore > 0 && ore < terrain.length / 10);
  const state = createState();
  state.level = { palette: ['shaft'], sandbox: true, freeBuild: true };
  eq(canPlace(state, 'shaft', -1, 0, 0).ok, false);
});
