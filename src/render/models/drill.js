// Бур: ступенчатая колонна, вращающаяся буровая головка у земли, индикатор наверху.
import { stub, lamp, dashes } from './kit.js';

export default {
  height: 2.0,
  prims(p, a, ctx) {
    return [
      stub('B', 0.4),
      { k: 'box', u: [-0.48, -0.3], v: [-0.14, 0.14], z: [0, 0.4], mat: 'body2' },
      { k: 'box', u: [-0.3, 0.3], v: [-0.3, 0.3], z: [0, 0.1], mat: 'dark' },
      { k: 'disk', plane: 'h', c: [0, 0, 0.11], r: 0.22, teeth: 12, phase: a.phase * 2, hub: 0.06, mat: 'accent' },
      { k: 'box', u: [-0.12, 0.12], v: [-0.12, 0.12], z: [0.12, 0.9], mat: 'body' },
      { k: 'box', u: [-0.09, 0.09], v: [-0.09, 0.09], z: [0.9, 1.5], mat: 'body2' },
      { k: 'box', u: [-0.06, 0.06], v: [-0.06, 0.06], z: [1.5, 1.9], mat: 'body' },
      ...dashes(a.phase, 0.9, 2).map((d) => ({ ...d, a: [d.a[0] * 0.24, -0.121, 0.5], b: [d.b[0] * 0.24, -0.121, 0.62] })),
      ...lamp(0, 0, 1.9, ctx, a),
    ];
  },
  anchors() {
    return { top: [0, 0, 2.0], bit: [0, 0, 0.1] };
  },
};
