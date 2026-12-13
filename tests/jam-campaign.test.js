import { eq, ok, test } from './lib.js';
import { createState, getTile } from '../src/state.js';
import { applyCampaignStarter } from '../src/levels/campaignHelp.js';
import { loadLevel } from '../src/levels/levels.js';
import { canPlace, place } from '../src/input/placement.js';
import { canUndo, flush, undo } from '../src/edit/history.js';
import { solve } from '../src/sim/sim.js';
import { update } from '../src/levels/progression.js';

test('кампания: стартовые схемы допустимы, требуют настройки и не перезаписывают тайлы', () => {
  for (const id of ['ch2', 'ch3']) {
    const state = createState();
    loadLevel(state, id);
    const level = state.level;
    for (const cell of level.naive) ok(canPlace(state, cell.type, cell.x, cell.y, cell.rot).ok);
    ok(applyCampaignStarter(state));
    const { x, y } = state.selected;
    ok(getTile(state, x, y));
    state.sim = solve(state);
    update(state, 0);
    ok(state.goals[0].ratio < 1);
    eq(applyCampaignStarter(state), false);
    loadLevel(state, id);
    eq(state.grid.tiles.filter((tile) => tile && !tile.locked).length, 0);
  }
});

test('кампания: отмена прошлой карты не трогает учебный стенд или следующую главу', () => {
  const state = createState();
  loadLevel(state, 'ch1');
  ok(place(state, 'crank', 2, 3, 0));
  flush(state);
  ok(canUndo(state));
  loadLevel(state, 'lab-mine');
  eq(canUndo(state), false);
  eq(undo(state), false);
  eq(getTile(state, 2, 3).type, 'crank');
});
