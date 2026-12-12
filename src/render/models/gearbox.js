// Редуктор: блок и две шестерни сверху; размеры шестерён — по z1 и z2.
import { stub } from './kit.js';

export default {
  height: 0.9,
  prims(p, a) {
    const r1 = 0.07 + 0.11 * (p.z1 / 80);
    const r2 = 0.07 + 0.11 * (p.z2 / 80);
    const top = 0.56;
    return [
      stub('B', 0.3),
      stub('F', 0.3),
      { k: 'box', u: [-0.32, 0.32], v: [-0.32, 0.32], z: [0, 0.55], mat: 'body' },
      { k: 'disk', plane: 'h', c: [-0.13, 0, top], r: r1, teeth: Math.max(6, Math.round(p.z1 / 5)), phase: a.phase, hub: r1 * 0.3, mat: 'accent' },
      { k: 'disk', plane: 'h', c: [-0.13 + (r1 + r2) * 0.95, 0, top], r: r2, teeth: Math.max(6, Math.round(p.z2 / 5)), phase: -a.phase * (p.z1 / p.z2), hub: r2 * 0.3, mat: 'accent' },
    ];
  },
  anchors() {
    return { top: [0, 0, 0.9] };
  },
};
