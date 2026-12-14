// TZ-A22: Кассандра — шаги глав, очередь реплик, диалог по щелчку, выключение.
import { test, eq, ok } from './lib.js';
import { createState } from '../src/state.js';
import { loadLevel, applyTiles, getLevel } from '../src/levels/levels.js';
import { TUTORIAL } from '../src/levels/tutorialSteps.js';
import { INTRO, REACTIONS } from '../src/levels/dialogues.js';
import { currentStep, pickReaction, syncSteps, unread, openDialog, dialogNext, closeDialog } from '../src/ui/tutorial.js';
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

test('A22: реплики — целые предложения, влезают в окно, у каждой есть английская пара', () => {
  const lines = [...Object.values(TUTORIAL).flat(), ...Object.values(INTRO).flat(), ...REACTIONS];
  for (const l of lines) {
    ok(/^[А-ЯЁ]/.test(l.say) && /[.?!]$/.test(l.say), `«${l.say}»`);
    ok(l.say.length <= 240, `длинно: «${l.say}»`);
    ok(l.en && /^[A-Z]/.test(l.en) && /[.?!]$/.test(l.en), `нет EN: «${l.say}»`);
  }
});

test('A22: сама не появляется — новое копится, «!» показывает число', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  eq(unread(s), 3, 'вступление');
  syncSteps(s);
  eq(unread(s), 4, '+ первый шаг');
  syncSteps(s);
  eq(unread(s), 4, 'тот же шаг дважды не встаёт');
  eq(s.ui.dialog, undefined);
});

test('A22: реакция «встал» — раз за главу, не чаще раза в 20 с', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  ok(pickReaction(s, [{ type: 'stalled' }], 0));
  eq(pickReaction(s, [{ type: 'stalled' }], 30), null);
  eq(pickReaction(s, [{ type: 'formula_unlocked' }], 5), null);
  ok(pickReaction(s, [{ type: 'formula_unlocked' }], 25));
});

test('A22: диалог — пауза, дописать, листать, закрыть и вернуть скорость', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  openDialog(s);
  ok(s.paused && s.ui.dialog.lines.length === 3);
  eq(unread(s), 0);
  dialogNext(s); // дописать первую
  eq(s.ui.dialog.typed, s.ui.dialog.lines[0].say.length);
  dialogNext(s); // вторая
  eq(s.ui.dialog.i, 1);
  dialogNext(s);
  dialogNext(s); // третья
  dialogNext(s);
  dialogNext(s); // закрыть
  eq(s.ui.dialog, null);
  eq(s.paused, false);
  openDialog(s); // пусто — текущий шаг по запросу
  eq(s.ui.dialog.lines[0].kind, 'step');
  closeDialog(s);
});

test('A22: подсказки выключены — ничего не копится', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  s.settings.hints = false;
  eq(unread(s), 0);
  eq(pickReaction(s, [{ type: 'stalled' }], 100), null);
});

import { talkAbout } from '../src/ui/tutorial.js';
import { partTalk } from '../src/levels/partTalk.js';
test('13.12: Кассандра рассказывает о детали — живые числа, RU и EN, в главе один раз на тип', () => {
  const s = run('ch2', getLevel('ch2').solution, 5);
  const d = getLevel('ch2').solution.find((t) => t.type === 'waterwheel');
  ok(talkAbout(s, d.x, d.y, true));
  ok(s.paused && s.ui.dialog.lines.length >= 2);
  const l = s.ui.dialog.lines.find((x) => /рад\/с/.test(x.say)); // строка с живыми числами
  ok(l && /\d/.test(l.say) && l.en && /ω/.test(l.en), JSON.stringify(s.ui.dialog.lines.map((x) => x.say)));
  s.ui.dialog = null;
  eq(talkAbout(s, d.x, d.y, true), false, 'второй раз сама не открывается');
  ok(talkAbout(s, d.x, d.y, false), 'по кнопке — всегда');
  for (const type of getLevel('ch4').palette.concat(getLevel('ch2').palette, getLevel('ch3').palette)) {
    const lines = partTalk(type, { tile: { type, params: {} }, res: null, state: s });
    ok(lines && lines.every((x) => x.say && x.en && !/undefined|NaN/.test(x.say + x.en)), `${type}: нет рассказа или дыры`);
  }
});

import { PARAM_TIPS, PARAM_TIPS_EN } from '../src/levels/paramTips.js';
import { COMPONENTS } from '../src/components.js';
test('13.12: у каждого ползунка есть подсказка, RU и EN', () => {
  for (const [type, def] of Object.entries(COMPONENTS)) {
    for (const k of Object.keys(def.params || {})) {
      ok(PARAM_TIPS[`${type}.${k}`] && PARAM_TIPS_EN[`${type}.${k}`], `${type}.${k}`);
    }
  }
});
