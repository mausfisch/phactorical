// TZ-A18 T3: миникарта — цвета клеток и проекция туда-обратно.
import { test, eq, ok } from './lib.js';
import { createState } from '../src/state.js';
import { loadLevel } from '../src/levels/levels.js';
import { cellColor, project, unproject, MM_W, MM_H } from '../src/ui/minimap.js';
import { place } from '../src/input/placement.js';

test('миникарта: река синяя, вал — цвет передач', () => {
  const s = createState();
  loadLevel(s, 'ch2');
  const i = s.grid.terrain.indexOf('river');
  ok(i >= 0);
  eq(cellColor(s, i % s.grid.w, Math.floor(i / s.grid.w)), '#3b82f6');
  let done = false;
  for (let y = 0; y < s.grid.h && !done; y++) for (let x = 0; x < s.grid.w && !done; x++) if (place(s, 'shaft', x, y, 0)) { done = true; eq(cellColor(s, x, y), '#9d8cff'); }
  ok(done);
});

test('миникарта: поле вписано, проекция обратима', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  const g = s.grid;
  for (const [x, y] of [[0, 0], [g.w, 0], [g.w, g.h], [0, g.h]]) {
    const p = project(g, x, y);
    ok(p.mx >= 0 && p.mx <= MM_W && p.my >= 0 && p.my <= MM_H, JSON.stringify(p));
  }
  const p = project(g, 3.5, 7.25);
  const w = unproject(g, p.mx, p.my);
  ok(Math.abs(w.wx - 3.5) < 1e-9 && Math.abs(w.wy - 7.25) < 1e-9);
});
