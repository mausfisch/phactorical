// Стационарные потоки предметов (docs/PHYSICS.md §6, TZ-B2 задача 3). Владелец — TZ-B2.
// Все потоки — кг/с по видам: ore, coal, parts (деталь = ORE_PER_PART кг).
import { drillFactor } from '../upgrades.js';
import { C, hoistRate, drillRate, pressRate, beltSpeed, beltCapacity } from '../physics.js';
import { defaultParams, tileParams } from '../components.js';
import { getTile, parseKey } from '../state.js';
import { itemTarget, BELT_TYPES } from './topology.js';
import { ITEMS_ALL, recipeFor, DEPOSITS } from '../recipes.js';
import { FACTORY_TYPES, recipeOf, ratedOps } from './factory.js';

const EPS = 1e-12;
// виды предметов — из recipes.js (TZ-B7 добавил пластины, шестерни, прутки)
const ITEMS = ITEMS_ALL;
const zero = () => Object.fromEntries(ITEMS.map((it) => [it, 0]));
const sum = (v) => ITEMS.reduce((a, it) => a + (v[it] || 0), 0);
const scale = (v, k) => Object.fromEntries(ITEMS.map((it) => [it, (v[it] || 0) * k]));
const HEADS = new Set(['ram', 'hammerhead', 'bit']);
const xy = (k) => parseKey(k);
const tileAt = (state, k) => {
  const [x, y] = xy(k);
  return getTile(state, x, y);
};

/** Какие виды принимает тайл. */
function accepts(tile, item) {
  if (!tile) return false;
  if (BELT_TYPES.has(tile.type) || tile.type === 'storage') return true;
  if (tile.type === 'press') return item === 'ore';
  if (HEADS.has(tile.type)) {
    const rec = recipeFor(tile.type, { ...defaultParams(tile.type), ...(tile.params || {}) });
    return !!rec && rec.input.item === item;
  }
  if (tile.type === 'steam' || tile.type === 'tpp_boiler') return item === 'coal';
  if (FACTORY_TYPES.has(tile.type)) {
    const rec = recipeOf(tile);
    return !!rec && rec.inputs.some((i) => i.item === item);
  }
  return false;
}

/**
 * @param {object} state
 * @param {object[]} belts — результат buildBelts
 * @param {(key:string) => number} omegaOf — ω тайла из механики
 * @returns {{tiles:Object<string,object>, belts:object[], storage:{rates:object, totals:object}, coalIn:Object<string,number>}}
 */
export function solveFlow(state, belts, omegaOf, machines = [], opts = {}) {
  // темп станков-переработчиков (TZ-B9): по умолчанию — номинал (электрические — при полной сети)
  const factoryCap = opts.factoryCap || ((k, t, rec) => ratedOps(t, rec, omegaOf(k)));
  const machineOf = new Map(machines.map((m) => [m.head, m]));
  const tiles = {};
  const storageRates = zero();
  const coalIn = {};
  const groupOf = new Map();
  for (const g of belts) for (const k of g.tiles) groupOf.set(k, g);

  // узлы: группы лент 'b:id' и молоты 'p:key'
  const inflow = new Map();
  const nodeTarget = new Map();
  const nodeOf = (k) => {
    if (!k) return null;
    if (groupOf.has(k)) return `b:${groupOf.get(k).id}`;
    const t = tileAt(state, k);
    return t && (t.type === 'press' || HEADS.has(t.type) || FACTORY_TYPES.has(t.type)) ? `p:${k}` : null;
  };
  for (const g of belts) {
    inflow.set(`b:${g.id}`, zero());
    nodeTarget.set(`b:${g.id}`, g.loop ? null : g.target);
  }
  const { w, h } = state.grid;
  const all = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = state.grid.tiles[y * w + x];
      if (!t) continue;
      const k = `${x},${y}`;
      all.push([k, t, x, y]);
      if (t.type === 'press' || HEADS.has(t.type) || FACTORY_TYPES.has(t.type)) {
        inflow.set(`p:${k}`, zero());
        nodeTarget.set(`p:${k}`, itemTarget(state, x, y));
      }
      if (t.type === 'storage') tiles[k] = { status: 'idle', info: { rates: zero(), totals: zero() } };
    }
  }

  /** Отдать вектор потока в целевой тайл; возвращает принятое. */
  const deliver = (targetKey, vec) => {
    const got = zero();
    if (!targetKey) return got;
    const t = tileAt(state, targetKey);
    for (const it of ITEMS) if (vec[it] > 0 && accepts(t, it)) got[it] = vec[it];
    if (sum(got) <= 0) return got;
    const node = nodeOf(targetKey);
    if (node) {
      const v = inflow.get(node);
      for (const it of ITEMS) v[it] += got[it];
    } else if (t.type === 'storage') {
      const st = tiles[targetKey];
      for (const it of ITEMS) { st.info.rates[it] += got[it]; storageRates[it] += got[it]; }
      st.status = 'ok';
    } else if (t.type === 'steam' || t.type === 'tpp_boiler') {
      coalIn[targetKey] = (coalIn[targetKey] || 0) + got.coal;
    }
    return got;
  };

  // производители
  const depth = (state.level && state.level.oreDepth) || C.ORE_DEPTH_DEFAULT;
  for (const [k, t, x, y] of all) {
    let item = null;
    let potential = 0;
    const p = tileParams(t);
    // что добывать — по клетке: железная руда, медь, бокситы, угольный пласт (TZ-B9)
    const dep = t.type === 'hoist' || t.type === 'drill' ? DEPOSITS[state.grid.terrain[y * w + x]] || 'ore' : null;
    const richness = state.grid.richness?.[y * w + x] ?? 1;
    if (t.type === 'hoist') { item = dep; potential = hoistRate(p.m, p.r, omegaOf(k), depth) * richness; }
    else if (t.type === 'drill') { item = dep; potential = drillRate(omegaOf(k)) * drillFactor(t) * richness; }
    else if (t.type === 'coaldock') { item = 'coal'; potential = C.COALDOCK_RATE; }
    if (!item) continue;
    const vec = zero();
    vec[item] = potential;
    const got = deliver(itemTarget(state, x, y), vec);
    const r = { rate: sum(got), info: { potential } };
    if (potential > EPS && sum(got) < potential - EPS) r.status = 'blocked';
    tiles[k] = r;
  }

  // Кан: узлы без входящих рёбер от других узлов идут первыми
  const indeg = new Map([...inflow.keys()].map((n) => [n, 0]));
  for (const [n, tgt] of nodeTarget) {
    const m = nodeOf(tgt);
    if (m && m !== n) indeg.set(m, indeg.get(m) + 1);
  }
  const queue = [...indeg.keys()].filter((n) => indeg.get(n) === 0);
  const done = new Set();
  const beltResults = new Map();

  const processBelt = (g) => {
    const inV = inflow.get(`b:${g.id}`);
    const total = sum(inV);
    let v = 0;
    let status;
    if (g.loop) status = 'loop';
    else if (g.drives.length === 0) status = 'no_drive';
    else if (g.drives.length > 1) status = 'conflict';
    else v = beltSpeed(omegaOf(g.drive));
    const cap = beltCapacity(v);
    let out = zero();
    if (!status) {
      out = total > cap ? (cap > 0 ? scale(inV, cap / total) : zero()) : inV;
      const got = deliver(g.target, out);
      if (v === 0) status = 'idle';
      else if (total > cap + EPS) status = 'overloaded';
      else if (sum(out) > EPS && sum(got) < sum(out) - EPS) status = 'blocked';
      else if (total <= EPS) status = 'idle';
      else status = 'ok';
      out = got;
    }
    const res = {
      id: g.id, tiles: g.tiles, drive: g.drive, exit: g.exit, target: g.target,
      v, cap, inflow: { ...inV }, outflow: out, util: cap > 0 ? total / cap : 0, status,
    };
    beltResults.set(g.id, res);
    const info = { v, cap, util: res.util, L: g.tiles.length * C.TILE_M };
    for (const k of g.tiles) tiles[k] = { ...(tiles[k] || {}), belt: g.id, status, info: { ...info } };
  };

  /** Головка модульной машины: рецепт превращает вход в выход со скоростью машины. */
  const processHead = (k) => {
    const inV = inflow.get(`p:${k}`);
    const t = tileAt(state, k);
    const m = machineOf.get(k);
    const rec = recipeFor(t.type, { ...defaultParams(t.type), ...(t.params || {}) });
    const capacity = m ? m.rate : 0; // операций в секунду
    if (!rec) { tiles[k] = { rate: 0, status: 'idle', info: { capacity: 0 } }; return; }
    const ops = Math.min(inV[rec.input.item] / rec.input.kg, capacity);
    const outV = zero();
    outV[rec.output.item] = ops * rec.output.kg;
    const got = deliver(nodeTarget.get(`p:${k}`), outV);
    const done = got[rec.output.item] / rec.output.kg;
    const r = { rate: got[rec.output.item], info: { recipe: rec.id, inRate: inV[rec.input.item], capacity, ops: done } };
    if (capacity > 0) {
      if (ops > EPS && done < ops - EPS) r.status = 'blocked';
      else if (!nodeTarget.get(`p:${k}`)) r.status = 'blocked';
      else if (ops < capacity - EPS) r.status = 'starved';
      else r.status = 'ok';
    }
    tiles[k] = r;
  };

  /** Станок-переработчик (TZ-B9): несколько входов, один выход; темп — вал или сеть. */
  const processFactory = (k) => {
    const inV = inflow.get(`p:${k}`);
    const t = tileAt(state, k);
    const rec = recipeOf(t);
    if (!rec) { tiles[k] = { rate: 0, status: 'idle', info: { capacity: 0 } }; return; }
    const capacity = factoryCap(k, t, rec);
    let byInput = Infinity;
    let short = null;
    for (const i of rec.inputs) {
      const n = inV[i.item] / i.kg;
      if (n < byInput) { byInput = n; short = i.item; }
    }
    const ops = Math.min(byInput, capacity);
    const outV = zero();
    outV[rec.output.item] = ops * rec.output.kg;
    const target = nodeTarget.get(`p:${k}`);
    const got = deliver(target, outV);
    const done = got[rec.output.item] / rec.output.kg;
    const r = {
      rate: got[rec.output.item],
      info: { recipe: rec.id, capacity, ops: done, wantOps: Math.min(byInput, ratedOps(t, rec, omegaOf(k))), short: byInput < capacity ? short : null,
        inRates: Object.fromEntries(rec.inputs.map((i) => [i.item, inV[i.item]])) },
    };
    if (capacity > EPS || byInput > EPS) {
      if (ops > EPS && done < ops - EPS) r.status = 'blocked';
      else if (!target) r.status = 'blocked';
      else if (byInput < capacity - EPS) r.status = 'starved';
      else r.status = 'ok';
    }
    tiles[k] = r;
  };

  const processPress = (k) => {
    if (FACTORY_TYPES.has(tileAt(state, k).type)) { processFactory(k); return; }
    if (HEADS.has(tileAt(state, k).type)) { processHead(k); return; }
    const inV = inflow.get(`p:${k}`);
    const w = omegaOf(k);
    const capacity = pressRate(w);
    const partsOut = Math.min(inV.ore / C.ORE_PER_PART, capacity);
    const got = deliver(nodeTarget.get(`p:${k}`), { ore: 0, coal: 0, parts: partsOut * C.ORE_PER_PART });
    const r = {
      rate: got.parts,
      info: { oreIn: inV.ore, capacity, partsOut: got.parts / C.ORE_PER_PART },
    };
    if (w > 0) {
      if (partsOut > EPS && got.parts < partsOut * C.ORE_PER_PART - EPS) r.status = 'blocked';
      else if (!nodeTarget.get(`p:${k}`)) r.status = 'blocked';
      else if (partsOut < capacity - EPS) r.status = 'starved';
      else r.status = 'ok';
    }
    tiles[k] = r;
  };

  const byId = new Map(belts.map((g) => [`b:${g.id}`, g]));
  while (queue.length) {
    const n = queue.shift();
    done.add(n);
    if (n.startsWith('b:')) processBelt(byId.get(n));
    else processPress(n.slice(2));
    const m = nodeOf(nodeTarget.get(n));
    if (m && m !== n && !done.has(m)) {
      indeg.set(m, indeg.get(m) - 1);
      if (indeg.get(m) === 0) queue.push(m);
    }
  }
  // узлы в цикле: поток 0, статус loop
  for (const n of inflow.keys()) {
    if (done.has(n)) continue;
    inflow.set(n, zero());
    if (n.startsWith('b:')) {
      const g = byId.get(n);
      processBelt({ ...g, loop: true });
    } else {
      tiles[n.slice(2)] = { rate: 0, status: 'loop', info: { oreIn: 0, capacity: pressRate(omegaOf(n.slice(2))), partsOut: 0 } };
    }
  }

  return {
    tiles,
    belts: belts.map((g) => beltResults.get(g.id)),
    storage: { rates: storageRates, totals: zero() },
    coalIn,
  };
}
