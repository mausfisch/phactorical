// Топология: соединения валов и группы лент (TZ-B2, задача 1). Владелец — TZ-B2.
import { mechPorts, itemPorts } from '../components.js';
import { getTile, key } from '../state.js';
import { neighbor, opposite } from '../dirs.js';

export const BELT_TYPES = new Set(['belt', 'beltdrive', 'bridge']);
const SOURCE_TYPES = new Set(['crank', 'waterwheel', 'steam']);

/** Обходит все тайлы поля в порядке y, x. */
function forEachTile(state, fn) {
  const { w, h, tiles } = state.grid;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = tiles[y * w + x];
      if (t) fn(t, x, y);
    }
  }
}

/**
 * Граф механических стыков: ребро A→B есть, если у A порт на dirOut,
 * а у соседа B — порт на opposite(dirOut).
 * @returns {{adj: Map<string, {to:string, dirOut:number, dirIn:number, gOut:number, gIn:number}[]>}}
 */
export function buildMechGraph(state) {
  const adj = new Map();
  forEachTile(state, (tile, x, y) => {
    const ports = mechPorts(tile);
    if (!ports.length) return;
    const list = [];
    for (const p of ports) {
      const n = neighbor(x, y, p.dir);
      const nt = getTile(state, n.x, n.y);
      if (!nt) continue;
      const back = mechPorts(nt).find((q) => q.dir === opposite(p.dir));
      if (!back) continue;
      list.push({ to: key(n.x, n.y), dirOut: p.dir, dirIn: opposite(p.dir), gOut: p.g, gIn: back.g });
    }
    adj.set(key(x, y), list);
  });
  return { adj };
}

/** Связные сети валов: [{ id, tiles, sources }] в детерминированном порядке. */
export function mechComponents(state, graph) {
  const seen = new Set();
  const comps = [];
  for (const start of graph.adj.keys()) {
    if (seen.has(start)) continue;
    const tiles = [];
    const queue = [start];
    seen.add(start);
    while (queue.length) {
      const k = queue.shift();
      tiles.push(k);
      for (const e of graph.adj.get(k) || []) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          queue.push(e.to);
        }
      }
    }
    const sources = tiles.filter((k) => {
      const [x, y] = k.split(',').map(Number);
      return SOURCE_TYPES.has(getTile(state, x, y).type);
    });
    comps.push({ id: comps.length, tiles, sources });
  }
  return comps;
}

/**
 * Куда отдаёт предметы тайл в (x, y): ключ соседа, если тот принимает с этой стороны, иначе null.
 */
export function itemTarget(state, x, y) {
  const t = getTile(state, x, y);
  if (!t) return null;
  const out = itemPorts(t).out;
  if (out == null) return null;
  const n = neighbor(x, y, out);
  const nt = getTile(state, n.x, n.y);
  if (!nt) return null;
  return itemPorts(nt).in.includes(opposite(out)) ? key(n.x, n.y) : null;
}

function isBelt(state, k) {
  const [x, y] = k.split(',').map(Number);
  const t = getTile(state, x, y);
  return !!t && BELT_TYPES.has(t.type);
}

/**
 * Группы лент: тайлы belt/beltdrive/bridge, связанные предметными стыками.
 * @returns {{id:number, tiles:string[], drive:string|null, drives:string[], exit:string|null, target:string|null, loop:boolean}[]}
 */
export function buildBelts(state) {
  const links = new Map(); // k → соседние ленты (в обе стороны)
  const next = new Map(); // k → лента, в которую отдаёт k (или null)
  forEachTile(state, (tile, x, y) => {
    if (!BELT_TYPES.has(tile.type)) return;
    const k = key(x, y);
    if (!links.has(k)) links.set(k, []);
    const to = itemTarget(state, x, y);
    if (to && isBelt(state, to)) {
      next.set(k, to);
      links.get(k).push(to);
      if (!links.has(to)) links.set(to, []);
      links.get(to).push(k);
    } else {
      next.set(k, null);
    }
  });

  const seen = new Set();
  const groups = [];
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const tiles = [];
    const queue = [start];
    seen.add(start);
    while (queue.length) {
      const k = queue.shift();
      tiles.push(k);
      for (const n of links.get(k)) {
        if (!seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    const drives = tiles.filter((k) => {
      const [x, y] = k.split(',').map(Number);
      return getTile(state, x, y).type === 'beltdrive';
    });
    const exits = tiles.filter((k) => !next.get(k));
    const exit = exits.length ? exits[0] : null;
    let target = null;
    if (exit) {
      const [x, y] = exit.split(',').map(Number);
      target = itemTarget(state, x, y);
    }
    groups.push({
      id: groups.length,
      tiles,
      drive: drives.length === 1 ? drives[0] : null,
      drives,
      exit,
      target,
      loop: exits.length === 0,
    });
  }
  return groups;
}
