// Угловой редуктор: вал поворачивает дугой (а не углом коробки), в углу — коническое колесо.
import base from '../bevel.js';
import { RZ, W, port, foot } from './kit.js';

export default {
  height: base.height,
  prims(p, a) {
    return [
      foot(-0.24, 0.04, -0.04, 0.24),
      { k: 'arc', c: [-0.5, 0.5, RZ], r: 0.5, a0: -Math.PI / 2, a1: 0, w: W, plane: 'h', mat: 'e' },
      { k: 'disc', c: [-0.15, 0.15, RZ + 0.12], r: 0.13, h: 0.1, plane: 'h', mat: 'e+1' },
      { k: 'ring', c: [-0.15, 0.15, RZ + 0.12], r: 0.13, w: 0.03, ticks: 10, phase: a.phase, plane: 'h', mat: 'e+2' },
      port('B'),
      port('R'),
    ];
  },
  anchors: base.anchors,
};
