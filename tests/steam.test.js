// Глава 3 «Пар» и pV-диаграмма (TZ-B4).
import { test, eq, ok, close } from './lib.js';
import { COMPONENTS } from '../src/components.js';
import { getLevel, parseMap } from '../src/levels/levels.js';
import { pvCycle } from '../src/physics.js';
import { run } from './levels.test.js';

const lv = () => getLevel('ch3');

// 30 с, а не 12: машина с маховиком разгоняется ≈ 5 с, потом 20 с удержания (в главе 3 — из-за запаса пара).
test('глава 3: эталон проходит за 30 с с нуля, наивное (отсечка 1) не проходит и за 2 минуты', () => {
  ok(lv() && lv().id === 'ch3', 'нет уровня ch3');
  ok(run('ch3', lv().solution, 30).goals[0].done, 'эталон не проходит');
  ok(!run('ch3', lv().naive, 120).goals[0].done, 'наивное проходит');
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

test('глава 3: без ленты от пристани машина выбирает пар из котла, давление падает, и она встаёт под нагрузкой — coal_limited', () => {
  const tiles = lv().solution.filter((t) => !(t.y === 6 && t.x <= 3));
  const s = run('ch3', tiles, 60);
  const res = s.sim.tiles['4,6'];
  eq(res.status, 'coal_limited');
  ok(res.omega < 0.05, `ω = ${res.omega}`);
  ok(res.info.pBoiler < 5.5, `котёл ${res.info.pBoiler} бар`); // встала под нагрузкой, когда M₀(p) стал меньше момента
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

// ── Котёл (TZ-B4, обновление 12.12): давление — состояние, уголь греет, пар уносит тепло ──
import { createState } from '../src/state.js';
import { loadLevel, applyTiles } from '../src/levels/levels.js';
import * as sim from '../src/sim/sim.js';

const steamOnly = (pBar) => {
  const s = createState();
  loadLevel(s, 'ch3');
  applyTiles(s, [{ x: 4, y: 6, type: 'steam', rot: 0, params: { pBar, cutoff: 0.3 } }]);
  return s;
};
const fakeNext = (omega, coalIn) => ({ tiles: { '4,6': { omega, power: 0, torque: 0, loss: 0, net: 'n', info: { coalIn } } }, networks: [] });

test('котёл: растоплен до давления клапана, но не выше паспортных 6 бар', async () => {
  const { boilerPressure, BOILER } = await import('../src/sim/boiler.js');
  close(boilerPressure(steamOnly(4).grid.tiles[6 * 22 + 4]) / 1e5, 4, 0.02);
  close(boilerPressure(steamOnly(10).grid.tiles[6 * 22 + 4]) / 1e5, BOILER.pStart / 1e5, 0.02);
});

test('котёл: машина стоит, уголь идёт — давление растёт до клапана и не выше', async () => {
  const { updateBoilers, boilerPressure } = await import('../src/sim/boiler.js');
  const s = steamOnly(8);
  const t = s.grid.tiles[6 * 22 + 4];
  const p0 = boilerPressure(t);
  for (let i = 0; i < 400; i++) updateBoilers(s, fakeNext(0, 0.002), 0.5);
  ok(boilerPressure(t) > p0 + 1e5, `${p0} → ${boilerPressure(t)}`);
  ok(boilerPressure(t) <= 8e5 + 1, String(boilerPressure(t)));
});

test('котёл: машина крутится без угля — давление падает', async () => {
  const { updateBoilers, boilerPressure } = await import('../src/sim/boiler.js');
  const s = steamOnly(6);
  const t = s.grid.tiles[6 * 22 + 4];
  for (let i = 0; i < 60; i++) updateBoilers(s, fakeNext(8, 0), 0.5);
  ok(boilerPressure(t) < 4e5, String(boilerPressure(t)));
});

test('котёл: σ = pr/(tφ) выше предела → взрыв (real), в warn — только critical', async () => {
  const { updateLoads } = await import('../src/sim/stress.js');
  const { BOILER } = await import('../src/sim/boiler.js');
  for (const mode of ['warn', 'real']) {
    const s = steamOnly(10);
    s.settings.fragility = mode;
    const t = s.grid.tiles[6 * 22 + 4];
    t.boilerT = 460; // ≈ 11 бар в насыщении — клапан на 10 бар его держит у 10
    let prev = { tiles: {} };
    for (let i = 0; i < 10; i++) {
      const next = fakeNext(0, 0.002);
      updateLoads(s, next, prev, 0.1);
      prev = next;
    }
    if (mode === 'real') {
      eq(t.broken && t.broken.reason, 'p');
      ok(s.events.some((e) => e.type === 'explode'), 'нет explode');
    } else {
      ok(!t.broken, 'в warn сломалось');
      eq(prev.tiles['4,6'].load.state, 'critical');
    }
  }
  ok(BOILER.pBurst > 8e5 && BOILER.pBurst < 10e5, String(BOILER.pBurst));
});

test('котёл: эталон главы 3 в динамике держит цель и через 2 минуты (установившийся режим)', () => {
  const s = run('ch3', lv().solution, 120);
  const g = s.goals[0];
  ok(g.done, 'цель не взята');
  ok(g.current >= g.rate, `сейчас ${g.current * 60} дет/мин`);
  const p = s.sim.tiles['4,6'].info.pBoiler;
  ok(p > 2 && p <= 6.01, `котёл ${p} бар`);
});

test('котёл в инспекторе: давление и обечайка с числами', async () => {
  const { rowsFor, loadRows } = await import('../src/ui/inspector.js');
  const rows = rowsFor({ type: 'steam', params: { pBar: 6, cutoff: 0.3 } }, { omega: 2, info: { pBoiler: 5.9, pValve: 6, coalIn: 0.002, coalNeed: 0.002 } }, {});
  ok(rows.some(([k, v]) => k === 'Котёл' && v.includes('5,9') && v.includes('клапан')), JSON.stringify(rows));
  const lr = loadRows({ u: 0.67, limit: 'p', sigma: 107e6, sigmaY: 160e6, T: 293.15 });
  ok(lr[0][0] === 'Обечайка σ' && lr[0][1].includes('107'), JSON.stringify(lr));
});
