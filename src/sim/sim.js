// Решатель целиком: топология → механика ⇄ потоки (итерация по углю) → события.
// docs/PHYSICS.md §7, TZ-B2 задача 4. Владелец — TZ-B2.
import { emptySim } from '../state.js';
import { coalRate, coalSpeedCap, C } from '../physics.js';
import { defaultParams } from '../components.js';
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
  const p = { ...defaultParams('steam'), ...(tile.params || {}) };
  return coalSpeedCap(p.pBar, p.cutoff, coal);
}

/**
 * Чистое решение текущей сетки (без событий и без накопленных итогов складов).
 * @param {{dt:number, prev:object}|null} [dyn] динамика (TZ-B6): шаг dt от прошлого результата prev;
 *   без неё — установившийся режим (так считают баланс и эталоны).
 * @returns {object} SimResult (ARCHITECTURE §7)
 */
export function solve(state, dyn = null) {
  const graph = buildMechGraph(state);
  const comps = mechComponents(state, graph);
  const belts = buildBelts(state);
  const beltOf = {};
  for (const g of belts) for (const d of g.drives) beltOf[d] = g.tiles.length;
  const oreDepth = (state.level && state.level.oreDepth) || C.ORE_DEPTH_DEFAULT;

  const steams = [];
  const { w, h, tiles: grid } = state.grid;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid[y * w + x];
    if (t && t.type === 'steam') steams.push([`${x},${y}`, t]);
  }

  // модульные станки (TZ-B7): машины статичны по сетке, их средние нагрузки — в решатель валов
  const linGraph = buildLinGraph(state);
  const machinesStatic = findMachines(state, linGraph);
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
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = grid[y * w + x];
    if (!t) continue;
    const k = `${x},${y}`;
    const m = mech.tiles[k];
    const f = flow.tiles[k];
    const r = {
      net: m ? m.net : -1,
      belt: f && f.belt != null ? f.belt : -1,
      omega: m ? m.omega : linOmega(machinesStatic, convOmega, k),
      portOmega: m ? m.portOmega : {},
      torque: m ? m.torque : 0,
      power: m ? m.power : 0,
      flowDirs: m ? m.flowDirs : [],
      status: m ? m.status : (f && f.status) || 'idle',
      rate: f && f.rate != null ? f.rate : 0,
      info: { ...(m ? m.info : {}), ...(f ? f.info : {}) },
      // динамика (TZ-B6): ускорение, приведённая инерция, потери; k и η пути — для машин (TZ-B7)
      alpha: m && m.alpha != null ? m.alpha : 0,
      inertia: m && m.inertia != null ? m.inertia : 0,
      loss: m && m.loss != null ? m.loss : 0,
      k: m ? m.k : undefined,
      eta: m ? m.eta : undefined,
    };
    if (m && m.status === 'ok' && f && f.status) r.status = f.status;
    if (t.type === 'steam') {
      const p = { ...defaultParams('steam'), ...(t.params || {}) };
      r.info.coalNeed = coalRate(r.info.pBoiler || p.pBar, p.cutoff, r.omega);
      // котёл просел ниже клапана — значит, угля меньше, чем пара уходит (TZ-B4)
      if (r.info.pBoiler < 0.95 * p.pBar && (r.status === 'ok' || r.status === 'stalled' || r.status === 'idle')) r.status = 'coal_limited';
      if (!(r.info.coalIn >= 0) || r.info.coalIn === Infinity) r.info.coalIn = flow.coalIn[k] || 0;
    }
    out.tiles[k] = r;
  }
  return out;
}

/** ω штока или головки = ω их преобразователя (для анимации и инспектора). */
function linOmega(machinesStatic, convOmega, k) {
  for (const m of machinesStatic) if (m.kind === 'lin' && m.tiles.includes(k)) return convOmega.get(m.head) || 0;
  return 0;
}

const netId = (n) => n.source || n.tiles[0];
const beltId = (b) => b.exit || b.tiles[0];
const xy = (k) => {
  const [x, y] = k.split(',').map(Number);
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
  for (const [k, r] of Object.entries(next.tiles)) {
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
