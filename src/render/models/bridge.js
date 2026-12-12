// Мост: вал внизу поперёк, лента сверху на стойках.
import { ROD_Z, beltDeck, dashes } from './kit.js';

export default {
  height: 0.7,
  prims(p, a, ctx) {
    const post = (u, v) => ({ k: 'box', u: [u - 0.05, u + 0.05], v: [v - 0.04, v + 0.04], z: [0, 0.5], mat: 'body2' });
    return [
      { k: 'box', u: [-0.065, 0.065], v: [-0.5, 0.5], z: ROD_Z, mat: 'body' },
      ...dashes(a.phase, ROD_Z[1] + 0.005, 2, 'v'),
      post(-0.4, -0.34), post(0.4, -0.34), post(-0.4, 0.34), post(0.4, 0.34),
      ...beltDeck(a, ctx, 0.5, 0.6),
    ];
  },
  anchors() {
    return { top: [0, 0, 0.7], start: [-0.5, 0, 0.6], end: [0.5, 0, 0.6] };
  },
};
