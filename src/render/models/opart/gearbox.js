// Редуктор: две шестерни-кольца с рисками на низкой пластине, ось между ними — волосяная.
import base from '../gearbox.js';
import { rod } from './kit.js';

export default {
  height: base.height,
  prims(p, a) {
    const r1 = 0.07 + 0.11 * (p.z1 / 80);
    const r2 = 0.07 + 0.11 * (p.z2 / 80);
    const c1 = [-0.13, 0, 0.36];
    const c2 = [-0.13 + (r1 + r2) * 0.95, 0, 0.36];
    const ph2 = -a.phase * (p.z1 / p.z2);
    return [
      { k: 'slab', u: [-0.36, 0.36], v: [-0.3, 0.3], z: [0, 0.16], r: 0.14, mat: 'e-2', outline: 'e' },
      ...rod('B', 0.2),
      ...rod('F', 0.2),
      { k: 'disc', c: c1, r: r1, h: 0.14, plane: 'h', mat: 'e' },
      { k: 'ring', c: c1, r: r1, w: 0.03, ticks: Math.max(6, Math.round(p.z1 / 5)), phase: a.phase, plane: 'h', mat: 'e+2' },
      { k: 'disc', c: c2, r: r2, h: 0.14, plane: 'h', mat: 'e-1' },
      { k: 'ring', c: c2, r: r2, w: 0.03, ticks: Math.max(6, Math.round(p.z2 / 5)), phase: ph2, plane: 'h', mat: 'e+1' },
      { k: 'path', pts: [c1, c2], w: 0.02, mat: 'e+1', smooth: false },
      { k: 'dot', c: c1, r: 0.04, mat: 'e+2' },
      { k: 'dot', c: c2, r: 0.04, mat: 'e+2' },
    ];
  },
  anchors: base.anchors,
};
