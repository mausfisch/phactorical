import { eq, ok, test } from './lib.js';
import { clampCamera, stepCamera } from '../src/render/camera.js';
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

test('A19 T3: камера видит шесть клеток снаружи, затем резинка возвращает её на поле', () => {
  const camera = { x: -100, y: 100, zoom: 1, vx: -7, vy: 7 };
  clampCamera(camera, grid);
  eq(camera.x, -6);
  eq(camera.y, grid.h + 6);
  eq(camera.vx, 0);
  eq(camera.vy, 0);
  for (let i = 0; i < 160; i++) stepCamera(camera, grid, 0.016);
  eq(camera.x, 0);
  eq(camera.y, grid.h);
  camera.x = 1;
  camera.vx = -1000;
  stepCamera(camera, grid, 0.1);
  eq(camera.x, -6);
});

test('A19 T1: река вдоль берега выходит за поле только концами русла', () => {
  const river = { w: 4, h: 5, terrain: Array.from({ length: 20 }, (_, i) => i % 4 < 2 ? 'river' : 'ground') };
  eq(outerTerrain(river, -1, 2, 8), 'ground');
  eq(outerTerrain(river, 0, -3), 'river');
  eq(outerTerrain(river, 1, river.h + 2), 'river');
});
