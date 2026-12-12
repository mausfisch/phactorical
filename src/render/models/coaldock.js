// Угольная пристань: настил, куча угля, швартовая тумба.
export default {
  height: 0.5,
  prims() {
    return [
      { k: 'box', u: [-0.48, 0.48], v: [-0.48, 0.48], z: [0, 0.12], mat: 'dark' },
      { k: 'ellipse', c: [-0.05, 0, 0.14], r: 0.32, mat: 'coal' },
      { k: 'ellipse', c: [-0.05, 0, 0.24], r: 0.25, mat: 'coal' },
      { k: 'ellipse', c: [-0.05, 0, 0.34], r: 0.17, mat: 'coal' },
      { k: 'ellipse', c: [-0.05, 0, 0.43], r: 0.09, mat: 'coal' },
      { k: 'box', u: [0.32, 0.42], v: [0.32, 0.42], z: [0.12, 0.42], mat: 'accent' },
    ];
  },
  anchors() {
    return { top: [0, 0, 0.5] };
  },
};
