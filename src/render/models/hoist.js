// Шахтный подъёмник: тонкий копёр, шкив, трос и бадья, которая ходит вверх-вниз.
import { stub, lamp } from './kit.js';

const TOP = 2.2;
const bucketZ = (phase) => 0.25 + 1.55 * (0.5 - 0.5 * Math.cos(phase / 4));

export default {
  height: 2.5,
  prims(p, a, ctx) {
    const bz = bucketZ(a.phase);
    const leg = (u, v) => ({ k: 'line', a: [u, v, 0], b: [u * 0.22, v * 0.22, TOP], w: 2.4, mat: 'body' });
    return [
      { k: 'ellipse', c: [0.05, 0, 0.01], r: 0.22, mat: 'hole' },
      stub('B', 0.42),
      { k: 'box', u: [-0.48, -0.3], v: [-0.15, 0.15], z: [0.15, 0.48], mat: 'body2' },
      leg(-0.36, -0.36),
      leg(-0.36, 0.36),
      { k: 'line', a: [-0.15, 0, TOP + 0.2], b: [-0.39, 0, 0.48], w: 1, mat: 'metal' },
      { k: 'line', a: [0.05, 0, TOP + 0.2], b: [0.05, 0, bz + 0.22], w: 1, mat: 'metal' },
      { k: 'box', u: [-0.06, 0.16], v: [-0.1, 0.1], z: [bz, bz + 0.22], mat: 'accent' },
      leg(0.36, -0.36),
      leg(0.36, 0.36),
      { k: 'box', u: [-0.1, 0.1], v: [-0.1, 0.1], z: [TOP - 0.06, TOP + 0.04], mat: 'body' },
      { k: 'disk', plane: 'v', c: [-0.05, 0, TOP + 0.22], r: 0.13, ring: 2, spokes: 3, phase: a.phase, mat: 'accent' },
      ...lamp(-0.39, 0.22, 0.15, ctx, a),
    ];
  },
  anchors(p, a) {
    return { top: [0, 0, 2.5], bucket: [0.05, 0, bucketZ(a.phase) + 0.11], drum: [-0.39, 0, 0.33] };
  },
};
