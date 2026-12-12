// Вал: тонкий стержень на опоре, по нему бегут светлые штрихи.
import { ROD_Z, dashes } from './kit.js';

export default {
  height: 0.35,
  prims(p, a) {
    return [
      { k: 'box', u: [-0.1, 0.1], v: [-0.16, 0.16], z: [0, 0.26], mat: 'accent' },
      { k: 'box', u: [-0.5, 0.5], v: [-0.065, 0.065], z: ROD_Z, mat: 'body' },
      ...dashes(a.phase),
    ];
  },
  anchors() {
    return { top: [0, 0, 0.35] };
  },
};
