// Муфта (TZ-B8): две фрикционные полумуфты на валу; разомкнутая — с зазором.
import { ROD_Z, dashes } from './kit.js';

export default {
  height: 0.55,
  prims(p, a, ctx) {
    const gap = ctx && ctx.res && ctx.res.load && ctx.res.load.open > 0 ? 0.08 : 0.015;
    return [
      { k: 'box', u: [-0.1, 0.1], v: [-0.16, 0.16], z: [0, 0.26], mat: 'accent' },
      { k: 'box', u: [-0.5, 0.5], v: [-0.065, 0.065], z: ROD_Z, mat: 'body' },
      { k: 'box', u: [-0.12 - gap, -gap], v: [-0.22, 0.22], z: [0.08, 0.52], mat: 'body' },
      { k: 'box', u: [gap, 0.12 + gap], v: [-0.22, 0.22], z: [0.08, 0.52], mat: 'body' },
      ...dashes(a.phase),
    ];
  },
  anchors() {
    return { top: [0, 0, 0.55] };
  },
};
