// Лента (логистика — поток): три параллельные линии, на повороте — дуги.
import base from '../belt.js';
import { stream, port } from './kit.js';

export default {
  height: base.height,
  prims(p, a, ctx) {
    return [...stream(a, ctx, 0.06), port('F', 0.06, 'e')];
  },
  anchors: base.anchors,
};
