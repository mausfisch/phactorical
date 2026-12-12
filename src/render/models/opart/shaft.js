// Вал (передача — капсула): одна капсула во всю клетку; соседние валы сливаются в непрерывный стержень.
import base from '../shaft.js';
import { RZ, W, port, foot, pulses } from './kit.js';

export default {
  height: base.height,
  prims(p, a) {
    return [
      foot(-0.1, 0.1, -0.14, 0.14),
      { k: 'path', pts: [[0, 0, 0.06], [0, 0, RZ]], w: 0.05, mat: 'e-1', smooth: false },
      { k: 'capsule', a: [-0.5, 0, RZ], b: [0.5, 0, RZ], w: W, h: 0.06, mat: 'e' },
      ...pulses(a.phase),
      port('F'),
      port('B'),
    ];
  },
  anchors: base.anchors,
};
