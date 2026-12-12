// Модели модулей станков (TZ-B7) для тем на брусках (abstract, blueprint). Простые формы:
// основное — в наборе «Оп-арта» (models/opart/modules.js).
import { stub, lamp, ROD_Z } from './kit.js';

const cyc = (a) => ((a.phase || 0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
const top = (h) => () => ({ top: [0, 0, h] });

export const MODULE_MODELS = {
  flywheel: {
    height: 1.6,
    prims: (p, a, ctx) => [
      stub('B', 0.1), stub('F', 0.1),
      { k: 'box', u: [-0.15, 0.15], v: [-0.2, 0.2], z: [0, 0.2], mat: 'dark' },
      { k: 'disk', plane: 'u', c: [0, 0, 0.8], r: 0.25 + 0.25 * ((p.r - 0.3) / 1.3), ring: 4, spokes: 6, phase: a.phase, hub: 0.06, mat: 'accent' },
      ...lamp(0.2, 0.25, 0.2, ctx, a),
    ],
    anchors: top(1.6),
  },
  crankslider: {
    height: 0.8,
    prims: (p, a, ctx) => [
      stub('B', 0.3),
      { k: 'box', u: [-0.4, 0.4], v: [-0.25, 0.25], z: [0, 0.12], mat: 'dark' },
      { k: 'disk', plane: 'u', c: [-0.25, 0, 0.45], r: 0.2, ring: 2, spokes: 1, phase: a.phase, mat: 'accent' },
      { k: 'box', u: [0.05 + 0.12 * Math.cos(cyc(a)), 0.45 + 0.12 * Math.cos(cyc(a))], v: [-0.06, 0.06], z: [0.38, 0.5], mat: 'body' },
      ...lamp(-0.35, 0.2, 0.12, ctx, a),
    ],
    anchors: top(0.8),
  },
  cam: {
    height: 1.2,
    prims: (p, a, ctx) => [
      stub('B', 0.3),
      { k: 'box', u: [-0.4, 0.4], v: [-0.25, 0.25], z: [0, 0.12], mat: 'dark' },
      { k: 'disk', plane: 'u', c: [-0.15, 0.05, 0.45], r: 0.22, phase: a.phase, mat: 'accent' },
      { k: 'box', u: [0.2, 0.32], v: [-0.06, 0.06], z: [0.12, 0.7 + 0.25 * Math.max(0, Math.sin(cyc(a)))], mat: 'body' },
      ...lamp(-0.35, 0.2, 0.12, ctx, a),
    ],
    anchors: top(1.2),
  },
  screw: {
    height: 0.8,
    prims: (p, a, ctx) => [
      stub('B', 0.3),
      { k: 'box', u: [-0.4, 0.4], v: [-0.2, 0.2], z: [0, 0.1], mat: 'dark' },
      { k: 'box', u: [-0.3, 0.5], v: [-0.05, 0.05], z: [ROD_Z[0], ROD_Z[1]], mat: 'metal' },
      { k: 'box', u: [0.1, 0.25], v: [-0.12, 0.12], z: [0.12, 0.45], mat: 'accent' },
      ...lamp(-0.35, 0.15, 0.1, ctx, a),
    ],
    anchors: top(0.8),
  },
  lever2: {
    height: 0.7,
    prims: (p, a) => [
      { k: 'box', u: [-0.08, 0.08], v: [-0.12, 0.12], z: [0, 0.4], mat: 'dark' },
      { k: 'line', a: [-0.45, 0, 0.45 + 0.08 * Math.sin(cyc(a))], b: [0.45, 0, 0.45 - 0.08 * Math.sin(cyc(a))], w: 3, mat: 'accent' },
    ],
    anchors: top(0.7),
  },
  ram: {
    height: 1.2,
    prims: (p, a, ctx) => [
      { k: 'box', u: [-0.2, 0.2], v: [-0.22, 0.22], z: [0, 0.3], mat: 'dark' },
      { k: 'box', u: [-0.18, 0.18], v: [-0.2, 0.2], z: [0.5 + 0.3 * Math.cos(cyc(a)), 0.7 + 0.3 * Math.cos(cyc(a))], mat: 'accent' },
      { k: 'box', u: [-0.32, -0.24], v: [-0.3, 0.3], z: [0, 1.1], mat: 'body' },
      ...lamp(-0.4, 0.3, 0.3, ctx, a),
    ],
    anchors: top(1.2),
  },
  hammerhead: {
    height: 1.4,
    prims: (p, a, ctx) => [
      { k: 'box', u: [-0.2, 0.2], v: [-0.2, 0.2], z: [0, 0.3], mat: 'dark' },
      { k: 'box', u: [-0.04, 0.04], v: [-0.04, 0.04], z: [0.3, 1.3], mat: 'metal' },
      { k: 'box', u: [-0.16, 0.16], v: [-0.16, 0.16], z: [0.4 + 0.5 * Math.max(0, Math.sin(cyc(a))), 0.65 + 0.5 * Math.max(0, Math.sin(cyc(a)))], mat: 'accent' },
      ...lamp(-0.4, 0.3, 0.3, ctx, a),
    ],
    anchors: top(1.4),
  },
  bit: {
    height: 1.0,
    prims: (p, a, ctx) => [
      stub('B', 0.3),
      { k: 'box', u: [-0.3, 0.3], v: [-0.3, 0.3], z: [0, 0.1], mat: 'dark' },
      { k: 'box', u: [-0.06, 0.06], v: [-0.06, 0.06], z: [0.1, 0.95], mat: 'body' },
      { k: 'disk', plane: 'h', c: [0, 0, 0.3], r: 0.18, teeth: 10, phase: a.phase * 3, hub: 0.05, mat: 'accent' },
      ...lamp(0.2, 0.2, 0.1, ctx, a),
    ],
    anchors: top(1.0),
  },
};
