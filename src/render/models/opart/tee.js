// Тройник: сквозной вал и отвод вправо, в узле — колесо с рисками.
import base from '../tee.js';
import { RZ, W, port, foot } from './kit.js';

export default {
  height: base.height,
  prims(p, a) {
    return [
      foot(-0.16, 0.16, -0.16, 0.16),
      { k: 'capsule', a: [-0.5, 0, RZ], b: [0.5, 0, RZ], w: W, h: 0.06, mat: 'e' },
      { k: 'capsule', a: [0, 0, RZ], b: [0, 0.5, RZ], w: W, h: 0.06, mat: 'e' },
      { k: 'disc', c: [0, 0, RZ + 0.14], r: 0.15, h: 0.12, plane: 'h', mat: 'e+1' },
      { k: 'ring', c: [0, 0, RZ + 0.14], r: 0.15, w: 0.03, ticks: 9, phase: a.phase, plane: 'h', mat: 'e+2' },
      port('F'),
      port('B'),
      port('R'),
    ];
  },
  anchors: base.anchors,
};
