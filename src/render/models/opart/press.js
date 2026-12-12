// Молот (потребитель — «коготь»): две стойки-капсулы, баба-пластина, удар — розовая вспышка.
import base from '../press.js';
import { rod, lamp } from './kit.js';

const LOW = 0.36;

export default {
  height: base.height,
  prims(p, a, ctx) {
    const hz = base.anchors(p, a).hammer[2];
    const out = [
      ...rod('B', 0.36),
      { k: 'disc', plane: 'u', c: [-0.42, 0, 0.42], r: 0.14, h: 0.1, mat: 'e' },
      { k: 'capsule', a: [-0.26, -0.3, 0], b: [-0.26, -0.3, 1.86], w: 0.12, h: 0.04, mat: 'e-1' },
      { k: 'slab', u: [-0.18, 0.18], v: [-0.2, 0.2], z: [0, LOW], r: 0.08, mat: 'e-2', outline: 'e' },
      { k: 'path', pts: [[0, 0, 1.86], [0, 0, hz + 0.3]], w: 0.03, mat: 'e+1', smooth: false },
      { k: 'slab', u: [-0.16, 0.16], v: [-0.18, 0.18], z: [hz, hz + 0.3], r: 0.06, mat: 'e+1', outline: 'e+2' },
      { k: 'capsule', a: [-0.26, 0.3, 0], b: [-0.26, 0.3, 1.86], w: 0.12, h: 0.04, mat: 'e-1' },
      { k: 'capsule', a: [-0.26, -0.3, 1.9], b: [-0.26, 0.3, 1.9], w: 0.12, h: 0.04, mat: 'e' },
      { k: 'capsule', a: [-0.26, 0, 1.9], b: [0, 0, 1.9], w: 0.07, mat: 'e' },
      ...lamp(-0.42, 0.2, 0.5, ctx, a),
    ];
    if (hz < LOW + 0.08) out.push({ k: 'dot', c: [0.2, 0, LOW + 0.02], r: 0.1 * (1 - (hz - LOW) / 0.08), mat: 'pink' });
    return out;
  },
  anchors: base.anchors,
};
