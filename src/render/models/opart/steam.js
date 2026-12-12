// Паровая машина (источник): маховик-кольцо, цилиндр-капсула, труба с кольцами, жар — розовая точка.
import base from '../steam.js';
import { rod, lamp } from './kit.js';

export default {
  height: base.height,
  prims(p, a, ctx) {
    const an = base.anchors(p, a);
    const HUB = [0.3, 0.12, 1.0];
    const running = ctx.status === 'ok' || ctx.status === 'warn';
    const out = [
      { k: 'slab', u: [-0.48, 0.48], v: [-0.46, 0.46], z: [0, 0.12], r: 0.16, mat: 'e-2', outline: 'e' },
      ...rod('F', 0.3),
      { k: 'slab', u: [-0.42, 0.05], v: [0.05, 0.42], z: [0.12, 0.9], r: 0.18, mat: 'e-1', outline: 'e+1' },
      { k: 'capsule', a: [-0.28, 0.26, 0.9], b: [-0.28, 0.26, 3.3], w: 0.16, h: 0.04, mat: 'e-1' },
      { k: 'ring', c: [-0.28, 0.26, 1.8], r: 0.1, w: 0.03, plane: 'h', mat: 'e+1' },
      { k: 'ring', c: [-0.28, 0.26, 2.5], r: 0.1, w: 0.03, plane: 'h', mat: 'e+1' },
      { k: 'capsule', a: [-0.4, -0.24, 0.78], b: [0.1, -0.24, 0.78], w: 0.22, h: 0.08, mat: 'e' },
      { k: 'ring', plane: 'u', c: HUB, r: 0.42, w: 0.09, mat: 'e' },
      { k: 'ring', plane: 'u', c: HUB, r: 0.34, w: 0.025, ticks: 12, phase: a.phase, mat: 'e+1' },
      { k: 'capsule', a: an.piston, b: an.crankPin, w: 0.05, mat: 'e+2' },
      { k: 'dot', c: an.crankPin, r: 0.05, mat: 'e+2' },
      { k: 'dot', c: HUB, r: 0.06, mat: 'e+2' },
      ...lamp(0.3, -0.3, 0.14, ctx, a),
    ];
    if (running) {
      const k = 0.5 + 0.5 * Math.sin((a.t || 0) * 9);
      out.push({ k: 'dot', c: [0.06, 0.24, 0.35], r: 0.06 + 0.03 * k, mat: 'pink' });
      out.push({ k: 'dot', c: [-0.28, 0.26, 3.42], r: 0.04 + 0.02 * k, mat: 'e+2' });
    }
    return out;
  },
  anchors: base.anchors,
};
