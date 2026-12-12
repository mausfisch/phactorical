// Привод ленты: полотно и барабан с шестернёй; вал подключается сбоку.
import { beltDeck, stub, lamp } from './kit.js';

export default {
  height: 0.7,
  prims(p, a, ctx) {
    return [
      ...beltDeck(a, ctx),
      stub('L', 0.17),
      stub('R', 0.17),
      { k: 'box', u: [-0.17, 0.17], v: [-0.17, 0.17], z: [0.1, 0.45], mat: 'body' },
      { k: 'disk', plane: 'h', c: [0, 0, 0.46], r: 0.11, teeth: 8, phase: a.phase, hub: 0.035, mat: 'accent' },
      ...lamp(0.12, 0.12, 0.45, ctx, a),
    ];
  },
  anchors() {
    return { top: [0, 0, 0.7], start: [-0.5, 0, 0.1], end: [0.5, 0, 0.1] };
  },
};
