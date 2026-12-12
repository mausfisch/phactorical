import { test, ok, eq } from './lib.js';
import { MODELS, modelFor } from '../src/render/models/index.js';
import { COMPONENTS, defaultParams } from '../src/components.js';
import { THEMES, getTheme, setTheme } from '../src/render/theme.js';

const KINDS = new Set(['box', 'disk', 'line', 'ellipse', 'glow', 'dots']);
const ANCHORS = {
  crank: ['hub', 'handleEnd'], hoist: ['bucket', 'drum'], steam: ['crankPin', 'piston', 'chimney'],
  belt: ['start', 'end'], beltdrive: ['start', 'end'], bridge: ['start', 'end'],
  press: ['hammer'], waterwheel: ['hub'], drill: ['bit'],
};
const anim = { phase: 1.3, belt: 0.4, strike: 0.1, t: 2.5 };
const ctxs = [
  { status: 'ok', items: { n: 3, item: 'ore' }, feedSides: ['L'] },
  { status: 'stalled', items: null, feedSides: [] },
  { status: 'off' },
];

test('models: модель есть у каждого компонента', () => {
  eq(Object.keys(MODELS).sort(), Object.keys(COMPONENTS).sort());
});

test('models: примитивы известных видов и материалов', () => {
  const prevTheme = getTheme().id;
  setTheme('abstract');
  const mats = new Set(Object.keys(THEMES.abstract.materials));
  for (const type of Object.keys(COMPONENTS)) {
    const m = modelFor(type);
    ok(typeof m.height === 'number', `${type}: height`);
    for (const ctx of ctxs) {
      const prims = m.prims(defaultParams(type), anim, ctx);
      ok(Array.isArray(prims) && prims.length > 0, `${type}: пусто`);
      for (const p of prims) {
        ok(KINDS.has(p.k), `${type}: неизвестный примитив ${p.k}`);
        const mat = p.mat || 'body';
        ok(mats.has(mat) || mat === 'accent' || mat === 'status' || mat.startsWith('item.'), `${type}: нет материала ${mat}`);
        ok(mat !== 'person', `${type}: люди запрещены`);
        for (const key of ['c', 'a', 'b']) if (p[key]) ok(p[key].every(Number.isFinite), `${type}: ${key} не число`);
      }
    }
  }
  setTheme(prevTheme);
});

// ── «Оп-арт» (TZ-A7): без кубов, узлы-точки, волосяные детали ──
const OP_KINDS = new Set(['capsule', 'disc', 'ring', 'arc', 'path', 'dot', 'slab']);
const opMat = (m) => /^e([+-]\d)?$/.test(m) || ['status', 'pink', 'void'].includes(m) || m.startsWith('item.');

test('models opart: ни одного куба, есть узел-точка и волосяная деталь', () => {
  const prevTheme = getTheme().id;
  setTheme('opart');
  for (const type of Object.keys(COMPONENTS)) {
    const m = modelFor(type);
    for (const ctx of ctxs) {
      const prims = m.prims(defaultParams(type), anim, ctx);
      ok(prims.length > 0, `${type}: пусто`);
      for (const p of prims) {
        ok(OP_KINDS.has(p.k), `${type}: примитив ${p.k} не из языка оп-арта`);
        ok(opMat(p.mat || ''), `${type}: материал ${p.mat}`);
        for (const key of ['c', 'a', 'b']) if (p[key]) ok(p[key].every(Number.isFinite), `${type}: ${key} не число`);
        if (p.pts) ok(p.pts.every((q) => q.every(Number.isFinite)), `${type}: pts не числа`);
      }
      ok(prims.some((p) => p.k === 'dot'), `${type}: нет узла-точки`);
      ok(prims.some((p) => (p.w != null && p.w <= 0.03) || (p.k === 'slab' && p.outline)), `${type}: нет волосяной детали`);
    }
    eq(Object.keys(m.anchors(defaultParams(type), anim)).sort(), Object.keys(MODELS[type].anchors(defaultParams(type), anim)).sort());
  }
  setTheme(prevTheme);
});

test('models: опорные точки из контракта', () => {
  for (const type of Object.keys(COMPONENTS)) {
    const an = modelFor(type).anchors(defaultParams(type), anim);
    ok(an.top, `${type}: нет top`);
    for (const name of ANCHORS[type] || []) ok(an[name] && an[name].length === 3, `${type}: нет ${name}`);
  }
});
