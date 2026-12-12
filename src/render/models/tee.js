// Тройник вала: блок с тремя штуцерами и шестернёй.
import { stub } from './kit.js';

export default {
  height: 0.8,
  prims(p, a) {
    return [
      stub('B', 0.26),
      stub('F', 0.26),
      stub('R', 0.26),
      { k: 'box', u: [-0.26, 0.26], v: [-0.26, 0.26], z: [0, 0.48], mat: 'body' },
      { k: 'disk', plane: 'h', c: [0, 0, 0.49], r: 0.14, teeth: 9, phase: a.phase, hub: 0.045, mat: 'accent' },
    ];
  },
  anchors() {
    return { top: [0, 0, 0.8] };
  },
};
