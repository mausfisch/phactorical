// Мост: вал внизу поперёк, поток лент поверху на тонких стойках.
import base from '../bridge.js';
import { RZ, W, port, stream, pulses } from './kit.js';

export default {
  height: base.height,
  prims(p, a, ctx) {
    const post = (u, v) => ({ k: 'capsule', a: [u, v, 0], b: [u, v, 0.55], w: 0.05, mat: 'e-1' });
    return [
      { k: 'capsule', a: [0, -0.5, RZ], b: [0, 0.5, RZ], w: W, h: 0.06, mat: 'e' },
      ...pulses(a.phase, RZ + 0.01, 2, 'v'),
      port('L'),
      port('R'),
      post(-0.4, -0.34), post(0.4, -0.34), post(-0.4, 0.34), post(0.4, 0.34),
      ...stream(a, ctx, 0.6),
    ];
  },
  anchors: base.anchors,
};
