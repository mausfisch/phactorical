// Ворот: колесо с рукоятью крутится само (без людей); длина рукояти — по R.
import { stub, lamp } from './kit.js';

const HUB = [-0.26, 0, 1.0];

function handle(p, a) {
  const rv = 0.14 + 0.24 * ((p.R - 0.2) / 0.6);
  // плоскость колеса перпендикулярна оси u: смещение по v и z (z — 2 единицы на клетку)
  return [HUB[0], Math.cos(a.phase) * rv, HUB[2] + Math.sin(a.phase) * rv * 2];
}

export default {
  height: 1.4,
  prims(p, a, ctx) {
    const end = handle(p, a);
    return [
      { k: 'box', u: [-0.42, 0.42], v: [-0.3, 0.3], z: [0, 0.12], mat: 'dark' },
      stub('F', 0.3),
      { k: 'box', u: [0.12, 0.3], v: [-0.14, 0.14], z: [0.12, 1.1], mat: 'body' },
      { k: 'box', u: [-0.2, 0.12], v: [-0.05, 0.05], z: [0.95, 1.05], mat: 'body2' },
      { k: 'disk', plane: 'u', c: [-0.22, 0, 1.0], r: 0.36, ring: 2.6, spokes: 4, phase: a.phase, mat: 'accent' },
      { k: 'line', a: HUB, b: end, w: 3, mat: 'accent' },
      { k: 'disk', plane: 'u', c: end, r: 0.045, mat: 'body' },
      ...lamp(0.3, 0.22, 0.12, ctx, a),
    ];
  },
  anchors(p, a) {
    return { top: [0, 0, 1.4], hub: HUB, handleEnd: handle(p, a) };
  },
};
