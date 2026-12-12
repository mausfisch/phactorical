// Угловой редуктор: блок, шестерня и уголок-стрелка на крышке.
import { stub } from './kit.js';

export default {
  height: 0.8,
  prims(p, a) {
    return [
      stub('B', 0.28),
      stub('R', 0.28),
      { k: 'box', u: [-0.28, 0.28], v: [-0.28, 0.28], z: [0, 0.5], mat: 'body' },
      { k: 'disk', plane: 'h', c: [0, 0, 0.51], r: 0.16, teeth: 10, phase: a.phase, hub: 0.05, mat: 'accent' },
      { k: 'line', a: [-0.24, 0, 0.52], b: [0, 0, 0.52], w: 1.4, mat: 'dark' },
      { k: 'line', a: [0, 0, 0.52], b: [0, 0.24, 0.52], w: 1.4, mat: 'dark' },
    ];
  },
  anchors() {
    return { top: [0, 0, 0.8] };
  },
};
