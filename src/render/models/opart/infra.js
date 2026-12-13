// Модели TZ-A13: ветряк, тормоз-динамометр, фонарь. Один набор примитивов на обе темы.
import { RZ, rod, lamp } from './kit.js';

const TAU = Math.PI * 2;
const HUB = [-0.32, 0, 2.7];

export const windmill = {
  height: 3.2,
  prims(p, a, ctx) {
    const L = 0.38 + 0.075 * (p.R || 4); // крыло в клетках: R 4 м → 0,68
    const out = [
      { k: 'disc', c: [0, 0, 0.1], r: 0.42, h: 0.1, plane: 'h', mat: 'e-2' },
      { k: 'ring', c: [0, 0, 0.1], r: 0.34, w: 0.025, plane: 'h', mat: 'e' },
      // башня — три стойки к вершине, кольца-пояса
      { k: 'capsule', a: [0.2, -0.2, 0.1], b: [0, 0, 2.6], w: 0.06, mat: 'e-1' },
      { k: 'capsule', a: [0.2, 0.2, 0.1], b: [0, 0, 2.6], w: 0.06, mat: 'e-1' },
      { k: 'capsule', a: [-0.24, 0, 0.1], b: [0, 0, 2.6], w: 0.06, mat: 'e-1' },
      { k: 'ring', c: [0, 0, 1.0], r: 0.13, w: 0.02, plane: 'h', mat: 'e+1' },
      { k: 'ring', c: [0, 0, 1.8], r: 0.08, w: 0.02, plane: 'h', mat: 'e+1' },
      // гондола и вертикальный вал вниз
      { k: 'capsule', a: [0.12, 0, 2.7], b: [-0.3, 0, 2.7], w: 0.16, h: 0.06, mat: 'e' },
      { k: 'path', pts: [[0, 0, 2.6], [0, 0, RZ], [0.25, 0, RZ]], w: 0.03, mat: 'e+1', smooth: false },
      ...rod('F', 0.25),
      { k: 'ring', plane: 'u', c: HUB, r: L * 0.98, w: 0.02, ticks: 24, phase: a.phase, mat: 'e+1' },
    ];
    for (let i = 0; i < 4; i++) {
      const t = a.phase + (i / 4) * TAU;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const tip = [HUB[0], c * L, HUB[2] + s * L * 2];
      const mid = [HUB[0], c * L * 0.25, HUB[2] + s * L * 0.5];
      out.push({ k: 'capsule', a: mid, b: tip, w: 0.11, mat: 'e' });
      out.push({ k: 'path', pts: [HUB, tip], w: 0.02, mat: 'e+2', smooth: false });
    }
    out.push({ k: 'dot', c: HUB, r: 0.08, mat: 'e+2' }, ...lamp(0.3, 0.25, 0.14, ctx, a));
    return out;
  },
  anchors: () => ({ top: [0, 0, 3.2], hub: HUB }),
};

export const brake = {
  height: 0.9,
  prims(p, a, ctx) {
    const D = [0, 0, RZ];
    // рычаг весов тем длиннее отклоняется, чем больше момент (видимая «стрелка» динамометра)
    const tilt = Math.min(0.12, ((p.M || 500) / 5000) * 0.12);
    const arm = [0, 0.44, RZ + 0.34 - tilt];
    return [
      { k: 'slab', u: [-0.34, 0.34], v: [-0.32, 0.5], z: [0, 0.08], r: 0.1, mat: 'e-2', outline: 'e' },
      ...rod('B', 0.12),
      { k: 'disc', c: [0.12, 0, RZ], r: 0.22, h: 0.24, plane: 'u', mat: 'e-1' },
      { k: 'ring', c: [0.12, 0, RZ], r: 0.17, w: 0.025, ticks: 10, phase: a.phase, plane: 'u', mat: 'e+1' },
      // колодки охватывают барабан — светятся от трения
      { k: 'arc', c: [0, 0, RZ], r: 0.25, a0: Math.PI * 0.55, a1: Math.PI * 1.45, w: 0.06, plane: 'u', mat: 'e+1' },
      { k: 'arc', c: [0, 0, RZ], r: 0.25, a0: -Math.PI * 0.45, a1: Math.PI * 0.45, w: 0.06, plane: 'u', mat: 'e+1' },
      // рычаг Прони и груз-шкала
      { k: 'capsule', a: [0, 0, RZ + 0.34], b: arm, w: 0.05, mat: 'e' },
      { k: 'capsule', a: [0, 0.44, 0.08], b: [0, 0.44, RZ + 0.18], w: 0.04, mat: 'e-1' },
      { k: 'dot', c: arm, r: 0.06, mat: 'e+2' },
      { k: 'dot', c: D, r: 0.05, mat: 'e+2' },
      ...lamp(-0.25, -0.22, 0.1, ctx, a),
    ];
  },
  anchors: () => ({ top: [0, 0, 0.9] }),
};

export const lampPost = {
  height: 2.2,
  prims(p, a, ctx) {
    const lit = !(ctx && ctx.res && ctx.res.info && ctx.res.info.lit === 0); // без сети (TZ-B9) — погас
    return [
      { k: 'disc', c: [0, 0, 0.06], r: 0.2, h: 0.06, plane: 'h', mat: 'e-2' },
      { k: 'capsule', a: [0, 0, 0.06], b: [0, 0, 2.0], w: 0.06, mat: 'e-1' },
      { k: 'capsule', a: [0, 0, 2.0], b: [0.22, 0, 2.0], w: 0.05, mat: 'e-1' },
      { k: 'disc', c: [0.22, 0, 2.0], r: 0.13, h: 0.06, plane: 'h', mat: 'e' },
      { k: 'dot', c: [0.22, 0, 1.9], r: 0.075, mat: lit ? 'status' : 'e-1' }, // лампа: горит, если есть ток
      { k: 'ring', c: [0, 0, 0.07], r: 0.15, w: 0.02, plane: 'h', mat: 'e+1' },
    ];
  },
  anchors: () => ({ top: [0, 0, 2.2], light: [0.22, 0, 1.9] }),
};

// ── классические темы: брусками и дисками ──
export const classic = {
  windmill: {
    height: 3.2,
    prims(p, a) {
      const L = 0.38 + 0.075 * (p.R || 4);
      const out = [
        { k: 'box', u: [-0.15, 0.15], v: [-0.15, 0.15], z: [0, 2.6], mat: 'body' },
        { k: 'box', u: [-0.3, 0.15], v: [-0.1, 0.1], z: [2.55, 2.8], mat: 'body2' },
      ];
      for (let i = 0; i < 4; i++) {
        const t = a.phase + (i / 4) * Math.PI * 2;
        out.push({ k: 'line', a: HUB, b: [HUB[0], Math.cos(t) * L, HUB[2] + Math.sin(t) * L * 2], w: 3, mat: 'accent' });
      }
      return out;
    },
    anchors: windmill.anchors,
  },
  brake: {
    height: 0.9,
    prims(p, a) {
      return [
        { k: 'box', u: [-0.34, 0.34], v: [-0.3, 0.3], z: [0, 0.12], mat: 'dark' },
        { k: 'disk', plane: 'u', c: [0.1, 0, RZ], r: 0.22, spokes: 4, phase: a.phase, mat: 'accent' },
        { k: 'line', a: [0, 0, RZ + 0.3], b: [0, 0.44, RZ + 0.25], w: 3, mat: 'body' },
      ];
    },
    anchors: brake.anchors,
  },
  lamp: {
    height: 2.2,
    prims: () => [
      { k: 'box', u: [-0.05, 0.05], v: [-0.05, 0.05], z: [0, 2.0], mat: 'dark' },
      { k: 'disk', plane: 'h', c: [0.15, 0, 1.95], r: 0.1, mat: 'accent' },
    ],
    anchors: lampPost.anchors,
  },
};
