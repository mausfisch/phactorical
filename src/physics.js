// Все формулы и константы игры (docs/PHYSICS.md). Владелец — TZ-B1.
// Чистые функции без состояния. Аргументы и результаты — СИ, кроме alphaDeg (°) и pBar (бар).

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

/** Константы PHYSICS §1. */
export const C = deepFreeze({
  G: 9.81,
  TILE_M: 5,
  ETA_SHAFT: 0.99,
  ETA_GEAR: 0.95,
  ETA_BEVEL: 0.97,
  ETA_TEE: 0.97,
  F_WORKER: 200,
  V_HAND: 1.5,
  WW_M0: 6000,
  WW_W0: 1.2,
  M_DRILL: 120,
  C_DRILL: 0.04,
  MU_BELT: 0.03,
  M_LIN_BELT: 8,
  LAMBDA_MAX: 1.5,
  R_ROLLER: 0.15,
  M_PRESS: 250,
  STRIKES_PER_PART: 4,
  ORE_PER_PART: 2,
  V_S: 0.02,
  P_EXHAUST: 1e5,
  T_COLD: 373,
  ENG_W0: 8,
  COAL_HEAT: 25e6,
  BOILER_ETA: 0.7,
  COALDOCK_RATE: 0.002,
  ORE_DEPTH_DEFAULT: 20,
  // насыщенный пар: q — теплота на 1 кг пара из воды 20 °C
  STEAM_TABLE: [
    { pBar: 1, T: 372.8, rho: 0.59, q: 2591e3 },
    { pBar: 2, T: 393.4, rho: 1.129, q: 2622e3 },
    { pBar: 4, T: 416.8, rho: 2.163, q: 2654e3 },
    { pBar: 6, T: 431.9, rho: 3.169, q: 2672e3 },
    { pBar: 8, T: 443.6, rho: 4.161, q: 2685e3 },
  ],
  ROCKET: {
    PAYLOAD_T: 1,
    LAUNCH_LIMIT_T: 300,
    DV_TARGET: 9400,
    ENGINES: {
      solid: { name: 'Твёрдое топливо', ve: 2400, s: 0.1, mEngine: 0.5 },
      kerolox: { name: 'Керосин + O₂', ve: 3000, s: 0.07, mEngine: 0.8 },
      hydrolox: { name: 'Водород + O₂', ve: 4200, s: 0.12, mEngine: 1.0 },
    },
  },
});

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ───────────────────────── механика ─────────────────────────

/** Момент силы F на плече R под углом α: M = F·R·sin α, Н·м. */
export function leverTorque(F, R, alphaRad) {
  return F * R * Math.sin(alphaRad);
}

/** Характеристика ворота: M0 = F_WORKER·R·sin α (Н·м), w0 = V_HAND/R (рад/с). */
export function crankSource(R, alphaDeg) {
  return {
    M0: Math.max(0, leverTorque(C.F_WORKER, R, (alphaDeg * Math.PI) / 180)),
    w0: R > 0 ? C.V_HAND / R : 0,
  };
}

/** Момент источника на скорости w: M0·(1 − w/w0), не меньше 0. */
export function sourceTorque(M0, w0, w) {
  if (w0 <= 0) return 0;
  return Math.max(0, M0 * (1 - w / w0));
}

/**
 * Рабочая точка источника под приведённой нагрузкой Mref (PHYSICS §3.3), рад/с.
 * Mref ≥ M0 → 0 (встал); результат не больше wCap.
 */
export function operatingPoint(M0, w0, Mref, wCap = Infinity) {
  if (!(M0 > 0) || !(w0 > 0) || Mref >= M0) return 0;
  const w = w0 * (1 - Mref / M0);
  return Math.max(0, Math.min(w, wCap));
}

/** Мощность P = M·w, Вт. */
export function power(M, w) {
  return M * w;
}

/** Максимальная мощность линейного источника M0·w0/4, Вт. */
export function maxPower(M0, w0) {
  return (M0 * w0) / 4;
}

/** Передаточное отношение ω_out/ω_in = z1/z2. */
export function gearRatio(z1, z2) {
  return z2 > 0 ? z1 / z2 : 0;
}

/** Выход редуктора: w = wIn·z1/z2, M = MIn·(z2/z1)·eta. */
export function gearOut(wIn, MIn, z1, z2, eta = C.ETA_GEAR) {
  return { w: wIn * gearRatio(z1, z2), M: z1 > 0 ? MIn * (z2 / z1) * eta : 0 };
}

/** Момент нагрузки, приведённый к источнику: Mload·k/etaPath, Н·м. */
export function reflectedTorque(Mload, k, etaPath) {
  return etaPath > 0 ? (Mload * k) / etaPath : Infinity;
}

/** Нагрузка подъёмника m·g·r, Н·м. */
export function hoistTorque(m, r) {
  return m * C.G * r;
}

/** Добыча подъёмника m·w·r/h, кг/с. */
export function hoistRate(m, r, w, h) {
  return h > 0 ? Math.max(0, (m * w * r) / h) : 0;
}

/** Добыча бура C_DRILL·w, кг/с. */
export function drillRate(w) {
  return Math.max(0, C.C_DRILL * w);
}

/** Сопротивление ленты из nTiles тайлов: MU·g·M_LIN·(n·TILE_M)·r, Н·м. */
export function beltTorque(nTiles, r = C.R_ROLLER) {
  return C.MU_BELT * C.G * C.M_LIN_BELT * nTiles * C.TILE_M * r;
}

/** Скорость ленты w·r, м/с. */
export function beltSpeed(w, r = C.R_ROLLER) {
  return Math.max(0, w * r);
}

/** Пропускная способность ленты LAMBDA_MAX·v, кг/с. */
export function beltCapacity(v) {
  return Math.max(0, C.LAMBDA_MAX * v);
}

/** Темп молота w/(2π·STRIKES_PER_PART), дет/с. */
export function pressRate(w) {
  return Math.max(0, w / (2 * Math.PI * C.STRIKES_PER_PART));
}
