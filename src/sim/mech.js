// Рабочие точки сетей валов (docs/PHYSICS.md §3–4, TZ-B2 задача 2). Владелец — TZ-B2.
import {
  C, crankSource, operatingPoint, reflectedTorque, hoistTorque, beltTorque,
} from '../physics.js';
import { COMPONENTS, mechPorts, defaultParams } from '../components.js';
import { getTile } from '../state.js';
import { steamSource } from './steam.js';

const tileAt = (state, k) => {
  const [x, y] = k.split(',').map(Number);
  return getTile(state, x, y);
};

const paramsOf = (tile) => ({ ...defaultParams(tile.type), ...(tile.params || {}) });

/** КПД прохождения мощности через тайл (источник и станки — 1). */
function etaOf(tile) {
  const def = COMPONENTS[tile.type];
  const name = def && def.mech && def.mech.eta;
  return name ? C[name] : 1;
}

/**
 * Характеристика источника { M0, w0, wCap, info }.
 * @param {object} ctx { coalIn: { [key]: кг/с } } — для паровой машины (нет ключа → без ограничения)
 */
export function sourceChar(tile, ctx, k) {
  const p = paramsOf(tile);
  if (tile.type === 'crank') {
    const { M0, w0 } = crankSource(p.R, p.alphaDeg);
    const a = (p.alphaDeg * Math.PI) / 180;
    const F = C.F_WORKER;
    return { M0, w0, wCap: Infinity, info: { M0, w0, F, R: p.R, alphaDeg: p.alphaDeg, Fperp: F * Math.sin(a), Fpar: F * Math.cos(a) } };
  }
  if (tile.type === 'waterwheel') {
    return { M0: C.WW_M0, w0: C.WW_W0, wCap: Infinity, info: { M0: C.WW_M0, w0: C.WW_W0 } };
  }
  if (tile.type === 'steam') {
    const coal = ctx && ctx.coalIn && k in ctx.coalIn ? ctx.coalIn[k] : Infinity;
    const s = steamSource(tile, coal);
    return { ...s, info: { ...s.info, M0: s.M0, w0: s.w0, wCap: s.wCap } };
  }
  return { M0: 0, w0: 1, wCap: Infinity, info: {} };
}

/**
 * Постоянный момент сопротивления потребителя, Н·м (передачи — 0).
 * @param {object} ctx { beltOf: { [driveKey]: число тайлов группы ленты } }
 */
export function loadTorque(tile, ctx, k) {
  const p = paramsOf(tile);
  switch (tile.type) {
    case 'hoist': return hoistTorque(p.m, p.r);
    case 'drill': return C.M_DRILL;
    case 'press': return C.M_PRESS;
    case 'beltdrive': {
      const g = ctx && ctx.beltOf ? ctx.beltOf[k] : null;
      const n = typeof g === 'number' ? g : g && g.tiles ? g.tiles.length : 1;
      return beltTorque(n);
    }
    default: return 0;
  }
}

function emptyResult(net, status) {
  return { net, omega: 0, portOmega: {}, torque: 0, power: 0, flowDirs: [], status, info: {} };
}

/**
 * Решает все сети валов.
 * @returns {{networks: object[], tiles: Object<string, object>}} частичные TileResult (механика)
 */
export function solveMech(state, graph, comps, ctx) {
  const networks = [];
  const tiles = {};
  const oreDepth = (ctx && ctx.oreDepth) || C.ORE_DEPTH_DEFAULT;

  for (const comp of comps) {
    const id = comp.id;
    const net = {
      id, source: comp.sources.length === 1 ? comp.sources[0] : null, status: 'ok',
      M0: 0, w0: 0, wCap: Infinity, Mref: 0, omega: 0, Psource: 0, Pdelivered: 0, tiles: comp.tiles,
    };
    networks.push(net);

    const fail = (status) => {
      net.status = status;
      for (const k of comp.tiles) {
        const r = emptyResult(id, status);
        const t = tileAt(state, k);
        if (comp.sources.includes(k)) r.info = sourceChar(t, ctx, k).info;
        tiles[k] = r;
      }
    };
    if (comp.sources.length === 0) { fail('no_source'); continue; }
    if (comp.sources.length > 1) { fail('conflict'); continue; }

    // BFS от источника: k — ω тайла / ω источника, eta — КПД пути до тайла
    const src = comp.sources[0];
    const kOf = new Map([[src, 1]]);
    const etaPath = new Map([[src, 1]]);
    const parent = new Map();
    const order = [src];
    let jammed = false;
    for (let qi = 0; qi < order.length; qi++) {
      const u = order[qi];
      const tu = tileAt(state, u);
      const etaU = u === src ? 1 : etaOf(tu);
      for (const e of graph.adj.get(u) || []) {
        const kv = (kOf.get(u) * e.gOut) / e.gIn;
        if (!kOf.has(e.to)) {
          kOf.set(e.to, kv);
          etaPath.set(e.to, etaPath.get(u) * etaU);
          parent.set(e.to, { from: u, dirOut: e.dirOut });
          order.push(e.to);
        } else if (Math.abs(kv - kOf.get(e.to)) > 1e-6 * Math.max(kOf.get(e.to), 1e-9)) {
          jammed = true;
        }
      }
    }
    if (jammed) { fail('jammed'); continue; }

    // Приведённая нагрузка и рабочая точка
    const loads = new Map();
    let Mref = 0;
    for (const k of order) {
      if (k === src) continue;
      const L = loadTorque(tileAt(state, k), ctx, k);
      if (L > 0) {
        loads.set(k, L);
        Mref += reflectedTorque(L, kOf.get(k), etaPath.get(k));
      }
    }
    const ch = sourceChar(tileAt(state, src), ctx, src);
    const wChar = operatingPoint(ch.M0, ch.w0, Mref);
    const omega = Math.min(wChar, ch.wCap);
    net.M0 = ch.M0; net.w0 = ch.w0; net.wCap = ch.wCap; net.Mref = Mref; net.omega = omega;
    net.status = wChar === 0 ? 'stalled' : ch.wCap < wChar ? 'coal_limited' : 'ok';
    net.Psource = Mref * omega;

    // Мощность через тайлы: каждая нагрузка добавляет P·η(тайла)/η(нагрузки) всем предкам
    const through = new Map();
    let delivered = 0;
    for (const [k, L] of loads) {
      const P = L * kOf.get(k) * omega;
      delivered += P;
      through.set(k, (through.get(k) || 0) + P);
      let cur = parent.get(k);
      while (cur) {
        const a = cur.from;
        through.set(a, (through.get(a) || 0) + (P * etaPath.get(a)) / etaPath.get(k));
        cur = parent.get(a);
      }
    }
    net.Pdelivered = delivered;

    for (const k of order) {
      const t = tileAt(state, k);
      const w = kOf.get(k) * omega;
      const portOmega = {};
      for (const p of mechPorts(t)) portOmega[p.dir] = w * p.g;
      const P = k === src ? net.Psource : through.get(k) || 0;
      const L = loads.get(k) || 0;
      const r = {
        net: id,
        omega: w,
        portOmega,
        torque: k === src ? Mref : L > 0 ? L : w > 0 ? P / w : 0,
        power: P,
        flowDirs: [],
        status: net.status,
        info: {},
      };
      const p = paramsOf(t);
      if (k === src) r.info = ch.info;
      else if (t.type === 'hoist') r.info = { M: L, h: oreDepth, v: w * p.r };
      else if (t.type === 'drill' || t.type === 'press') r.info = { M: L };
      else if (t.type === 'gearbox') {
        const wOut = w * (p.z1 / p.z2);
        r.info = { wIn: w, wOut, MIn: w > 0 ? P / w : 0, MOut: wOut > 0 ? (P * C.ETA_GEAR) / wOut : 0 };
      }
      tiles[k] = r;
    }
    // направления потока мощности: к детям BFS, через которых идёт мощность
    for (const k of order) {
      const pr = parent.get(k);
      if (pr && (through.get(k) || 0) > 0) tiles[pr.from].flowDirs.push(pr.dirOut);
    }
  }
  return { networks, tiles };
}
