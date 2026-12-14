// TZ-A14: каркас интерфейса — модель острова, лента событий, цепочка Esc, настройки.
import { test, eq, ok } from './lib.js';
import { createState } from '../src/state.js';
import { loadLevel, applyTiles, getLevel } from '../src/levels/levels.js';
import { hudModel } from '../src/ui/hud.js';
import { sell } from '../src/sandboxEco.js';
import { logEvent, eventsFromSim, feedLines } from '../src/ui/events.js';
import { escapeChain } from '../src/ui/ui.js';
import { togglePanel, isPanelOpen } from '../src/ui/panels.js';
import { loadProgress, saveProgress } from '../src/save.js';
import { focusCell, stepCamera, panBy } from '../src/render/camera.js';
import { winStats } from '../src/scenes/levelScene.js';
import * as sim from '../src/sim/sim.js';
import * as progression from '../src/levels/progression.js';

const withPower = (grids) => {
  const s = createState();
  s.sim.power = grids;
  return s;
};

test('A14 остров: нет сетей — нет капсулы мощности', () => {
  eq(hudModel(createState()).power, null);
});

test('A14 остров: сеть в достатке — мята, сумма по сетям', () => {
  const m = hudModel(withPower([{ supply: 30000, demand: 20000, k: 1 }, { supply: 20000, demand: 0, k: 1 }]));
  eq(m.power.level, 'ok');
  ok(/50/.test(m.power.text) && /кВт/.test(m.power.text), m.power.text);
});

test('A14 остров: нехватка — жёлтая, ноль при спросе — коралл', () => {
  eq(hudModel(withPower([{ supply: 10000, demand: 20000, k: 0.5 }])).power.level, 'warn');
  eq(hudModel(withPower([{ supply: 10000, demand: 5000, k: 1 }, { supply: 0, demand: 4000, k: 0 }])).power.level, 'bad');
});

test('A14 остров: склад показывает предмет цели главы', () => {
  const s = createState();
  loadLevel(s, 'ch4');
  s.sim.storage.totals.aluminium = 0.0123;
  const m = hudModel(s);
  eq(m.store.item, 'aluminium');
  ok(/12,3/.test(m.store.text) && /г/.test(m.store.text), m.store.text);
});

test('песочница: доход меньше жетона виден сразу, после повторных продаж баланс растёт', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  sell(s, 'ore', 0.1);
  const first = hudModel(s).budget;
  ok(first.market);
  ok(Number(first.text.replace(',', '.')) > 0, first.text);
  sell(s, 'ore', 0.1);
  ok(Number(hudModel(s).budget.text.replace(',', '.')) > Number(first.text.replace(',', '.')));
});

test('A14 события: повтор того же вида на той же клетке — одна строка с ×N', () => {
  const s = createState();
  for (let i = 0; i < 5; i++) logEvent(s, { kind: 'stalled', text: 'Вал встал', x: 3, y: 4, level: 'bad' }, i * 0.2);
  eq(s.ui.feed.length, 1);
  eq(s.ui.feed[0].count, 5);
  logEvent(s, { kind: 'stalled', text: 'Вал встал', x: 5, y: 4, level: 'bad' }, 1.2);
  eq(s.ui.feed.length, 2);
});

test('A14 события: через 10 с повтор — новая строка; лента не длиннее 20', () => {
  const s = createState();
  logEvent(s, { kind: 'stalled', text: 'a', x: 1, y: 1 }, 0);
  logEvent(s, { kind: 'stalled', text: 'a', x: 1, y: 1 }, 11);
  eq(s.ui.feed.length, 2);
  for (let i = 0; i < 40; i++) logEvent(s, { kind: `k${i}`, text: 'x' }, 20 + i);
  eq(s.ui.feed.length, 20);
});

test('A14 события: из событий симуляции — понятный текст с клеткой', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  s.events.push({ type: 'stalled', x: 2, y: 3 }, { type: 'formula_unlocked', id: 'lever' }, { type: 'ui_click' });
  eventsFromSim(s, 0);
  eq(s.ui.feed.length, 2);
  const st = s.ui.feed.find((e) => e.kind === 'stalled');
  eq([st.x, st.y, st.level], [2, 3, 'bad']);
  ok(st.text.length > 5 && !/!/.test(st.text), st.text);
});

test('A14 события: видимые строки — не больше 4, старше 12 с уходят', () => {
  const s = createState();
  for (let i = 0; i < 6; i++) logEvent(s, { kind: `k${i}`, text: 'x' }, i);
  eq(feedLines(s, 6).length, 4);
  eq(feedLines(s, 16.5).length, 1);
  eq(feedLines(s, 30).length, 0);
});

test('A14 Esc: инструмент → инспектор → меню, по одному шагу', () => {
  const s = createState();
  loadLevel(s, 'ch1');
  s.tool = { type: 'shaft', rot: 0 };
  s.selected = { x: 1, y: 1 };
  eq(escapeChain(s), 'tool');
  eq(s.tool, null);
  ok(s.selected);
  eq(escapeChain(s), 'deselect');
  eq(s.selected, null);
  eq(escapeChain(s), 'menu');
  ok(s.ui.menuOpen);
  eq(escapeChain(s), 'close_menu');
  ok(!s.ui.menuOpen);
});

test('A14 Esc: открытая боковая панель закрывается раньше снятия выделения', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  s.selected = { x: 1, y: 1 };
  togglePanel('stats', true);
  eq(escapeChain(s), 'panel');
  ok(!isPanelOpen('stats'));
  ok(s.selected);
});

test('A14 настройки: сохраняются и читаются, мусор отбрасывается', () => {
  const mem = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  saveProgress({ completed: ['ch1'], volume: 0.5, settings: { hints: false, uiScale: 1.15, quality: 'low', minimap: false, evil: 1 } }, mem);
  const p = loadProgress(mem);
  eq(p.settings, { hints: false, minimap: false, uiScale: 1.15, quality: "low" });
  mem.v = JSON.stringify({ completed: [], settings: { uiScale: 7, quality: 'x' } });
  eq(loadProgress(mem).settings, {});
});

test('A14 окно победы: глава 4 показывает г/мин, а не кг/с', () => {
  const s = createState();
  loadLevel(s, 'ch4');
  applyTiles(s, getLevel('ch4').solution);
  for (let i = 0; i < 60; i++) {
    sim.step(s, 0.1);
    progression.update(s, 0.1);
    s.events.length = 0;
  }
  const w = winStats(s);
  ok(/г\/мин/.test(w.achieved) && !/кг\/с/.test(w.achieved), w.achieved);
});

test('A14 камера: щелчок по событию — плавный перелёт к клетке за 450 мс, ввод перебивает', () => {
  const cam = { x: 2, y: 2, zoom: 1 };
  const grid = { w: 24, h: 16 };
  focusCell(cam, 10, 6);
  stepCamera(cam, grid, 0.1);
  ok(cam.x > 2 && cam.x < 10.5, `на полпути ${cam.x}`);
  for (let i = 0; i < 5; i++) stepCamera(cam, grid, 0.1);
  ok(Math.abs(cam.x - 10.5) < 1e-9 && Math.abs(cam.y - 6.5) < 1e-9, `${cam.x},${cam.y}`);
  eq(cam.fly, null);
  focusCell(cam, 0, 0);
  panBy(cam, 5, 0);
  eq(cam.fly, null);
});
