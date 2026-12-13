// Физика меняет детали (TZ-B8): нагрузка, нагрев, колебания, усталость, поломки, ремонт.
import { parseKey } from '../state.js';
// Владелец — TZ-B8. Формулы — physics.js и docs/PHYSICS.md §16.
import {
  C, shaftTau, shaftTwist, lewisStress, hoopStress, shaftCriticalSpeed, resonanceAmp, thermalStep, minerDamage, beltSag,
} from '../physics.js';
import { MATERIALS, GEOM } from '../materials.js';
import { defaultParams, tileParams } from '../components.js';
import { tileMass } from './dynamics.js';
import { boilerPressure, BOILER } from './boiler.js';
import { hasMod, finsFactor } from '../upgrades.js';

const STEEL = MATERIALS.steel;
const IRON = MATERIALS.cast_iron;
const ALLOY = MATERIALS.alloy_steel; // улучшение «Сталь 40Х» (TZ-A13)
const SHAFT_D = GEOM.shaft.parts[0].d;
const L_TILE = C.TILE_M;
const GEAR = { m: 0.01, b: 0.1, Y: 0.3 }; // модуль 10 мм, ширина венца 100 мм, коэффициент Льюиса
const CLUTCH_OPEN = 1; // с — муфта разомкнута после сброса
const BELT_T0 = 200; // предварительное натяжение ленты, Н
const BEVEL_Z = 40; // конические колёса углового редуктора и тройника: z = 40 (d = 0,4 м)
const T_AMB = 293.15;
const T_WARN = 363.15; // 90 °C — смазка теряет свойства, трение растёт
const T_SEIZE = 473.15; // 200 °C — заклинивание
const H_CONV = 10; // свободная конвекция, Вт/(м²·К)
const ZETA = 0.05;
const ECC = 0.0005; // дисбаланс 0,5 мм
const DELAY = 0.3; // с выше предела до поломки
const TWIST_VIS = 40; // во сколько раз утрирована видимая закрутка

const SHAFTLIKE = new Set(['shaft', 'bridge', 'tee', 'flywheel', 'bevel']);
const GEARED = new Set(['gearbox', 'bevel', 'tee']);

const params = (t) => tileParams(t);

/** Режим хрупкости: settings → уровень → песочница real, главы warn. */
export function fragility(state) {
  if (state.settings && state.settings.fragility) return state.settings.fragility;
  const lv = state.level;
  if (lv && lv.fragility) return lv.fragility;
  return lv && lv.sandbox ? 'real' : 'warn';
}

const OK0 = { state: 'ok', over: 0 };

/** Состояние по коэффициенту использования u и задержке над пределом. */
export function nextLoadState(prev, u, dt, mode) {
  const over = u >= 1 ? (prev.over || 0) + dt : 0;
  let state = u < 0.7 ? 'ok' : u < 0.9 ? 'strain' : 'critical';
  if (u >= 1 && over > DELAY && mode === 'real') state = 'broken';
  return { state, over };
}

/** Момент в детали: по потоку мощности, а при остановке — момент трогания источника, приведённый к ней. */
function torqueIn(res, net) {
  if (res.omega > 1e-9) return Math.abs(res.power / res.omega);
  if (net && net.status === 'stalled' && net.M0 > 0 && res.k > 0) return (net.M0 * (res.eta || 1)) / res.k;
  return Math.abs(res.torque || 0);
}

/** Масса и тепловые постоянные по типу детали (GEOM зависит только от типа) — считаются один раз. */
const TYPE_CACHE = new Map();
function typeConst(type) {
  let c = TYPE_CACHE.get(type);
  if (!c) {
    const m = tileMass({ type });
    const area = SHAFTLIKE.has(type) && type !== 'flywheel' ? Math.PI * SHAFT_D * L_TILE : GEARED.has(type) ? 0.3 : 0.6;
    c = { m, cp: GEARED.has(type) ? IRON.cp : STEEL.cp, hA: H_CONV * area };
    TYPE_CACHE.set(type, c);
  }
  return c;
}

/** Тепловая масса и теплоотдача детали: C = m·c_p, hA = h·A. */
function thermalOf(tile, extraM) {
  const c = typeConst(tile.type);
  return { C: Math.max(1, c.m + extraM) * c.cp, hA: c.hA * finsFactor(tile) };
}

/** Нагрузка одной детали за шаг (без переходов состояний). */
function measure(tile, res, net, prevLoad, dt) {
  const out = { u: 0, limit: '', twist: 0, tau: 0, sigma: 0, vib: 0 };
  const M = torqueIn(res, net);
  const w = Math.abs(res.omega || 0);
  const alloy = hasMod(tile, 'alloy');
  if (SHAFTLIKE.has(tile.type)) {
    out.tau = shaftTau(M, SHAFT_D);
    out.tauY = alloy ? ALLOY.tauY : STEEL.tauY;
    out.u = out.tau / out.tauY;
    out.limit = 'tau';
    out.twist = shaftTwist(M, L_TILE, SHAFT_D, STEEL.G) * TWIST_VIS;
  }
  if (GEARED.has(tile.type)) {
    const p = params(tile);
    const z = tile.type === 'gearbox' ? Math.min(p.z1, p.z2) : BEVEL_Z;
    const Min = tile.type === 'gearbox' && res.info && Number.isFinite(res.info.MIn) && res.omega > 0 ? res.info.MIn : M;
    const zIn = tile.type === 'gearbox' ? p.z1 : BEVEL_Z;
    const Ft = (2 * Min) / (GEAR.m * zIn); // окружная сила в зацеплении
    out.sigma = lewisStress(Ft, GEAR.b, GEAR.m, GEAR.Y);
    out.sigmaY = alloy ? ALLOY.sigmaY : IRON.sigmaY;
    const u = out.sigma / out.sigmaY;
    if (u > out.u) { out.u = u; out.limit = 'sigma'; }
    out.z = z;
  }
  if (tile.type === 'flywheel') {
    const p = params(tile);
    const s = hoopStress(IRON.rho, w, p.r);
    const u = s / IRON.sigmaY;
    if (u > out.u) { out.u = u; out.limit = 'hoop'; out.sigma = s; out.sigmaY = IRON.sigmaY; }
  }
  // провис конвейерной ленты: натяжение = предварительное + тяговое M/r
  if (tile.type === 'beltdrive') {
    const T = BELT_T0 + Math.abs(M) / C.R_ROLLER;
    out.sag = beltSag(C.M_LIN_BELT * C.G, C.TILE_M, T);
  }
  // колебания вала у критической скорости и усталость от изгиба
  let D = (prevLoad && prevLoad.D) || 0;
  const extraM = tile.type === 'flywheel' ? params(tile).m : 0;
  if (SHAFTLIKE.has(tile.type) && w > 0) {
    const m = typeConst(tile.type).m + extraM;
    const I = (Math.PI * SHAFT_D ** 4) / 64;
    const k = (48 * STEEL.E * I) / L_TILE ** 3;
    const wc = shaftCriticalSpeed(STEEL.E, SHAFT_D, L_TILE, m);
    const A = resonanceAmp(m * ECC * w * w, k, w, wc, ZETA);
    out.wc = wc;
    out.vib = Math.min(0.08, (A / 0.005) * 0.03);
    const sigmaA = (k * A * L_TILE * (SHAFT_D / 2)) / (4 * I);
    D += minerDamage(sigmaA, STEEL.sigmaF, (w / (2 * Math.PI)) * dt);
  }
  out.D = D;
  out.crack = Math.max(0, Math.min(1, (D - 0.5) * 2));
  // нагрев от потерь в детали
  const { C: Cth, hA } = thermalOf(tile, extraM);
  const T0 = prevLoad && Number.isFinite(prevLoad.T) ? prevLoad.T : T_AMB;
  out.T = thermalStep(T0, Math.max(0, res.loss || 0), Cth, hA, T_AMB, dt);
  out.heat = Math.max(0, Math.min(1, (out.T - T_AMB) / (T_SEIZE - T_AMB)));
  return out;
}

/** Починить деталь: 3 с игрового времени. */
export function repairTile(state, k) {
  const [x, y] = parseKey(k);
  const t = state.grid.tiles[y * state.grid.w + x];
  if (!t || !(t.broken || t.seized || t.cracked)) return false;
  t.repairT = 3;
  return true;
}

/**
 * Нагрузки всех деталей за шаг dt: пишет TileResult.load, флаги tile.broken / seized / hot,
 * события overload, critical, overheat, break, burst, seize, repair.
 */
export function updateLoads(state, next, prev, dt) {
  const mode = fragility(state);
  const nets = new Map((next.networks || []).map((n) => [n.id, n]));
  const { w, h, tiles } = state.grid;
  const ev = (type, x, y, extra = {}) => state.events.push({ type, x, y, ...extra });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tile = tiles[y * w + x];
      if (!tile) continue;
      const k = x + ',' + y;
      // разомкнутая муфта сама замыкается через CLUTCH_OPEN секунд
      if (tile.open > 0) {
        tile.open -= dt;
        if (tile.open <= 0) delete tile.open;
      }
      const res = next.tiles[k];
      if (!res) continue;
      const pl = prev && prev.tiles && prev.tiles[k] && prev.tiles[k].load;
      // ремонт идёт по таймеру
      if (tile.repairT > 0) {
        tile.repairT -= dt;
        if (tile.repairT <= 0) {
          delete tile.repairT;
          delete tile.broken;
          delete tile.seized;
          delete tile.cracked;
          delete tile.hot;
          ev('repair', x, y, { tileType: tile.type });
          res.load = { u: 0, state: 'ok', over: 0, T: T_AMB, D: 0, heat: 0, crack: 0, twist: 0, vib: 0 };
          continue;
        }
      }
      if (tile.broken || tile.seized) {
        res.load = { ...(pl || {}), state: 'broken', broken: true, vib: 0, twist: 0, reason: tile.broken ? tile.broken.reason : 'seize' };
        if (tile.repairT > 0) res.load.repair = tile.repairT;
        continue;
      }
      if (tile.type === 'clutch') {
        const M = torqueIn(res, nets.get(res.net));
        const Ms = params(tile).Mslip;
        if (M > Ms && !(tile.open > 0)) {
          tile.open = CLUTCH_OPEN;
          ev('slip', x, y, { tileType: tile.type, M });
        }
        res.load = { u: M / Ms, limit: 'slip', state: M > Ms ? 'critical' : M / Ms > 0.7 ? 'strain' : 'ok', M, Ms, open: tile.open || 0, T: T_AMB, twist: 0, vib: 0, heat: 0, crack: 0, D: 0, broken: false };
        continue;
      }
      // котёл (TZ-B4): обечайка держит σ = p·r/(t·φ); выше предела — взрыв
      if (tile.type === 'steam') {
        const p = boilerPressure(tile);
        const sigma = (p * BOILER.r) / (BOILER.t * BOILER.phi);
        const u = sigma / BOILER.sigmaY;
        const st = nextLoadState(pl || OK0, u, dt, mode);
        const was = (pl && pl.state) || 'ok';
        if (was === 'ok' && st.state !== 'ok') ev('overload', x, y, { tileType: tile.type });
        if (was !== 'critical' && st.state === 'critical') ev('critical', x, y, { tileType: tile.type });
        res.load = { u, limit: 'p', sigma, sigmaY: BOILER.sigmaY, p, pBurst: BOILER.pBurst, state: st.state, over: st.over, T: T_AMB, twist: 0, vib: 0, heat: 0, crack: 0, D: 0, broken: false };
        if (st.state === 'broken') {
          tile.broken = { reason: 'p' };
          res.load.broken = true;
          ev('explode', x, y, { tileType: tile.type, p });
        }
        continue;
      }
      if (!SHAFTLIKE.has(tile.type) && !GEARED.has(tile.type) && !(res.loss > 0) && !(pl && pl.T > T_AMB + 0.5)) continue;
      const m = measure(tile, res, nets.get(res.net), pl, dt);
      const st = nextLoadState(pl || OK0, m.u, dt, mode);
      const load = m; // без копий: measure каждый шаг отдаёт новый объект
      load.state = st.state;
      load.over = st.over;
      load.broken = false;
      const was = (pl && pl.state) || 'ok';
      if (was === 'ok' && st.state !== 'ok') ev('overload', x, y, { tileType: tile.type });
      if (was !== 'critical' && st.state === 'critical') ev('critical', x, y, { tileType: tile.type });
      // нагрев: смазка → трение растёт (КПД ниже), выше 200 °C — заклинивание
      tile.hot = m.T > T_WARN || undefined;
      if (m.T > T_WARN && !(pl && pl.T > T_WARN)) ev('overheat', x, y, { tileType: tile.type, T: m.T });
      if (mode === 'real' && m.T > T_SEIZE) {
        tile.seized = true;
        load.state = 'broken';
        load.broken = true;
        ev('seize', x, y, { tileType: tile.type });
      }
      // усталость: трещина видна с D ≥ 0,5, поломка при D ≥ 1
      if (m.D >= 0.5) tile.cracked = true;
      if (mode === 'real' && (st.state === 'broken' || m.D >= 1)) {
        tile.broken = { reason: m.D >= 1 ? 'fatigue' : m.limit };
        load.state = 'broken';
        load.broken = true;
        ev(m.limit === 'hoop' ? 'burst' : 'break', x, y, { tileType: tile.type, reason: tile.broken.reason });
      }
      res.load = load;
    }
  }
}

export const LIMITS = { T_AMB, T_WARN, T_SEIZE, DELAY, TWIST_VIS };
