// TZ-A22: наставница — шаги глав, реакции, выключение.
import { test, eq, ok } from './lib.js';
import { createState } from '../src/state.js';
import { loadLevel, applyTiles, getLevel } from '../src/levels/levels.js';
import { TUTORIAL } from '../src/levels/tutorialSteps.js';
import { INTRO, REACTIONS } from '../src/levels/dialogues.js';
import { currentStep, pickReaction, mascotLine, advance } from '../src/ui/tutorial.js';
import * as sim from '../src/sim/sim.js';
import * as progression from '../src/levels/progression.js';

function run(id, tiles, seconds, tweak) {
  const s = createState();
  loadLevel(s, id);
  applyTiles(s, tiles);
  if (tweak) tweak(s);
  for (let i = 0; i < seconds * 10; i++) {
    sim.step(s, 0.1);
    progression.update(s, 0.1);
    s.events.length = 0;
  }
  return s;
}

test('A22: пустое поле — первый шаг; эталон главы закрывает все шаги', () => {
  for (const id of ['ch1', 'ch2', 'ch3', 'ch4']) {
    const empty = createState();
    loadLevel(empty, id);
    eq(currentStep(empty).index, 0, id);
    const done = run(id, getLevel(id).solution, 40, (s) => {
      for (const t of s.grid.tiles) if (t && t.type === 'steam') t.params = { ...t.params, cutoff: Math.min(0.5, (t.params || {}).cutoff ?? 1) };
      for (const t of s.grid.tiles) if (t && t.type === 'electrolyzer') t.params = { ...t.params, recipe: 'алюминий' };
    });
    const c = currentStep(done);
    eq([id, c.index], [id, c.total], `${id}: застрял на «${c.step && c.step.id}»`);
  }
});

test('A22: реплики — целые предложения, не длиннее двух строк', () => {
  const lines = [...Object.values(TUTORIAL).flat(), ...Object.values(INTRO).flat(), ...REACTIONS];
  for (const l of lines) {
    ok(/^[А-ЯЁ]/.test(l.say) && /[.?]$/.test(l.say), `«${l.say}»`);
    ok(l.say.length <= 130, `длинно: «${l.say}»`);
  }
});

test('A22: реакция «встал» — один раз за главу и не чаще раза в 20 с', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  ok(pickReaction(s, [{ type: 'stalled' }], 0));
  eq(pickReaction(s, [{ type: 'stalled' }], 30), null);
  eq(pickReaction(s, [{ type: 'formula_unlocked' }], 5), null, 'перерыв 20 с');
  ok(pickReaction(s, [{ type: 'formula_unlocked' }], 25));
});

test('A22: вступление → шаг; подсказки выключены — молчит', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  eq(mascotLine(s, 0).kind, 'intro');
  advance(s);
  const l = mascotLine(s, 0);
  eq([l.kind, l.step, l.total], ['step', 1, 5]);
  s.settings.hints = false;
  eq(mascotLine(s, 0), null);
  eq(pickReaction(s, [{ type: 'stalled' }], 100), null);
});
