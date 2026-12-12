// Динамика сетей валов (TZ-B6 §2–4, §8). Владелец — TZ-B6.
// Уравнение сети: J_red·dω/dt = M_ист(ω) − M_ref − M_тр. Источник линейный, нагрузки
// постоянны, поэтому ОДУ линейно и решается точно: ω(t) = ω_уст + (ω₀ − ω_уст)·e^(−t/τ).
import { GEOM, MATERIALS, FRICTION, R_JOURNAL } from '../materials.js';
import { inertiaDisc, inertiaRing, rodMass, C } from '../physics.js';
import { defaultParams } from '../components.js';

const MU_S = FRICTION.steel_steel_oiled.muS;
const MU_K = FRICTION.steel_steel_oiled.muK;

function partMass(p) {
  if (p.kind === 'ring') return p.m;
  const rho = MATERIALS[p.mat].rho;
  if (p.kind === 'rod') return rodMass(p.d, p.L, rho);
  return rho * Math.PI * p.r * p.r * p.t;
}

function partJ(p) {
  const m = partMass(p);
  if (p.kind === 'ring') return inertiaRing(m, p.r);
  if (p.kind === 'rod') return inertiaDisc(m, p.d / 2);
  return inertiaDisc(m, p.r);
}

/**
 * Момент инерции детали, приведённый к ω тайла [кг·м²]. Бадья подъёмника приводится к
 * барабану: J = m·r²; лента — к ведущему ролику: J = m_ленты·r² (beltTiles — длина ленты).
 */
export function tileInertia(tile, beltTiles = 0) {
  const g = GEOM[tile.type];
  if (!g) return 0;
  const p = { ...defaultParams(tile.type), ...(tile.params || {}) };
  let J = 0;
  for (const part of g.parts) {
    let j = partJ(part);
    if (part.out && tile.type === 'gearbox') j *= (p.z1 / p.z2) ** 2; // выходная шестерня вращается с ω·z₁/z₂
    J += j;
  }
  if (g.load === 'bucket') J += p.m * p.r * p.r;
  if (g.load === 'flywheel') J += p.m * p.r * p.r; // обод маховика
  if (g.load === 'belt') J += C.M_LIN_BELT * C.TILE_M * beltTiles * C.R_ROLLER * C.R_ROLLER;
  return J;
}

/** Масса вращающихся частей детали [кг] — нагрузка на подшипники. */
export function tileMass(tile) {
  const g = GEOM[tile.type];
  return g ? g.parts.reduce((s, p) => s + partMass(p), 0) : 0;
}

/** Трение в опорах детали, приведённое к ней: покоя и скольжения [Н·м]. M = μ·m·g·r_цапфы. */
export function bearingFriction(tile) {
  const N = tileMass(tile) * C.G;
  return { Ms: MU_S * N * R_JOURNAL, Mk: MU_K * N * R_JOURNAL };
}

/**
 * Шаг сети с источником на время dt (точное решение линейного ОДУ).
 * @param {{w:number, M0:number, w0:number, Mref:number, J:number, Ms:number, wCap:number}} n
 *   w — скорость источника в начале шага, Ms — трение покоя (приведённое), wCap — потолок (уголь)
 * @returns {{w:number, alpha:number, Psrc:number, Pout:number, stuck:boolean}} Psrc, Pout — средние за шаг, Вт
 */
export function stepSourced(n, dt) {
  const { M0, w0, Mref, J } = n;
  const wPrev = Math.max(0, n.w);
  if (!(dt > 0) || !(J > 0) || !(M0 > 0) || !(w0 > 0)) return { w: wPrev, alpha: 0, Psrc: 0, Pout: 0, stuck: false };
  // трогание: на месте сеть держит трение покоя
  if (wPrev <= 1e-9 && M0 - Mref <= (n.Ms || 0)) return { w: 0, alpha: 0, Psrc: 0, Pout: 0, stuck: true };
  const b = M0 / w0; // наклон характеристики, Н·м·с
  const wss = Math.max(0, w0 * (1 - Mref / M0));
  const tau = J / b;
  const sub = Math.min(32, Math.max(1, Math.ceil(dt / (1 / 240))));
  const h = dt / sub;
  let w = wPrev;
  let Esrc = 0;
  let Eout = 0;
  for (let i = 0; i < sub; i++) {
    let w1 = wss + (w - wss) * Math.exp(-h / tau);
    if (w1 < 0) w1 = 0;
    const capped = w1 > n.wCap;
    if (capped) w1 = n.wCap;
    // энергии за подшаг — по середине (ω меняется плавно, ошибка O(h²))
    const wm = 0.5 * (w + w1);
    const Msrc = capped ? Mref + (J * (w1 - w)) / h : M0 * (1 - wm / w0);
    Esrc += Msrc * wm * h;
    Eout += Mref * wm * h;
    w = w1;
  }
  return { w, alpha: (w - wPrev) / dt, Psrc: Esrc / dt, Pout: Eout / dt, stuck: false };
}

/** Выбег сети без источника: J·dω/dt = −(M_ref + M_тр), до остановки. */
export function stepCoast(n, dt) {
  const wPrev = Math.max(0, n.w);
  const M = (n.Mref || 0) + (n.Mk || 0);
  if (!(dt > 0) || !(n.J > 0) || wPrev <= 0 || M <= 0) return { w: wPrev > 0 && M <= 0 ? wPrev : 0, alpha: 0, Pout: 0 };
  const a = M / n.J;
  const tStop = wPrev / a;
  const t = Math.min(dt, tStop);
  const w = Math.max(0, wPrev - a * t);
  // работа момента сопротивления за шаг = ΔE_kin
  const E = 0.5 * n.J * (wPrev * wPrev - w * w);
  return { w, alpha: -(wPrev - w) / dt, Pout: E / dt };
}
