// Склад (концентрические кольца): силос-цилиндр на круглой площадке, кольца приёма вокруг.
import base from '../storage.js';
import { port, lamp } from './kit.js';

export default {
  height: base.height,
  prims(p, a, ctx) {
    return [
      { k: 'disc', c: [0, 0, 0.06], r: 0.46, h: 0.06, plane: 'h', mat: 'e-2' },
      { k: 'ring', c: [0, 0, 0.07], r: 0.4, w: 0.025, plane: 'h', mat: 'e' },
      { k: 'ring', c: [0, 0, 0.07], r: 0.33, w: 0.025, plane: 'h', mat: 'e+1' },
      { k: 'disc', c: [0, 0, 0.95], r: 0.24, h: 0.88, plane: 'h', mat: 'e' },
      { k: 'ring', c: [0, 0, 0.95], r: 0.18, w: 0.03, ticks: 8, phase: (a.t || 0) * 0.4, plane: 'h', mat: 'e+2' },
      { k: 'ring', c: [0, 0, 0.5], r: 0.245, w: 0.02, plane: 'h', mat: 'e+1' },
      port('F', 0.07, 'e+1'),
      port('B', 0.07, 'e+1'),
      port('L', 0.07, 'e+1'),
      port('R', 0.07, 'e+1'),
      ...lamp(0.3, 0.3, 0.12, ctx, a),
    ];
  },
  anchors: base.anchors,
};
