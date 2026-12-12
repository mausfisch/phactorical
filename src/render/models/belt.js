// Лента: тёмное полотно, бегущие шевроны, предметы.
import { beltDeck } from './kit.js';

export default {
  height: 0.2,
  prims(p, a, ctx) {
    const sideOnly = !ctx.backFed && (ctx.feedSides || []).length > 0;
    return beltDeck(a, ctx, 0, 0.1, sideOnly ? -0.3 : -0.5);
  },
  anchors() {
    return { top: [0, 0, 0.2], start: [-0.5, 0, 0.1], end: [0.5, 0, 0.1] };
  },
};
