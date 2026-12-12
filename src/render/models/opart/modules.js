// Модули станков (TZ-B7) в языке «Оп-арта»: капсулы, кольца с рисками, узлы-точки.
// Линейный порт (шток) — капсула с точкой-узлом на кромке.
import { MODULE_MODELS } from '../modules.js';
import { RZ, W, rod, port, foot, lamp } from './kit.js';

const TAU = Math.PI * 2;
const cyc = (a) => (((a.phase || 0) % TAU) + TAU) % TAU;

function spokes(c, r, n, phase, plane = 'u') {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = phase + (i / n) * TAU;
    const q = plane === 'u' ? [c[0], c[1] + Math.cos(t) * r, c[2] + Math.sin(t) * r * 2] : [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r, c[2]];
    out.push({ k: 'path', pts: [c, q], w: 0.025, mat: 'e', smooth: false });
  }
  return out;
}

export const OPART_MODULES = {
  flywheel: {
    height: MODULE_MODELS.flywheel.height,
    prims: (p, a, ctx) => {
      const R = 0.26 + 0.22 * ((p.r - 0.3) / 1.3);
      const c = [0, 0, 0.75];
      return [
        foot(-0.14, 0.14, -0.2, 0.2),
        { k: 'capsule', a: [-0.5, 0, RZ], b: [0.5, 0, RZ], w: W, h: 0.06, mat: 'e' },
        { k: 'capsule', a: [0, 0, RZ], b: c, w: 0.07, mat: 'e-1' },
        ...spokes(c, R * 0.9, 6, a.phase),
        { k: 'ring', plane: 'u', c, r: R, w: 0.06 + 0.06 * ((p.m - 50) / 750), mat: 'e' },
        { k: 'ring', plane: 'u', c, r: R * 0.82, w: 0.025, ticks: 16, phase: a.phase, mat: 'e+1' },
        { k: 'dot', c, r: 0.06, mat: 'e+2' },
        port('F'), port('B'),
        ...lamp(0.2, 0.26, 0.08, ctx, a),
      ];
    },
    anchors: MODULE_MODELS.flywheel.anchors,
  },
  crankslider: {
    height: MODULE_MODELS.crankslider.height,
    prims: (p, a, ctx) => {
      const c = [-0.22, 0, 0.48];
      const rr = 0.08 + 0.3 * ((p.r - 0.05) / 0.45);
      const pin = [c[0], Math.cos(cyc(a)) * rr * 0.5, c[2] + Math.sin(cyc(a)) * rr];
      const sx = 0.12 + 0.1 * Math.cos(cyc(a));
      return [
        { k: 'slab', u: [-0.42, 0.42], v: [-0.24, 0.24], z: [0, 0.1], r: 0.1, mat: 'e-2', outline: 'e' },
        ...rod('B', 0.3),
        { k: 'ring', plane: 'u', c, r: rr, w: 0.06, mat: 'e' },
        { k: 'ring', plane: 'u', c, r: rr * 0.7, w: 0.025, ticks: 8, phase: a.phase, mat: 'e+1' },
        { k: 'capsule', a: pin, b: [sx, 0, 0.42], w: 0.05, mat: 'e+2' },
        { k: 'capsule', a: [sx, 0, 0.42], b: [0.5, 0, 0.42], w: 0.1, mat: 'e+1' },
        { k: 'dot', c: pin, r: 0.05, mat: 'e+2' },
        port('F', 0.42, 'e+2'),
        ...lamp(-0.34, 0.2, 0.12, ctx, a),
      ];
    },
    anchors: MODULE_MODELS.crankslider.anchors,
  },
  cam: {
    height: MODULE_MODELS.cam.height,
    prims: (p, a, ctx) => {
      const lift = Math.max(0, Math.sin(cyc(a)));
      const c = [-0.15, 0, 0.45];
      return [
        { k: 'slab', u: [-0.42, 0.42], v: [-0.24, 0.24], z: [0, 0.1], r: 0.1, mat: 'e-2', outline: 'e' },
        ...rod('B', 0.3),
        { k: 'disc', plane: 'u', c: [c[0], 0.05 * Math.cos(cyc(a)), c[2] + 0.1 * Math.sin(cyc(a))], r: 0.2, h: 0.08, mat: 'e' },
        { k: 'ring', plane: 'u', c, r: 0.1, w: 0.025, ticks: 6, phase: a.phase, mat: 'e+2' },
        { k: 'capsule', a: [0.22, 0, 0.12], b: [0.22, 0, 0.75 + 0.3 * lift], w: 0.08, mat: 'e+1' },
        { k: 'capsule', a: [0.22, 0, 0.75 + 0.3 * lift], b: [0.5, 0, 0.75 + 0.3 * lift], w: 0.06, mat: 'e+1' },
        port('F', 0.75, 'e+2'),
        ...lamp(-0.34, 0.2, 0.12, ctx, a),
      ];
    },
    anchors: MODULE_MODELS.cam.anchors,
  },
  screw: {
    height: MODULE_MODELS.screw.height,
    prims: (p, a, ctx) => {
      const nut = 0.05 + 0.25 * (((cyc(a) / TAU) * 0.15) % 1);
      const out = [
        foot(-0.3, 0.3, -0.18, 0.18),
        ...rod('B', 0.3),
        { k: 'capsule', a: [-0.3, 0, RZ], b: [0.5, 0, RZ], w: 0.1, mat: 'e' },
      ];
      for (let i = 0; i < 6; i++) {
        const u = -0.25 + i * 0.13 + ((cyc(a) / TAU) * 0.13) % 0.13;
        out.push({ k: 'path', pts: [[u, -0.06, RZ + 0.05], [u + 0.05, 0.06, RZ - 0.05]], w: 0.02, mat: 'e+2', smooth: false });
      }
      out.push(
        { k: 'slab', u: [nut, nut + 0.14], v: [-0.12, 0.12], z: [RZ - 0.12, RZ + 0.12], r: 0.04, mat: 'e+1' },
        port('F', RZ, 'e+2'),
        ...lamp(-0.32, 0.16, 0.08, ctx, a),
      );
      return out;
    },
    anchors: MODULE_MODELS.screw.anchors,
  },
  lever2: {
    height: MODULE_MODELS.lever2.height,
    prims: (p, a) => {
      const piv = -0.45 + 0.9 * (p.b / (p.a + p.b));
      const tilt = 0.12 * Math.sin(cyc(a));
      const zAt = (u) => 0.45 + tilt * ((u - piv) / 0.45);
      return [
        foot(piv - 0.08, piv + 0.08, -0.12, 0.12),
        { k: 'capsule', a: [piv, 0, 0.06], b: [piv, 0, 0.45], w: 0.06, mat: 'e-1' },
        { k: 'capsule', a: [-0.45, 0, zAt(-0.45)], b: [0.45, 0, zAt(0.45)], w: 0.08, mat: 'e' },
        { k: 'dot', c: [piv, 0, 0.45], r: 0.06, mat: 'e+2' },
        { k: 'path', pts: [[-0.45, 0.12, 0.08], [piv, 0.12, 0.08]], w: 0.02, mat: 'e+1', smooth: false },
        port('B', 0.45, 'e+1'), port('F', 0.45, 'e+2'),
      ];
    },
    anchors: MODULE_MODELS.lever2.anchors,
  },
  ram: {
    height: MODULE_MODELS.ram.height,
    prims: (p, a, ctx) => {
      const z = 0.5 + 0.25 * (1 + Math.cos(cyc(a)));
      const out = [
        { k: 'slab', u: [-0.2, 0.2], v: [-0.22, 0.22], z: [0, 0.28], r: 0.08, mat: 'e-2', outline: 'e' },
        { k: 'capsule', a: [-0.28, -0.3, 0], b: [-0.28, -0.3, 1.1], w: 0.08, mat: 'e-1' },
        { k: 'capsule', a: [-0.28, 0.3, 0], b: [-0.28, 0.3, 1.1], w: 0.08, mat: 'e-1' },
        { k: 'path', pts: [[0, 0, 1.1], [0, 0, z + 0.2]], w: 0.03, mat: 'e+1', smooth: false },
        { k: 'slab', u: [-0.18, 0.18], v: [-0.2, 0.2], z: [z, z + 0.2], r: 0.06, mat: 'e+1', outline: 'e+2' },
        port('B', 0.6, 'e+1'),
        ...lamp(-0.4, 0.3, 0.3, ctx, a),
      ];
      if (z < 0.56) out.push({ k: 'dot', c: [0.22, 0, 0.3], r: 0.08, mat: 'pink' });
      return out;
    },
    anchors: MODULE_MODELS.ram.anchors,
  },
  hammerhead: {
    height: MODULE_MODELS.hammerhead.height,
    prims: (p, a, ctx) => {
      const z = 0.32 + 0.55 * Math.max(0, Math.sin(cyc(a)));
      const s = 0.12 + 0.08 * ((p.m - 10) / 390);
      const out = [
        { k: 'disc', c: [0, 0, 0.3], r: 0.22, h: 0.3, plane: 'h', mat: 'e-2' },
        { k: 'capsule', a: [0, 0, 0.3], b: [0, 0, 1.35], w: 0.04, mat: 'e-1' },
        { k: 'slab', u: [-s, s], v: [-s, s], z: [z, z + 0.25], r: 0.05, mat: 'e+1', outline: 'e+2' },
        { k: 'ring', c: [0, 0, 0.31], r: 0.16, w: 0.025, plane: 'h', mat: 'e' },
        port('B', 0.5, 'e+1'),
        ...lamp(-0.4, 0.3, 0.3, ctx, a),
      ];
      if (z < 0.36) out.push({ k: 'dot', c: [0.2, 0.1, 0.32], r: 0.09, mat: 'pink' });
      return out;
    },
    anchors: MODULE_MODELS.hammerhead.anchors,
  },
  bit: {
    height: MODULE_MODELS.bit.height,
    prims: (p, a, ctx) => [
      { k: 'disc', c: [0, 0, 0.1], r: 0.3, h: 0.1, plane: 'h', mat: 'e-2' },
      ...rod('B', 0.25),
      { k: 'capsule', a: [-0.25, 0, RZ], b: [0, 0, RZ], w: W, mat: 'e' },
      { k: 'capsule', a: [0, 0, 0.1], b: [0, 0, 0.95], w: 0.12, mat: 'e' },
      { k: 'ring', c: [0, 0, 0.3], r: 0.17, w: 0.03, ticks: 10, phase: a.phase * 3, plane: 'h', mat: 'e+2' },
      { k: 'dot', c: [0, 0, 0.12], r: 0.05, mat: 'e+2' },
      ...lamp(0.2, 0.2, 0.1, ctx, a),
    ],
    anchors: MODULE_MODELS.bit.anchors,
  },
};
