// Решатель целиком: топология → механика ⇄ потоки (итерация по углю) → события.
// docs/PHYSICS.md §7, TZ-B2 задача 4. Владелец — TZ-B2.
import { emptySim, parseKey } from '../state.js';
import { coalRate, coalSpeedCap, C } from '../physics.js';
import { defaultParams, tileParams } from '../components.js';
import { buildMechGraph, mechComponents, buildBelts } from './topology.js';
import { solveMech } from './mech.js';
import { solveFlow } from './flow.js';
import { buildLinGraph } from './linear.js';
import { findMachines, machineLoads, evaluateMachines } from './machines.js';
import { ITEMS_ALL } from '../recipes.js';
import { updateLoads } from './stress.js';
import { steamPressures, updateBoilers } from './boiler.js';

const MAX_ITER = 12;
const ITEMS = ITEMS_ALL;

function capOf(tile, coal) {
  if (coal === undefined || coal === Infinity) return Infinity;
  const p = tileParams(tile);
  return coalSpeedCap(p.pBar, p.cutoff, coal);
}

// ── кэш топологии (TZ-A9): граф валов, сети, ленты, машины пересчитываются только при изменении сетки ──
// Подпись сетки — хэш (клетка, тип, поворот, объект параметров, поломка/муфта/заклинивание) за один проход.
const TYPE_ID = new Map();
const PARAM_ID = new WeakMap();
let paramSeq = 1;
let topoCache = null;

function topoSig(state) {
  const { w, h, tiles } = state.grid;
  let a = 2166136261 ^ w;
  let b = 0x9e3779b9 ^ h;
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (!t) continue;
    let ty = TYPE_ID.get(t.type);
    if (ty === undefined) TYPE_ID.set(t.type, (ty = TYPE_ID.size + 1));
    let pid = 0;
    if (t.params) {
      pid = PARAM_ID.get(t.params);
      if (pid === undefined) PARAM_ID.set(t.params, (pid = paramSeq++));
    }
    const v = (ty << 3) ^ (t.rot << 1) ^ (t.broken ? 0x10000 : 0) ^ (t.open > 0 ? 0x20000 : 0) ^ (t.seized ? 0x40000 : 0);
    a = Math.imul(a ^ i, 16777619) ^ v;
    a = Math.imul(a ^ pid, 16777619);
    b = Math.imul(b + v + i * 31 + pid * 131, 2654435761) >>> 0;
  }
  return `${a >>> 0}:${b}:${tiles.length}`;
}

/** Статичная часть решения: зависит только от сетки (с параметрами и поломками), не от времени. */
export function topology(state) {
  const sig = topoSig(state);
  if (topoCache && topoCache.sig === sig && topoCache.grid === state.grid) return topoCache;
  const graph = buildMechGraph(state);
  const comps = mechComponents(state, graph);
  const belts = buildBelts(state);
  const beltOf = {};
  for (const g of belts) for (const d of g.drives) beltOf[d] = g.tiles.length;
  const steams = [];
  const { w, h, tiles: grid } = state.grid;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid[y * w + x];
    if (t && t.type === 'steam') steams.push([`${x},${y}`, t]);
  }
  // модульные станки (TZ-B7): машины статичны по сетке, их средние нагрузки — в решатель валов
  const linGraph = buildLinGraph(state);
  const machinesStatic = findMachines(state, linGraph);
  // клетка линейной машины → её головка (вместо поиска по всем машинам для каждой клетки)
  const linHead = new Map();
  for (const m of machinesStatic) if (m.kind === 'lin') for (const k of m.tiles) if (!linHead.has(k)) linHead.set(k, m.head);
  const keys = new Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) keys[y * w + x] = `${x},${y}`;
  topoCache = { sig, grid: state.grid, graph, comps, belts, beltOf, steams, linGraph, machinesStatic, linHead, keys };
  return topoCache;
}

/**
 * Чистое решение текущей сетки (без событий и без накопленных итогов складов).
 * @param {{dt:number, prev:object}|null} [dyn] динамика (TZ-B6): шаг dt от прошлого результата prev;
 *   без неё — установившийся режим (так считают баланс и эталоны).
 * @returns {object} SimResult (ARCHITECTURE §7)
 */
export function solve(state, dyn = null) {
  const { graph, comps, belts, beltOf, steams, linGraph, machinesStatic, linHead, keys } = topology(state);
  const oreDepth = (state.level && state.level.oreDepth) || C.ORE_DEPTH_DEFAULT;
  const { w, h, tiles: grid } = state.grid;

  // в динамике головка, которой не хватило энергии, пропускает ход и не грузит вал —
  // источник успевает раскрутить маховик, и следующий удар проходит (работа рывками)
  const idle = new Set();
  if (dyn && dyn.prev && dyn.prev.machines) {
    for (const m of dyn.prev.machines) if (m.conv && (m.bottleneck === 'energy' || m.bottleneck === 'force')) idle.add(m.conv);
  }
  let machineLoadMap = machineLoads(machinesStatic, () => 0, idle);

  let coalIn = {};
  const steamP = dyn && steams.length ? steamPressures(state) : undefined; // котлы (TZ-B4)
  let mech;
  let flow;
  let iterations = 0;
  let machines = [];
  for (let it = 1; it <= MAX_ITER; it++) {
    iterations = it;
    mech = solveMech(state, graph, comps, { coalIn, beltOf, oreDepth, dyn, machineLoads: machineLoadMap, steamP });
    // боёк на кривошипе: энергия удара зависит от ω — уточняем нагрузку по найденной скорости
    if (machinesStatic.some((m) => m.headTile.type === 'hammerhead' && m.convTile && m.convTile.type !== 'cam')) {
      for (let fp = 0; fp < 3; fp++) {
        machineLoadMap = machineLoads(machinesStatic, (k) => (mech.tiles[k] ? mech.tiles[k].omega : 0), idle);
        mech = solveMech(state, graph, comps, { coalIn, beltOf, oreDepth, dyn, machineLoads: machineLoadMap, steamP });
      }
    }
    machines = evaluateMachines(machinesStatic, mech.tiles, mech.networks);
    flow = solveFlow(state, belts, (k) => (mech.tiles[k] ? mech.tiles[k].omega : 0), machines);
    if (!steams.length) break;
    // в динамике давление даёт котёл (TZ-B4): приход угля не влияет на валы — вторая итерация ничего не меняет (TZ-A9)
    if (steamP) break;
    const next = {};
    let converged = it > 1;
    for (const [k, t] of steams) {
      next[k] = flow.coalIn[k] || 0;
      const a = capOf(t, coalIn[k]);
      const b = capOf(t, next[k]);
      if (!(Math.abs(a - b) <= 1e-4 * Math.max(Math.abs(a), 1e-9))) converged = false;
    }
    if (converged) break;
    coalIn = next;
  }

  // сборка полного TileResult для каждого тайла
  const out = emptySim();
  out.iterations = iterations;
  out.networks = mech.networks;
  out.belts = flow.belts;
  out.storage.rates = { ...flow.storage.rates };
  out.machines = machines;
  // штоки и головки крутят анимацию с частотой своего преобразователя
  const convOmega = new Map(machines.map((m) => [m.head, m.delivers.omega || 0]));
  for (let i = 0; i < grid.length; i++) {
    const t = grid[i];
    if (!t) continue;
    const k = keys[i];
    const m = mech.tiles[k];
    const f = flow.tiles[k];
    const r = {
      net: m ? m.net : -1,
      belt: f && f.belt != null ? f.belt : -1,
      omega: m ? m.omega : linHead.has(k) ? convOmega.get(linHead.get(k)) || 0 : 0,
      portOmega: m ? m.portOmega : {},
      torque: m ? m.torque : 0,
      power: m ? m.power : 0,
      flowDirs: m ? m.flowDirs : [],
      status: m ? m.status : (f && f.status) || 'idle',
      rate: f && f.rate != null ? f.rate : 0,
      info: m && f ? { ...m.info, ...f.info } : m ? { ...m.info } : f ? { ...f.info } : {},
      // динамика (TZ-B6): ускорение, приведённая инерция, потери; k и η пути — для машин (TZ-B7)
      alpha: m && m.alpha != null ? m.alpha : 0,
      inertia: m && m.inertia != null ? m.inertia : 0,
      loss: m && m.loss != null ? m.loss : 0,
      k: m ? m.k : undefined,
      eta: m ? m.eta : undefined,
    };
    if (m && m.status === 'ok' && f && f.status) r.status = f.status;
    if (t.type === 'steam') {
      const p = tileParams(t);
      r.info.coalNeed = coalRate(r.info.pBoiler || p.pBar, p.cutoff, r.omega);
      // котёл просел ниже клапана — значит, угля меньше, чем пара уходит (TZ-B4)
      if (r.info.pBoiler < 0.95 * p.pBar && (r.status === 'ok' || r.status === 'stalled' || r.status === 'idle')) r.status = 'coal_limited';
      if (!(r.info.coalIn >= 0) || r.info.coalIn === Infinity) r.info.coalIn = flow.coalIn[k] || 0;
    }
    out.tiles[k] = r;
  }
  return out;
}


const netId = (n) => n.source || n.tiles[0];
const beltId = (b) => b.exit || b.tiles[0];
const xy = (k) => {
  const [x, y] = parseKey(k);
  return { x, y };
};

/** События переходов статусов между двумя результатами (ARCHITECTURE §8). */
export function diffEvents(prevSim, nextSim) {
  const events = [];
  const prevNet = new Map((prevSim.networks || []).map((n) => [netId(n), n.status]));
  for (const n of nextSim.networks) {
    const ps = prevNet.get(netId(n));
    const ns = n.status;
    const at = xy(n.source || n.tiles[0]);
    if (ns === 'stalled' && ps !== 'stalled') events.push({ type: 'stalled', ...at });
    if (['stalled', 'jammed', 'conflict'].includes(ps) && (ns === 'ok' || ns === 'coal_limited')) events.push({ type: 'started', ...at });
    if (ns === 'jammed' && ps !== 'jammed') events.push({ type: 'jammed', ...xy(n.tiles[0]) });
    if (ns === 'coal_limited' && ps !== 'coal_limited') events.push({ type: 'coal_limited', ...at });
  }
  const prevBelt = new Map((prevSim.belts || []).map((b) => [beltId(b), b.status]));
  for (const b of nextSim.belts) {
    const id = beltId(b);
    if (b.status === 'overloaded' && prevBelt.get(id) !== 'overloaded') {
      events.push({ type: 'overloaded', beltId: b.id, ...xy(id) });
    }
  }
  return events;
}

/** Пересчитать state.sim, накопить итоги складов, отправить события переходов. */
export function step(state, dt) {
  const prev = state.sim || emptySim();
  const dynamics = !(state.settings && state.settings.dynamics === false);
  const next = solve(state, dynamics ? { dt, prev } : null);
  next.energy = energyLedger(prev, next, dt);
  if (dynamics) updateBoilers(state, next, dt); // котлы паровых машин (TZ-B4)
  updateLoads(state, next, prev, dt); // нагрузка, нагрев, поломки (TZ-B8)
  for (const it of ITEMS) {
    next.storage.totals[it] = (prev.storage.totals[it] || 0) + next.storage.rates[it] * dt;
  }
  for (const k in next.tiles) {
    const r = next.tiles[k];
    if (!r.info.rates) continue;
    const before = prev.tiles[k] && prev.tiles[k].info && prev.tiles[k].info.totals;
    r.info.totals = {};
    for (const it of ITEMS) r.info.totals[it] = ((before && before[it]) || 0) + r.info.rates[it] * dt;
  }
  for (const e of diffEvents(prev, next)) state.events.push(e);
  state.sim = next;
}

/**
 * Учёт энергии (TZ-B6 §8): накопленные Дж с начала уровня и мгновенные Вт.
 * src = ΔE_kin + useful + loss (кинетическая энергия сетей начинается с нуля).
 */
function energyLedger(prev, next, dt) {
  const E = prev.energy || { src: 0, useful: 0, loss: 0, kin: 0, pot: 0 };
  let src = 0;
  let useful = 0;
  let loss = 0;
  let kin = 0;
  for (const n of next.networks || []) {
    if (n.energy) {
      src += n.energy.src;
      useful += n.energy.useful;
      loss += n.energy.loss;
    }
    if (n.J > 0 && n.omega > 0) kin += 0.5 * n.J * n.omega * n.omega;
  }
  const P = (x) => (dt > 0 ? x / dt : 0);
  return {
    src: E.src + src, useful: E.useful + useful, loss: E.loss + loss, kin, pot: 0,
    P_src: P(src), P_useful: P(useful), P_loss: P(loss),
  };
}
