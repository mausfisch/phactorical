// Ворот (источник — диск и кольца): колесо-кольцо с рисками, рукоять крутится сама.
import base from '../crank.js';
import { rod, lamp } from './kit.js';

const HUB = [-0.22, 0, 1.0];

export default {
  height: base.height,
  prims(p, a, ctx) {
    const end = base.anchors(p, a).handleEnd;
    const spokes = [];
    for (let i = 0; i < 4; i++) {
      const t = a.phase + (i * Math.PI) / 2;
      spokes.push({ k: 'path', pts: [HUB, [HUB[0], Math.cos(t) * 0.34, HUB[2] + Math.sin(t) * 0.68]], w: 0.025, mat: 'e', smooth: false });
    }
    return [
      { k: 'disc', c: [0, 0, 0.1], r: 0.4, h: 0.1, plane: 'h', mat: 'e-2' },
      { k: 'ring', c: [0, 0, 0.1], r: 0.33, w: 0.025, plane: 'h', mat: 'e' },
      ...rod('F', 0.2),
      { k: 'capsule', a: [0.2, 0, 0.1], b: [0.2, 0, 1.02], w: 0.12, h: 0.05, mat: 'e-1' },
      { k: 'capsule', a: [0.2, 0, 1.0], b: [HUB[0], 0, 1.0], w: 0.07, mat: 'e' },
      ...spokes,
      { k: 'ring', plane: 'u', c: HUB, r: 0.36, w: 0.08, mat: 'e' },
      { k: 'ring', plane: 'u', c: HUB, r: 0.29, w: 0.025, ticks: 12, phase: a.phase, mat: 'e+1' },
      { k: 'capsule', a: HUB, b: end, w: 0.06, mat: 'e+1' },
      { k: 'dot', c: end, r: 0.06, mat: 'e+2' },
      { k: 'dot', c: HUB, r: 0.06, mat: 'e+2' },
      ...lamp(0.32, 0.24, 0.12, ctx, a),
    ];
  },
  anchors: base.anchors,
};
