// Паровая машина: котёл с огнём, цилиндр, маховик, шатун, высокая труба.
import { stub, lamp } from './kit.js';

const HUB = [0.3, 0.12, 1.0];
const PISTON = [0.12, -0.24, 0.78];
const pin = (phase) => [HUB[0], HUB[1] + Math.cos(phase) * 0.2, HUB[2] + Math.sin(phase) * 0.4];

export default {
  height: 3.5,
  prims(p, a, ctx) {
    const running = ctx.status === 'ok' || ctx.status === 'warn';
    const out = [
      { k: 'box', u: [-0.48, 0.48], v: [-0.46, 0.46], z: [0, 0.15], mat: 'dark' },
      stub('F', 0.3),
      { k: 'box', u: [-0.42, 0.05], v: [0.05, 0.42], z: [0.15, 0.9], mat: 'body' },
      { k: 'box', u: [-0.36, -0.2], v: [0.18, 0.34], z: [0.9, 3.3], mat: 'body2' },
      { k: 'box', u: [-0.37, -0.19], v: [0.17, 0.35], z: [3.3, 3.45], mat: 'accent' },
      { k: 'box', u: [-0.3, 0], v: [-0.3, -0.18], z: [0.15, 0.55], mat: 'body2' },
      { k: 'box', u: [-0.42, 0.12], v: [-0.4, -0.08], z: [0.55, 1.0], mat: 'body' },
      { k: 'disk', plane: 'u', c: HUB, r: 0.42, ring: 3, spokes: 4, phase: a.phase, hub: 0.06, hubMat: 'body', mat: 'accent' },
      { k: 'line', a: PISTON, b: pin(a.phase), w: 2, mat: 'metal' },
      ...lamp(0.3, -0.3, 0.15, ctx, a),
    ];
    if (running) out.push({ k: 'glow', c: [0.06, 0.24, 0.35], r: 0.14, mat: 'fire', alpha: 0.7 + 0.3 * Math.sin((a.t || 0) * 9) });
    return out;
  },
  anchors(p, a) {
    return { top: [0, 0, 3.5], crankPin: pin(a.phase), piston: PISTON, chimney: [-0.28, 0.26, 3.45] };
  },
};
