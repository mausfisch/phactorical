import { ecoOf } from '../src/sandboxEco.js';
// TZ-A15 (часть): пипетка Q, поворот в обе стороны, Tab по вкладкам.
import { test, eq, ok } from './lib.js';
import { createState, getTile } from '../src/state.js';
import { loadLevel } from '../src/levels/levels.js';
import { place } from '../src/input/placement.js';
import { pipette, rotateTool } from '../src/input/input.js';
import { cycleGroup, visibleTools } from '../src/ui/palette.js';

test('A15: пипетка берёт тип, поворот и параметры детали; над пустым — снимает инструмент', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  ecoOf(s).plots = ['0,0','1,0','2,0','3,0','0,1','1,1','2,1','3,1','0,2','1,2','2,2','3,2','0,3','1,3','2,3','3,3']; // все участки куплены
  place(s, 'crank', 3, 3, 2);
  getTile(s, 3, 3).params = { ...getTile(s, 3, 3).params, r: 0.4 };
  pipette(s, 3, 3);
  eq([s.tool.type, s.tool.rot, s.tool.params.r], ['crank', 2, 0.4]);
  pipette(s, 10, 10);
  eq(s.tool, null);
});

test('A15: R по часовой, Shift+R против', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  ecoOf(s).plots = ['0,0','1,0','2,0','3,0','0,1','1,1','2,1','3,1','0,2','1,2','2,2','3,2','0,3','1,3','2,3','3,3']; // все участки куплены
  s.tool = { type: 'shaft', rot: 0 };
  rotateTool(s, 1);
  eq(s.tool.rot, 1);
  rotateTool(s, -1);
  rotateTool(s, -1);
  eq(s.tool.rot, 3);
});

test('A15: Tab переключает вкладку палитры по кругу', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  ecoOf(s).plots = ['0,0','1,0','2,0','3,0','0,1','1,1','2,1','3,1','0,2','1,2','2,2','3,2','0,3','1,3','2,3','3,3']; // все участки куплены
  const a = visibleTools(s).join();
  cycleGroup(s, 1);
  const b = visibleTools(s).join();
  ok(a !== b, 'вкладка не сменилась');
  for (let i = 0; i < 10; i++) cycleGroup(s, 1);
  ok(visibleTools(s).length > 0);
});

import { dropTool } from '../src/input/input.js';

test('Q: в руке инструмент — убирает; пусто — ничего (дальше пипетка)', () => {
  const s = { tool: { type: 'shaft', rot: 0 }, paste: null, events: [] };
  ok(dropTool(s));
  eq(s.tool, null);
  ok(!dropTool(s));
  s.paste = { clip: {} };
  ok(dropTool(s));
  eq(s.paste, null);
});
