// Кузнечный молот: рама, молот резко падает и медленно поднимается, вспышка на ударе.
import { stub, lamp } from './kit.js';

const LOW = 0.36;
const HIGH = 1.35;

function hammerZ(strike) {
  const s = ((strike % 1) + 1) % 1;
  if (s < 0.22) return HIGH - (HIGH - LOW) * (s / 0.22) ** 2; // падение с ускорением
  return LOW + (HIGH - LOW) * (0.5 - 0.5 * Math.cos(Math.PI * ((s - 0.22) / 0.78))); // плавный подъём
}

export default {
  height: 2.0,
  prims(p, a, ctx) {
    const hz = hammerZ(a.strike || 0);
    const out = [
      stub('B', 0.36),
      { k: 'box', u: [-0.48, -0.36], v: [-0.12, 0.12], z: [0, 0.5], mat: 'body2' },
      { k: 'box', u: [-0.32, -0.2], v: [-0.36, -0.24], z: [0, 1.8], mat: 'body' },
      { k: 'box', u: [-0.18, 0.18], v: [-0.2, 0.2], z: [0, LOW], mat: 'dark' },
      { k: 'line', a: [0, 0, 1.8], b: [0, 0, hz + 0.3], w: 1.6, mat: 'metal' },
      { k: 'box', u: [-0.16, 0.16], v: [-0.18, 0.18], z: [hz, hz + 0.3], mat: 'accent' },
      { k: 'box', u: [-0.32, -0.2], v: [0.24, 0.36], z: [0, 1.8], mat: 'body' },
      { k: 'box', u: [-0.36, 0.06], v: [-0.36, 0.36], z: [1.8, 1.95], mat: 'body' },
      ...lamp(-0.42, 0, 0.5, ctx, a),
    ];
    if (hz < LOW + 0.08) out.push({ k: 'glow', c: [0, 0, LOW + 0.02], r: 0.22, mat: 'fire', alpha: 1 - (hz - LOW) / 0.08 });
    return out;
  },
  anchors(p, a) {
    return { top: [0, 0, 2.0], hammer: [0, 0, hammerZ(a.strike || 0)] };
  },
};
