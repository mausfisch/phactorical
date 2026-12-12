// Бур (потребитель): колонна-капсула, кольцо с рисками у земли, вниз бегут блики.
import base from '../drill.js';
import { rod, lamp } from './kit.js';

export default {
  height: base.height,
  prims(p, a, ctx) {
    const out = [
      ...rod('B', 0.4),
      { k: 'disc', plane: 'u', c: [-0.4, 0, 0.42], r: 0.12, h: 0.08, mat: 'e' },
      { k: 'disc', c: [0, 0, 0.1], r: 0.28, h: 0.1, plane: 'h', mat: 'e-2' },
      { k: 'ring', c: [0, 0, 0.11], r: 0.22, w: 0.03, ticks: 12, phase: a.phase * 2, plane: 'h', mat: 'e+1' },
      { k: 'capsule', a: [0, 0, 0.12], b: [0, 0, 1.9], w: 0.18, h: 0.04, mat: 'e' },
      { k: 'capsule', a: [-0.4, 0, 0.42], b: [0, 0, 0.42], w: 0.06, mat: 'e' },
    ];
    for (let i = 0; i < 2; i++) {
      const f = (((a.phase / (2 * Math.PI)) * 0.8 + i / 2) % 1 + 1) % 1;
      const z = 1.8 - 1.6 * f;
      out.push({ k: 'capsule', a: [0, -0.1, z], b: [0, -0.1, z - 0.12], w: 0.04, mat: 'e+2' });
    }
    out.push({ k: 'dot', c: [0, 0, 0.12], r: 0.05, mat: 'e+2' }, ...lamp(0, 0, 1.98, ctx, a));
    return out;
  },
  anchors: base.anchors,
};
