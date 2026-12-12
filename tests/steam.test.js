// Глава 3 «Пар» и pV-диаграмма (TZ-B4).
import { test, eq, ok, close } from './lib.js';
import { COMPONENTS } from '../src/components.js';
import { getLevel, parseMap } from '../src/levels/levels.js';
import { pvCycle } from '../src/physics.js';
import { run } from './levels.test.js';

const lv = () => getLevel('ch3');

// 18 с, а не 12: с динамикой B6 машина с маховиком разгоняется ≈ 5 с, потом 10 с удержания цели.
test('глава 3: эталон проходит за 18 с с нуля, наивное (отсечка 1) — нет', () => {
  ok(lv() && lv().id === 'ch3', 'нет уровня ch3');
  ok(run('ch3', lv().solution, 18).goals[0].done, 'эталон не проходит');
  ok(!run('ch3', lv().naive, 30).goals[0].done, 'наивное проходит');
});

test('глава 3: эталон из палитры и на допустимом рельефе', () => {
  const { terrain, w } = parseMap(lv().map);
  for (const t of lv().solution) {
    ok(lv().palette.includes(t.type), `${t.type} не в палитре`);
    ok(COMPONENTS[t.type].placeOn.includes(terrain[t.y * w + t.x]), `${t.type} на ${terrain[t.y * w + t.x]} (${t.x},${t.y})`);
  }
});

test('глава 3: машина эталона упирается в уголь или работает, КПД ниже Карно', () => {
  const s = run('ch3', lv().solution, 3);
  const k = lv().solution.find((t) => t.type === 'steam');
  const res = s.sim.tiles[`${k.x},${k.y}`];
  ok(res.status === 'coal_limited' || res.status === 'ok', res.status);
  ok(res.info.eta > 0 && res.info.eta < res.info.carnot, `${res.info.eta} / ${res.info.carnot}`);
});

test('глава 3: без ленты от пристани машина стоит — coal_limited, ω = 0', () => {
  const tiles = lv().solution.filter((t) => !(t.y === 6 && t.x <= 3));
  const s = run('ch3', tiles, 3);
  const res = s.sim.tiles['4,6'];
  eq(res.status, 'coal_limited');
  eq(res.omega, 0);
});

test('глава 3 — режим real: эталон 10 минут ничего не ломает, запас u < 0,7', () => {
  eq(lv().fragility, 'real');
  const s = run('ch3', lv().solution, 600);
  ok(!s.grid.tiles.some((t) => t && (t.broken || t.seized)), 'что-то сломалось');
  let worst = { u: 0 };
  for (const [k, r] of Object.entries(s.sim.tiles)) if (r.load && r.load.u > worst.u) worst = { k, ...r.load };
  ok(worst.u < 0.7, `u = ${worst.u} у ${worst.k} (${worst.limit})`);
});

test('pV: cyclePoint — прямой ход по верхней ветви, обратный по выхлопу', async () => {
  const { cyclePoint } = await import('../src/ui/pvDiagram.js');
  const pts = pvCycle(4, 0.25);
  eq(cyclePoint(pts, 0), { V: 0, p: 4e5 });
  close(cyclePoint(pts, Math.PI / 2).V, 0.01);
  close(cyclePoint(pts, Math.PI / 2).p, (4e5 * 0.25 * 0.02) / 0.01); // на гиперболе: 2e5
  close(cyclePoint(pts, 1.5 * Math.PI).p, 1e5); // обратный ход — выхлоп
  close(cyclePoint(pts, 2 * Math.PI + Math.PI / 2).V, 0.01); // фаза по модулю 2π
  close(cyclePoint(pts, -Math.PI / 2).p, 1e5);
});

test('pV: отсечка с графика — шаг 0,05, зажим [0,10; 1,00]', async () => {
  const { cutoffFromV } = await import('../src/ui/pvDiagram.js');
  eq(cutoffFromV(0.0051, 0.02), 0.25);
  eq(cutoffFromV(0, 0.02), 0.1);
  eq(cutoffFromV(0.05, 0.02), 1);
  eq(cutoffFromV(0.0149, 0.02), 0.75);
});

test('pV: подпись работы — «W ≤ 0: машина не тянет» при вывернутой петле, без NaN', async () => {
  const { workLabel } = await import('../src/ui/pvDiagram.js');
  ok(workLabel(2, 0.1).includes('не тянет'));
  ok(/W = 2,\d+\sкДж/.test(workLabel(4, 0.25)), workLabel(4, 0.25));
});
