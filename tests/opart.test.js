// Тема «Оп-арт» (TZ-A7): палитра постера 2, яркость = энергия.
import { test, eq, ok } from './lib.js';
import { THEMES, getTheme, setTheme, energyStep } from '../src/render/theme.js';
import { toOklch } from '../src/render/color.js';
import { createState } from '../src/state.js';

const T = THEMES.opart;

test('opart: тема есть и включена по умолчанию', () => {
  ok(T, 'нет темы opart');
  eq(T.modelSet, 'opart');
  eq(createState().settings.theme, 'opart');
  const prev = getTheme().id;
  eq(setTheme('nope').id, 'opart');
  setTheme(prev);
});

// TZ-A10: фиолет убран (примета «ИИ-интерфейса») — низ шкалы холодная сталь, верх мята; оттенков 280–330 нет нигде.
test('opart: шкала энергии — 7 ступеней, светлота растёт, тон идёт от стали к мяте, без фиолета', () => {
  eq(T.energy.length, 7);
  const o = T.energy.map(toOklch);
  for (let i = 1; i < 7; i++) ok(o[i].L > o[i - 1].L, `L[${i}] ${o[i].L.toFixed(3)} ≤ L[${i - 1}]`);
  ok(o[0].H > 230 && o[0].H < 265, `H0 ${o[0].H.toFixed(0)}`);
  for (const [i, c] of o.entries()) ok(!(c.H > 280 && c.H < 330 && c.C > 0.03), `E${i} фиолетовая: H ${c.H.toFixed(0)}`);
  ok(o[6].H > 175 && o[6].H < 205, `H6 ${o[6].H.toFixed(0)}`);
});

test('opart: акцент насыщеннее всех ступеней шкалы', () => {
  const ca = toOklch(T.accent).C;
  for (const c of T.energy) ok(ca > toOklch(c).C, `${T.accent} vs ${c}`);
});

test('opart: категории различаются формой', () => {
  const shapes = Object.values(T.shape);
  eq(Object.keys(T.shape).sort(), ['logistics', 'consumer', 'source', 'storage', 'transmission'].sort());
  eq(new Set(shapes).size, shapes.length);
});

test('opart: energyStep — 0 без потока, 6 на 5 кВт, монотонно', () => {
  eq(energyStep(0), 0);
  const s5 = energyStep(5);
  ok(s5 >= 1 && s5 <= 2, `5 Вт → ${s5}`);
  eq(energyStep(5000), 6);
  eq(energyStep(1e6), 6);
  eq(energyStep(-5000), 6);
  let prev = 0;
  for (let p = 0; p <= 6000; p += 25) {
    const s = energyStep(p);
    ok(s >= prev, `немонотонно при ${p}`);
    prev = s;
  }
});

// ── T2: примитивы, дизеринг, зерно ──
import { drawPrims, makeFrame, hull } from '../src/render/painter.js';
import { bayer4 } from '../src/render/dither.js';
import { grainBytes } from '../src/render/grain.js';

function fakeCtx() {
  const calls = [];
  const target = { calls };
  return new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      return (...args) => { calls.push(k); return { addColorStop() {} }; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
const view = { toScreen: (x, y, z) => ({ sx: (x - y) * 32, sy: (x + y) * 16 - z * 16 }), scale: 1 };

test('opart: новые примитивы рисуются и заливают/обводят', () => {
  const prev = getTheme().id;
  setTheme('opart');
  const F = makeFrame(3, 2, Math.PI / 2);
  const prims = {
    capsule: { k: 'capsule', a: [-0.5, 0, 0.3], b: [0.5, 0, 0.3], w: 0.14, h: 0.1, mat: 'e' },
    disc: { k: 'disc', c: [0, 0, 0.4], r: 0.3, plane: 'u', h: 0.08, mat: 'e+1' },
    discH: { k: 'disc', c: [0, 0, 0.2], r: 0.3, plane: 'h', h: 0.1, mat: 'e' },
    ring: { k: 'ring', c: [0, 0, 0.4], r: 0.35, w: 0.03, plane: 'v', ticks: 12, phase: 0.5, mat: 'e+2' },
    arc: { k: 'arc', c: [0.5, 0.5, 0.3], r: 0.5, a0: Math.PI, a1: 1.5 * Math.PI, w: 0.14, mat: 'e' },
    path: { k: 'path', pts: [[-0.5, -0.2, 0.05], [0, 0, 0.05], [0.5, 0.2, 0.05]], w: 0.03, mat: 'e+1' },
    dot: { k: 'dot', c: [0.5, 0, 0.3], r: 0.07, mat: 'pink' },
    slab: { k: 'slab', u: [-0.4, 0.4], v: [-0.3, 0.3], z: [0, 0.18], r: 0.12, mat: 'e', outline: true },
  };
  for (const [name, p] of Object.entries(prims)) {
    const ctx = fakeCtx();
    drawPrims(ctx, view, F, [p], { pass: 'color', step: 3 });
    ok(ctx.calls.includes('fill') || ctx.calls.includes('stroke'), `${name}: ничего не нарисовано (${ctx.calls.join(',')})`);
  }
  // хуки нагрузки B8 не ломают отрисовку
  const ctx = fakeCtx();
  drawPrims(ctx, view, F, Object.values(prims), { pass: 'color', step: 4, load: { twist: 0.6, heat: 0.7, crack: 0.5, broken: false } });
  ok(ctx.calls.length > 20);
  setTheme(prev);
});

test('opart: выпуклая оболочка', () => {
  const pts = [{ sx: 0, sy: 0 }, { sx: 2, sy: 0 }, { sx: 1, sy: 1 }, { sx: 2, sy: 2 }, { sx: 0, sy: 2 }, { sx: 1, sy: 0.5 }];
  const h = hull(pts).map((p) => `${p.sx},${p.sy}`).sort();
  eq(h, ['0,0', '0,2', '2,0', '2,2']);
});

test('opart: маска Байера 4×4 — ровно level клеток и вложенность уровней', () => {
  eq(bayer4(0).filter(Boolean).length, 0);
  eq(bayer4(16).filter(Boolean).length, 16);
  for (let l = 0; l < 16; l++) {
    const a = bayer4(l);
    const b = bayer4(l + 1);
    eq(a.filter(Boolean).length, l);
    ok(a.every((v, i) => !v || b[i]), `уровень ${l} не вложен в ${l + 1}`);
  }
});

test('opart: зерно детерминировано, среднее около 128', () => {
  const a = grainBytes(7, 4096);
  const b = grainBytes(7, 4096);
  eq(a.length, 4096);
  ok(a.every((v, i) => v === b[i]), 'разные байты при одном seed');
  const mean = a.reduce((s, v) => s + v, 0) / a.length;
  ok(Math.abs(mean - 128) < 10, `среднее ${mean}`);
  ok(grainBytes(8, 64).some((v, i) => v !== a[i]), 'seed не влияет');
});

// ── T4: непрерывные прогоны валов ──
import { shaftRuns } from '../src/render/runs.js';
import { mk } from './sim.test.js';

test('opart: Г-цепочка валов с угловым редуктором — 2 капсулы и 1 дуга', () => {
  const s = mk(3, 2, ['...', '...'], [['shaft', 0, 0, 0], ['shaft', 1, 0, 0], ['bevel', 2, 0, 0], ['shaft', 2, 1, 1]]);
  const r = shaftRuns(s);
  eq(r.filter((x) => x.kind === 'capsule').length, 2);
  eq(r.filter((x) => x.kind === 'arc').length, 1);
  eq(r.find((x) => x.kind === 'capsule' && x.tiles.length === 2).tiles, ['0,0', '1,0']);
});
