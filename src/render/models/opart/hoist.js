// Подъёмник (потребитель — «коготь»): симметричная тренога из капсул, ковш-пластина, трос-волосок.
import base from '../hoist.js';
import { rod, lamp } from './kit.js';

const TOP = 2.2;

export default {
  height: base.height,
  prims(p, a, ctx) {
    const an = base.anchors(p, a);
    const bz = an.bucket[2] - 0.11;
    const leg = (u, v) => ({ k: 'capsule', a: [u, v, 0], b: [u * 0.22, v * 0.22, TOP], w: 0.07, mat: 'e-1' });
    return [
      { k: 'disc', c: [0.05, 0, 0.01], r: 0.22, plane: 'h', mat: 'void' },
      { k: 'ring', c: [0.05, 0, 0.01], r: 0.26, w: 0.025, plane: 'h', mat: 'e' },
      ...rod('B', 0.4),
      { k: 'disc', plane: 'u', c: [-0.39, 0, 0.33], r: 0.16, h: 0.12, mat: 'e' },
      { k: 'ring', plane: 'u', c: [-0.39, 0, 0.33], r: 0.12, w: 0.025, ticks: 6, phase: a.phase, mat: 'e+2' },
      leg(-0.36, -0.36),
      leg(-0.36, 0.36),
      { k: 'path', pts: [[-0.15, 0, TOP + 0.2], [-0.39, 0, 0.45]], w: 0.02, mat: 'e+1', smooth: false },
      { k: 'path', pts: [[0.05, 0, TOP + 0.2], [0.05, 0, bz + 0.22]], w: 0.02, mat: 'e+1', smooth: false },
      { k: 'slab', u: [-0.06, 0.16], v: [-0.1, 0.1], z: [bz, bz + 0.22], r: 0.05, mat: 'e+1' },
      leg(0.36, -0.36),
      leg(0.36, 0.36),
      { k: 'ring', plane: 'v', c: [-0.05, 0, TOP + 0.22], r: 0.13, w: 0.05, ticks: 6, phase: a.phase, mat: 'e' },
      { k: 'dot', c: [-0.05, 0, TOP + 0.22], r: 0.045, mat: 'e+2' },
      ...lamp(-0.39, 0.24, 0.12, ctx, a),
    ];
  },
  anchors: base.anchors,
};
