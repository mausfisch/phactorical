// Рабочие точки сетей валов (docs/PHYSICS.md §3–4, TZ-B2 задача 2). Владелец — TZ-B2.
import {
  C, crankSource, operatingPoint, reflectedTorque, hoistTorque, beltTorque, waterWheelChar, windmillChar,
} from '../physics.js';
import { WATER_WHEEL } from '../materials.js';
import { COMPONENTS, mechPorts, defaultParams, tileParams } from '../components.js';
import { getTile, parseKey } from '../state.js';
import { steamSource } from './steam.js';
import { tileInertia, bearingFriction, stepSourced, stepCoast } from './dynamics.js';
import { upgradedEta, wheelFactor, windCp } from '../upgrades.js';

const tileAt = (state, k) => {
  const [x, y] = parseKey(k);
  return getTile(state, x, y);
};

const paramsOf = (tile) => tileParams(tile);

/** КПД прохождения мощности через тайл (источник и станки — 1). */
function etaOf(tile) {
  const def = COMPONENTS[tile.type];
  const name = def && def.mech && def.mech.eta;
  // перегретая деталь (T > 90 °C, TZ-B8): смазка теряет свойства, трение ×1,5 — потери растут
  const eta = name ? upgradedEta(tile, C[name]) : 1; // подшипники качения (TZ-A13)
  return tile.hot ? 1 - (1 - eta) * 1.5 - 0.02 : eta;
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
    // характеристика из импульса струи (TZ-B6 §5): M₀ = ρQvr, ω₀ = v/r
    const ww = waterWheelChar(WATER_WHEEL.Q, WATER_WHEEL.v, WATER_WHEEL.r);
    const M0 = ww.M0 * wheelFactor(tile); // ковши (13.12)
    const w0 = ww.w0;
    return { M0, w0, wCap: Infinity, info: { M0, w0, Q: WATER_WHEEL.Q, v: WATER_WHEEL.v, r: WATER_WHEEL.r } };
  }
  if (tile.type === 'windmill') {
    const cp = windCp(tile); // профильные лопасти (13.12)
    const { M0, w0, Pmax } = cp ? windmillChar(p.R, undefined, undefined, cp) : windmillChar(p.R);
    return { M0, w0, wCap: Infinity, info: { M0, w0, Pmax, R: p.R, v: C.WIND_V } };
  }
  if (tile.type === 'steam') {
    const coal = ctx && ctx.coalIn && k in ctx.coalIn ? ctx.coalIn[k] : Infinity;
    const s = steamSource(tile, coal, ctx && ctx.steamP ? ctx.steamP[k] : undefined);
    return { ...s, info: { ...s.info, M0: s.M0, w0: s.w0, wCap: s.wCap } };
  }
  return { M0: 0, w0: 1, wCap: Infinity, info: {} };
}

/**
 * Постоянный момент сопротивления потребителя, Н·м (передачи — 0).
 * @param {object} ctx { beltOf: { [driveKey]: число тайлов группы ленты } }
 */
export function loadTorque(tile, ctx, k) {
  if (tile.seized) return 1e12; // заклинило (TZ-B8): сеть встаёт
  if (ctx && ctx.machineLoads && k in ctx.machineLoads) return ctx.machineLoads[k]; // модули станков (TZ-B7)
  const p = paramsOf(tile);
  switch (tile.type) {
    case 'hoist': return hoistTorque(p.m, p.r);
    case 'drill': return C.M_DRILL;
    case 'press': return C.M_PRESS;
    case 'brake': return p.M; // тормоз Прони: момент колодок задан
    case 'generator': return p.M; // генератор (TZ-B9): момент нагрузки задан, лишнее — в реостат
    case 'smelter': return C.M_SMELTER;
    case 'rollmill': return C.M_ROLLMILL;
    case 'wiredraw': return C.M_WIREDRAW;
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
    if (comp.sources.length === 0) {
      if (!(ctx && ctx.dyn && coast(state, graph, comp, ctx, net, tiles))) fail('no_source');
      continue;
    }
    if (comp.sources.length > 1) { fail('conflict'); continue; }

    // BFS от источника: k — ω тайла / ω источника, eta — КПД пути до тайла
    const src = comp.sources[0];
    const { kOf, etaPath, parent, order, jammed } = bfsFrom(state, graph, src);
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
    let omega = Math.min(wChar, ch.wCap);
    net.M0 = ch.M0; net.w0 = ch.w0; net.wCap = ch.wCap; net.Mref = Mref;
    net.status = wChar === 0 ? 'stalled' : ch.wCap < wChar ? 'coal_limited' : 'ok';
    // динамика (TZ-B6): приведённая инерция, трение покоя, точный шаг ОДУ
    const { J, Ms } = reduced(state, order, kOf, etaPath, ctx);
    net.J = J;
    net.Msrc = ch.M0 > 0 && ch.w0 > 0 ? ch.M0 * (1 - omega / ch.w0) : 0;
    net.Mfric = 0;
    net.alpha = 0;
    // заклинившая деталь (TZ-B8) запирает сеть: ω = 0 сразу, валы держат момент трогания источника
    const locked = order.some((k) => tileAt(state, k).seized);
    if (locked) {
      omega = 0;
      net.status = 'stalled';
      net.energy = ctx && ctx.dyn ? { src: 0, useful: 0, loss: 0.5 * J * prevOmegaOf(ctx, [src], new Map([[src, 1]])) ** 2 } : undefined;
    } else if (ctx && ctx.dyn) {
      const prevW = prevOmegaOf(ctx, [src], new Map([[src, 1]]));
      const w0 = coupled(ctx, src, prevW, J, net);
      const st = stepSourced({ w: w0, M0: ch.M0, w0: ch.w0, Mref, J, Ms, wCap: ch.wCap }, ctx.dyn.dt);
      omega = st.w;
      net.alpha = st.alpha;
      net.Msrc = ch.M0 > 0 && ch.w0 > 0 ? ch.M0 * (1 - omega / ch.w0) : 0;
      if (st.stuck) net.status = 'stalled';
      const u = Mref > 0 ? deliveredTorque(loads, kOf) / Mref : 0;
      net.energy = { src: st.Psrc * ctx.dyn.dt, useful: st.Pout * u * ctx.dyn.dt, loss: st.Pout * (1 - u) * ctx.dyn.dt + (net.couplingLoss || 0) };
    }
    net.omega = omega;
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
        alpha: kOf.get(k) * (net.alpha || 0),
        k: kOf.get(k),
        eta: etaPath.get(k),
        inertia: tileInertia(t, (ctx && ctx.beltOf && ctx.beltOf[k]) || 0),
        loss: k === src || L > 0 ? 0 : P * (1 - etaOf(t)),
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

/** BFS по сети от тайла src: k (ω тайла / ω src), η пути, родители, порядок, заклинивание. */
function bfsFrom(state, graph, src) {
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
  return { kOf, etaPath, parent, order, jammed };
}

/** Приведённые к опорному тайлу инерция J = Σ Jᵢ·kᵢ²/ηᵢ и трение покоя/скольжения. */
function reduced(state, order, kOf, etaPath, ctx) {
  let J = 0;
  let Ms = 0;
  let Mk = 0;
  for (const k of order) {
    const t = tileAt(state, k);
    const kk = kOf.get(k);
    const e = etaPath.get(k);
    J += (tileInertia(t, (ctx && ctx.beltOf && ctx.beltOf[k]) || 0) * kk * kk) / e;
    const f = bearingFriction(t);
    Ms += (f.Ms * kk) / e;
    Mk += (f.Mk * kk) / e;
  }
  return { J, Ms, Mk };
}

/** Скорость опорного тайла в прошлом тике (по любому тайлу сети с известной ω). */
function prevOmegaOf(ctx, keys, kOf) {
  const prev = ctx.dyn.prev && ctx.dyn.prev.tiles;
  if (!prev) return 0;
  for (const k of keys) {
    const r = prev[k];
    const kk = kOf.get(k);
    if (r && Number.isFinite(r.omega) && kk > 0) return Math.max(0, r.omega / kk);
  }
  return 0;
}

/**
 * Изменилась сеть (присоединили или отняли детали): при росте J сохраняется момент
 * импульса (J₁ω₁ = J₂ω₂, энергия удара уходит в потери), при уменьшении — ω та же,
 * кинетическая энергия отнятых деталей уходит вместе с ними (тоже в потери учёта).
 */
function coupled(ctx, key, w, J, net) {
  net.couplingLoss = 0;
  const prevNets = (ctx.dyn.prev && ctx.dyn.prev.networks) || [];
  const pn = prevNets.find((n) => n.source === key || (n.tiles && n.tiles[0] === key));
  const Jp = pn && pn.J;
  if (!(Jp > 0) || !(J > 0) || Math.abs(Jp - J) <= 1e-9 * J) return w;
  if (J > Jp) {
    const w2 = (w * Jp) / J;
    net.couplingLoss = 0.5 * Jp * w * w - 0.5 * J * w2 * w2;
    return w2;
  }
  net.couplingLoss = 0.5 * (Jp - J) * w * w;
  return w;
}

/** Σ Lᵢ·kᵢ — момент, который действительно доходит до нагрузок (без потерь η). */
function deliveredTorque(loads, kOf) {
  let s = 0;
  for (const [k, L] of loads) s += L * kOf.get(k);
  return s;
}

/** Выбег сети без источника (TZ-B6 §3): трение и нагрузки тормозят, J держит. true — сеть ещё крутится. */
function coast(state, graph, comp, ctx, net, tiles) {
  const ref = comp.tiles[0];
  const { kOf, etaPath, order, jammed } = bfsFrom(state, graph, ref);
  if (jammed) return false;
  const wPrev = prevOmegaOf(ctx, order, kOf);
  if (!(wPrev > 0)) return false;
  const loads = new Map();
  let Mref = 0;
  for (const k of order) {
    const L = loadTorque(tileAt(state, k), ctx, k);
    if (L > 0) {
      loads.set(k, L);
      Mref += reflectedTorque(L, kOf.get(k), etaPath.get(k));
    }
  }
  const { J, Mk } = reduced(state, order, kOf, etaPath, ctx);
  const w0 = coupled(ctx, ref, wPrev, J, net);
  const st = stepCoast({ w: w0, J, Mref, Mk }, ctx.dyn.dt);
  net.status = 'no_source';
  net.J = J;
  net.Mref = Mref;
  net.Mfric = Mk;
  net.omega = st.w;
  net.alpha = st.alpha;
  const M = Mref + Mk;
  const u = M > 0 ? deliveredTorque(loads, kOf) / M : 0;
  net.energy = { src: 0, useful: st.Pout * u * ctx.dyn.dt, loss: st.Pout * (1 - u) * ctx.dyn.dt + (net.couplingLoss || 0) };
  for (const k of order) {
    const t = tileAt(state, k);
    const w = kOf.get(k) * st.w;
    const portOmega = {};
    for (const p of mechPorts(t)) portOmega[p.dir] = w * p.g;
    const p = paramsOf(t);
    const L = loads.get(k) || 0;
    const r = { net: net.id, omega: w, portOmega, torque: L, power: L * w, flowDirs: [], status: 'no_source', info: {}, alpha: kOf.get(k) * st.alpha, inertia: tileInertia(t), loss: 0 };
    if (t.type === 'hoist') r.info = { M: L, h: (ctx && ctx.oreDepth) || C.ORE_DEPTH_DEFAULT, v: w * p.r };
    tiles[k] = r;
  }
  return true;
}
