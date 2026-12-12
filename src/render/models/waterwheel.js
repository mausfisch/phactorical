// Водяное колесо: кольцо со спицами и лопатками, наполовину в реке.
import { stub, lamp } from './kit.js';

const HUB = [-0.1, 0, 1.0];

export default {
  height: 2.2,
  prims(p, a, ctx) {
    return [
      stub('F', 0.05),
      { k: 'box', u: [0.2, 0.3], v: [-0.08, 0.08], z: [0, 1.05], mat: 'body2' },
      { k: 'box', u: [-0.08, 0.3], v: [-0.05, 0.05], z: [0.95, 1.05], mat: 'body2' },
      { k: 'disk', plane: 'u', c: HUB, r: 0.58, ring: 2.4, spokes: 8, paddles: 8, phase: a.phase, hub: 0.07, hubMat: 'body', mat: 'accent' },
      ...lamp(0.25, 0, 1.06, ctx, a),
    ];
  },
  anchors() {
    return { top: [0, 0, 2.2], hub: HUB };
  },
};
