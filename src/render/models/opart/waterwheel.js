// Водяное колесо (источник): большое кольцо с лопатками-капсулами на А-образной опоре.
import base from '../waterwheel.js';
import { RZ, rod, lamp } from './kit.js';

const HUB = [-0.1, 0, 1.0];
const TAU = Math.PI * 2;

export default {
  height: base.height,
  prims(p, a, ctx) {
    const out = [
      { k: 'capsule', a: [0.25, -0.16, 0], b: [0.25, 0, 1.0], w: 0.07, mat: 'e-1' },
      { k: 'capsule', a: [0.25, 0.16, 0], b: [0.25, 0, 1.0], w: 0.07, mat: 'e-1' },
      { k: 'capsule', a: [0.25, 0, 1.0], b: HUB, w: 0.06, mat: 'e' },
      { k: 'path', pts: [[0.12, 0, 1.0], [0.12, 0, RZ]], w: 0.03, mat: 'e+1', smooth: false },
      ...rod('F', 0.1),
      { k: 'ring', plane: 'u', c: HUB, r: 0.58, w: 0.09, mat: 'e' },
      { k: 'ring', plane: 'u', c: HUB, r: 0.48, w: 0.025, ticks: 16, phase: a.phase, mat: 'e+1' },
    ];
    for (let i = 0; i < 8; i++) {
      const t = a.phase + (i / 8) * TAU;
      const c = Math.cos(t);
      const s = Math.sin(t);
      out.push({ k: 'path', pts: [HUB, [HUB[0], c * 0.48, HUB[2] + s * 0.96]], w: 0.02, mat: 'e-1', smooth: false });
      out.push({ k: 'capsule', a: [HUB[0], c * 0.56, HUB[2] + s * 1.12], b: [HUB[0], c * 0.7, HUB[2] + s * 1.4], w: 0.08, mat: 'e+1' });
    }
    out.push({ k: 'dot', c: HUB, r: 0.07, mat: 'e+2' }, ...lamp(0.25, 0, 1.08, ctx, a));
    return out;
  },
  anchors: base.anchors,
};
