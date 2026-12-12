// Муфта (TZ-B8): два диска на капсуле вала. Разомкнулась — диски расходятся, ведомый гаснет.
import base from '../clutch.js';
import { RZ, W, port, foot, pulses } from './kit.js';

export default {
  height: base.height,
  prims(p, a, ctx) {
    const load = ctx && ctx.res && ctx.res.load;
    const open = load && load.open > 0;
    const gap = open ? 0.1 : 0.025;
    const c = (u) => [u, 0, RZ + 0.02];
    const R = 0.2;
    return [
      foot(-0.14, 0.14, -0.14, 0.14),
      { k: 'capsule', a: [-0.5, 0, RZ], b: [-gap, 0, RZ], w: W, h: 0.06, mat: 'e' },
      { k: 'capsule', a: [gap, 0, RZ], b: [0.5, 0, RZ], w: W, h: 0.06, mat: open ? 'e-2' : 'e' },
      { k: 'ring', plane: 'u', c: c(-gap), r: R, w: 0.05, mat: 'e' },
      { k: 'ring', plane: 'u', c: c(gap), r: R, w: 0.05, ticks: 12, phase: open ? 0 : a.phase, mat: open ? 'e-1' : 'e+1' },
      { k: 'dot', c: c(0), r: 0.035, mat: open ? 'pink' : 'e+2' },
      ...pulses(a.phase),
      port('F'),
      port('B'),
    ];
  },
  anchors: base.anchors,
};
