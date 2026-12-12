// Пристань угля: пластина-причал, куча угля — стопка дисков с кольцами-контурами.
import base from '../coaldock.js';
import { port } from './kit.js';

export default {
  height: base.height,
  prims() {
    return [
      { k: 'slab', u: [-0.48, 0.48], v: [-0.48, 0.48], z: [0, 0.1], r: 0.12, mat: 'e-2', outline: 'e' },
      { k: 'disc', c: [-0.05, 0, 0.2], r: 0.32, h: 0.08, plane: 'h', mat: 'item.coal' },
      { k: 'disc', c: [-0.05, 0, 0.3], r: 0.23, h: 0.08, plane: 'h', mat: 'item.coal' },
      { k: 'disc', c: [-0.05, 0, 0.4], r: 0.13, h: 0.08, plane: 'h', mat: 'item.coal' },
      { k: 'ring', c: [-0.05, 0, 0.2], r: 0.32, w: 0.02, plane: 'h', mat: 'e+1' },
      { k: 'ring', c: [-0.05, 0, 0.4], r: 0.13, w: 0.02, plane: 'h', mat: 'e+1' },
      port('F', 0.1, 'e+1'),
    ];
  },
  anchors: base.anchors,
};
