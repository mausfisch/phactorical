// Граф штоков — возвратно-поступательных связей (TZ-B7 §1). Владелец — TZ-B7.
// Связь есть, если выход-шток тайла A смотрит в соседа B, а вход-шток B — обратно на A.
import { linPorts } from '../components.js';
import { DIRS, opposite } from '../dirs.js';

/** { links: [{from, to}], into: Map(to → from), out: Map(from → to) } */
export function buildLinGraph(state) {
  const { w, h, tiles } = state.grid;
  const links = [];
  const into = new Map();
  const out = new Map();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = tiles[y * w + x];
      if (!t) continue;
      const p = linPorts(t);
      if (p.out == null) continue;
      const nx = x + DIRS[p.out].dx;
      const ny = y + DIRS[p.out].dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = tiles[ny * w + nx];
      if (!n || linPorts(n).in !== opposite(p.out)) continue;
      const from = `${x},${y}`;
      const to = `${nx},${ny}`;
      links.push({ from, to });
      into.set(to, from);
      out.set(from, to);
    }
  }
  return { links, into, out };
}
