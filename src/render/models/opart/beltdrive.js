// Привод ленты: поток + поперечный вал, в центре — колесо с рисками.
import base from '../beltdrive.js';
import { RZ, W, port, stream, lamp } from './kit.js';

export default {
  height: base.height,
  prims(p, a, ctx) {
    return [
      ...stream(a, ctx, 0.06),
      { k: 'capsule', a: [0, -0.5, RZ], b: [0, 0.5, RZ], w: W, h: 0.06, mat: 'e' },
      port('L'),
      port('R'),
      { k: 'disc', c: [0, 0, 0.46], r: 0.13, h: 0.1, plane: 'h', mat: 'e+1' },
      { k: 'ring', c: [0, 0, 0.46], r: 0.13, w: 0.03, ticks: 8, phase: a.phase, plane: 'h', mat: 'e+2' },
      ...lamp(0.16, 0.16, 0.2, ctx, a),
    ];
  },
  anchors: base.anchors,
};
