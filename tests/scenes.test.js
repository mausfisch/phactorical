import { closeDialog } from '../src/ui/tutorial.js';
import { test, eq, ok } from './lib.js';
import { registerScene, setScene, currentScene } from '../src/scenes/sceneManager.js';
import * as levelScene from '../src/scenes/levelScene.js';
import { linkedLevel } from '../src/scenes/menuScene.js';
import { createState } from '../src/state.js';

test('меню: ссылка принимает главы, песочницу и ракету; неизвестный id остаётся в меню', () => {
  for (const id of ['ch1', 'ch4', 'sandbox', 'rocket']) eq(linkedLevel(new URLSearchParams({ level: id })), id);
  eq(linkedLevel(new URLSearchParams({ level: 'missing' })), null);
  eq(linkedLevel(new URLSearchParams()), null);
});

function fakeScene(log, name) {
  return {
    enter: (state, arg) => log.push(`enter ${name} ${arg ?? ''}`.trim()),
    exit: () => log.push(`exit ${name}`),
    update() {}, draw() {},
  };
}

test('sceneManager: выход из старой, вход в новую с аргументом', () => {
  const log = [];
  const s = createState();
  registerScene('t_a', fakeScene(log, 'a'));
  registerScene('t_b', fakeScene(log, 'b'));
  setScene(s, 't_a');
  setScene(s, 't_b', 'ch1');
  eq(log, ['enter a', 'exit a', 'enter b ch1']);
  eq(s.scene, 't_b');
  ok(currentScene(s) && typeof currentScene(s).update === 'function');
});

test('sceneManager: переход изнутри enter не затирается внешним вызовом', () => {
  const log = [];
  const s = createState();
  registerScene('t_hop', { enter: (st) => { log.push('enter hop'); setScene(st, 't_dst'); }, exit: () => log.push('exit hop'), update() {}, draw() {} });
  registerScene('t_dst', fakeScene(log, 'dst'));
  setScene(s, 't_hop');
  eq(s.scene, 't_dst');
  eq(log.slice(-3), ['enter hop', 'exit hop', 'enter dst']);
});

test('levelScene: вход загружает уровень и снимает паузу после карточки', () => {
  const s = createState();
  levelScene.enter(s, 'ch1');
  eq(s.level.id, 'ch1'); eq(s.grid.w, 10);
  // после карточки сразу говорит Кассандра: вступление и первый шаг; игра стоит, пока диалог открыт
  ok(s.ui.dialog && s.ui.dialog.lines.length >= 3, 'диалог открыт');
  eq(s.ui.dialog.lines.at(-1).kind, 'step');
  eq(s.paused, true);
  closeDialog(s);
  eq(s.paused, false);
});

test('levelScene: level_complete → следующая глава', () => {
  const log = [];
  const s = createState();
  registerScene('menu', fakeScene(log, 'menu'));
  registerScene('level', levelScene);
  setScene(s, 'level', 'ch1');
  eq(s.scene, 'level');
  s.events.push({ type: 'level_complete', levelId: 'ch1' });
  levelScene.update(s, 0.016);
  eq(s.scene, 'level'); eq(s.level.id, 'ch2');
});

test('levelScene: после главы 4 — сцена ракеты', () => {
  const log = [];
  const s = createState();
  registerScene('menu', fakeScene(log, 'menu'));
  registerScene('rocket', fakeScene(log, 'rocket'));
  registerScene('level', levelScene);
  setScene(s, 'level', 'ch4'); // ch4.next = 'rocket' (TZ-B9: глава «Завод» перед финалом)
  s.events.push({ type: 'level_complete', levelId: 'ch4' });
  levelScene.update(s, 0.016);
  eq(s.scene, 'rocket');
});
