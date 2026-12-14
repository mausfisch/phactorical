// Песочница: история, выделение и буфер, чертежи (TZ-A8).
import { test, eq, ok } from './lib.js';
import { mk } from './sim.test.js';
import { COMPONENTS } from '../src/components.js';
import { place, remove, rotate } from '../src/input/placement.js';
import { touch, begin, commit, flush, undo, redo, canUndo } from '../src/edit/history.js';
import { copyRegion, rotateClip, canPaste, paste, removeArea } from '../src/edit/selection.js';
import { toBlueprint, encodeBlueprint, decodeBlueprint } from '../src/edit/blueprints.js';

function sandboxState(w = 8, h = 6, rows) {
  const s = mk(w, h, rows || Array(h).fill('.'.repeat(w)), []);
  s.level = { palette: Object.keys(COMPONENTS) };
  return s;
}
const snap = (s) => JSON.stringify(s.grid.tiles);

function lcg(seed) {
  let a = seed >>> 0;
  return () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
}

test('edit: 50 случайных действий → 50 отмен дают исходную сетку, повтор — конечную', () => {
  const s = sandboxState();
  place(s, 'shaft', 1, 1, 0);
  flush(s);
  const start = snap(s);
  const n0 = s.history.undo.length;
  const rnd = lcg(42);
  const types = ['shaft', 'gearbox', 'belt', 'crank', 'hoist', 'tee'];
  for (let i = 0; i < 50; i++) {
    const x = Math.floor(rnd() * 8);
    const y = Math.floor(rnd() * 6);
    const r = rnd();
    if (r < 0.45) place(s, types[Math.floor(rnd() * types.length)], x, y, Math.floor(rnd() * 4));
    else if (r < 0.65) remove(s, x, y);
    else if (r < 0.8) rotate(s, x, y);
    else {
      const t = s.grid.tiles[y * 8 + x];
      if (t) {
        touch(s, x, y, `param:${x},${y}`);
        t.params = { ...(t.params || {}), k: Math.round(rnd() * 100) };
      }
    }
    flush(s);
  }
  const end = snap(s);
  ok(end !== start, 'действия ничего не изменили');
  while (s.history.undo.length > n0) ok(undo(s), 'отмена не сработала');
  eq(snap(s), start);
  while (redo(s));
  eq(snap(s), end);
});

test('edit: протягивание линии — одно действие, новое действие стирает повтор', () => {
  const s = sandboxState();
  begin(s);
  for (let x = 0; x < 5; x++) place(s, 'shaft', x, 2, 0);
  commit(s);
  eq(s.history.undo.length, 1);
  undo(s);
  ok(s.grid.tiles.every((t) => t === null), 'линия не убрана целиком');
  ok(s.history.redo.length === 1);
  place(s, 'crank', 0, 0, 0);
  flush(s);
  eq(s.history.redo.length, 0);
  ok(canUndo(s));
});

test('edit: правки параметра подряд сливаются в одно действие', () => {
  const s = sandboxState();
  place(s, 'crank', 2, 2, 0);
  flush(s);
  const n = s.history.undo.length;
  for (const v of [0.3, 0.4, 0.5]) {
    touch(s, 2, 2, 'param:2,2:R');
    s.grid.tiles[2 * 8 + 2].params = { R: v, alphaDeg: 45 };
    flush(s);
  }
  eq(s.history.undo.length, n + 1);
  undo(s);
  eq(s.grid.tiles[2 * 8 + 2].params.R, 0.25);
});

test('edit: поворот области 4 раза даёт исходник', () => {
  const s = sandboxState();
  place(s, 'crank', 1, 1, 0);
  place(s, 'shaft', 2, 1, 0);
  place(s, 'bevel', 3, 1, 0);
  place(s, 'shaft', 3, 2, 1);
  const clip = copyRegion(s, { x0: 1, y0: 1, x1: 3, y1: 2 });
  eq(clip.w, 3);
  eq(clip.h, 2);
  eq(clip.tiles.length, 4);
  let c = clip;
  for (let i = 0; i < 4; i++) c = rotateClip(c);
  const norm = (k) => JSON.stringify([...k.tiles].sort((a, b) => a.dx - b.dx || a.dy - b.dy));
  eq(norm(c), norm(clip));
  const r1 = rotateClip(clip);
  eq([r1.w, r1.h], [2, 3]);
  ok(r1.tiles.every((t) => t.dx >= 0 && t.dy >= 0 && t.dx < r1.w && t.dy < r1.h));
});

test('edit: вставка в чужой рельеф отклоняется с причиной, удачная — одно действие', () => {
  const s = sandboxState(8, 6, ['........', '........', '..##....', '........', '........', '........']);
  place(s, 'shaft', 0, 0, 0);
  place(s, 'shaft', 1, 0, 0);
  flush(s);
  const clip = copyRegion(s, { x0: 0, y0: 0, x1: 1, y1: 0 });
  const bad = canPaste(s, clip, 2, 2);
  ok(!bad.ok);
  ok(bad.bad.length === 2 && bad.bad[0].reason === 'Здесь скала', JSON.stringify(bad.bad));
  eq(paste(s, clip, 2, 2), false);
  const n = s.history.undo.length;
  eq(paste(s, clip, 3, 4), true);
  flush(s);
  eq(s.history.undo.length, n + 1);
  eq(s.grid.tiles[4 * 8 + 3].type, 'shaft');
  removeArea(s, { x0: 3, y0: 4, x1: 4, y1: 4 });
  flush(s);
  eq(s.grid.tiles[4 * 8 + 3], null);
});

test('edit: чертёж туда-обратно без потерь, битая строка — понятная ошибка', () => {
  const s = sandboxState();
  place(s, 'crank', 1, 1, 0);
  s.grid.tiles[1 * 8 + 1].params = { R: 0.6, alphaDeg: 90 };
  place(s, 'shaft', 2, 1, 0);
  const bp = toBlueprint(copyRegion(s, { x0: 1, y0: 1, x1: 2, y1: 1 }), 'Ворот на валу');
  const str = encodeBlueprint(bp);
  ok(typeof str === 'string' && str.startsWith('PHX1:'));
  const back = decodeBlueprint(str);
  ok(back.ok, back.error);
  eq(back.bp, bp);
  for (const badStr of ['', 'PHX1:%%%', 'hello', encodeBlueprint({ ...bp, tiles: [{ dx: 0, dy: 0, type: 'unicorn', rot: 0 }] })]) {
    const r = decodeBlueprint(badStr);
    ok(!r.ok && typeof r.error === 'string' && r.error.length > 0, `принял: ${badStr}`);
  }
});

test('edit: песочница грузится — 48×32, все детали, без целей', async () => {
  const { loadLevel } = await import('../src/levels/levels.js');
  const { createState } = await import('../src/state.js');
  const s = createState();
  loadLevel(s, 'sandbox');
  eq([s.grid.w, s.grid.h], [48, 32]);
  eq(s.goals.length, 0);
  eq(s.level.palette, Object.keys(COMPONENTS).filter((t) => COMPONENTS[t].placeable || t === 'storage'));
  ok(s.grid.terrain.filter((t) => t === 'river').length > 60, 'мало реки');
  ok(s.grid.terrain.filter((t) => t === 'ore').length > 40, 'мало руды');
  ok(s.grid.tiles.some((t) => t && t.type === 'storage') && s.grid.tiles.some((t) => t && t.type === 'coaldock'));
});

test('edit: палитра на много деталей — группы по категориям и поиск', async () => {
  const { groupTools, GROUPS } = await import('../src/ui/palette.js');
  const small = ['crank', 'shaft', 'hoist'];
  eq(groupTools(small, 'source', ''), small, 'малую палитру не делим');
  const all = Object.keys(COMPONENTS).filter((t) => COMPONENTS[t].placeable);
  ok(all.length > 9);
  const src = groupTools(all, 'source', '');
  ok(src.length > 0 && src.every((t) => COMPONENTS[t].category === 'source'));
  eq(GROUPS.map((g) => g.id).sort(), ['consumer', 'logistics', 'source', 'storage', 'transmission']);
  const found = groupTools(all, 'source', 'вал');
  ok(found.includes('shaft') && found.every((t) => COMPONENTS[t].name.toLowerCase().includes('вал')), JSON.stringify(found));
});
