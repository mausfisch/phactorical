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
  WIND_V: 7, // ветер на карте, м/с (TZ-A13)
  // завод (TZ-B9)
  Q_COAL: 29e6, // теплота сгорания угля, Дж/кг
  ETA_GEN: 0.92, // КПД генератора на валу
  ETA_BOILER: 0.88, // КПД котла ТЭЦ
  ETA_TGEN: 0.97, // КПД турбогенератора
  T_HOT_TPP: 813, // пар ТЭЦ после пароперегревателя, К (540 °C)
  T_COLD_TPP: 313, // конденсат в градирне, К (40 °C)
  RANKINE_SHARE: 0.6, // доля Карно, которую реально берёт цикл Ренкина
  M_SMELTER: 80, // момент воздуходувки печи, Н·м
  M_ROLLMILL: 300, // момент прокатного стана, Н·м
  M_WIREDRAW: 150, // момент волочильного стана, Н·м
  P_ELECTROLYZER: 50e3, // номинал электролизёра, Вт
  P_ASSEMBLER: 5e3, // номинал сборщика, Вт
  P_LAMP: 100, // фонарь, Вт
  POLE_SPAN: 5, // пролёт ЛЭП, клеток
  RHO_AIR: 1.2, // плотность воздуха, кг/м³
  CP_WIND: 0.35, // коэффициент мощности многолопастного ветряка (предел Беца 16/27 ≈ 0,59)
  TSR_WIND: 2, // быстроходность λ = ω·R/v в рабочей точке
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
    { pBar: 10, T: 453.0, rho: 5.145, q: 2694e3 }, // TZ-B4: клапан до 10 бар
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

// ───────────────────────── пар и термодинамика ─────────────────────────

const clampCut = (c) => clamp(Number.isFinite(c) ? c : 1, 0.1, 1);

/**
 * Насыщенный пар при давлении pBar: { T (К), rho (кг/м³), q (Дж/кг) }.
 * Линейная интерполяция по таблице, за краями — крайние значения.
 */
export function satSteam(pBar) {
  const t = C.STEAM_TABLE;
  if (!(pBar > t[0].pBar)) return { T: t[0].T, rho: t[0].rho, q: t[0].q };
  const last = t[t.length - 1];
  if (pBar >= last.pBar) return { T: last.T, rho: last.rho, q: last.q };
  let i = 0;
  while (t[i + 1].pBar < pBar) i++;
  const a = t[i];
  const b = t[i + 1];
  const k = (pBar - a.pBar) / (b.pBar - a.pBar);
  return { T: a.T + (b.T - a.T) * k, rho: a.rho + (b.rho - a.rho) * k, q: a.q + (b.q - a.q) * k };
}

/** Работа за цикл с отсечкой c (PHYSICS §5): p·V·c·(1+ln(1/c)) − P_EXHAUST·V, Дж. */
export function steamWork(pBar, cutoff) {
  const c = clampCut(cutoff);
  return pBar * 1e5 * C.V_S * c * (1 + Math.log(1 / c)) - C.P_EXHAUST * C.V_S;
}

/** Средний момент машины двойного действия max(0, 2W/(2π)), Н·м. */
export function steamM0(pBar, cutoff) {
  return Math.max(0, (2 * steamWork(pBar, cutoff)) / (2 * Math.PI));
}

/** Расход пара (w/π)·ρ·c·V_S, кг/с. */
export function steamMassRate(pBar, cutoff, w) {
  return (Math.max(0, w) / Math.PI) * satSteam(pBar).rho * clampCut(cutoff) * C.V_S;
}

/** Расход угля на скорости w, кг/с. */
export function coalRate(pBar, cutoff, w) {
  return (steamMassRate(pBar, cutoff, w) * satSteam(pBar).q) / (C.COAL_HEAT * C.BOILER_ETA);
}

/** Предельная скорость машины при приходе угля coalIn (кг/с): ω_уголь, рад/с. */
export function coalSpeedCap(pBar, cutoff, coalIn) {
  if (!(coalIn > 0)) return 0;
  const { rho, q } = satSteam(pBar);
  const steam = (coalIn * C.COAL_HEAT * C.BOILER_ETA) / q;
  return (Math.PI * steam) / (rho * clampCut(cutoff) * C.V_S);
}

/** Тепловой КПД W/(m_пара·q); при W ≤ 0 — 0. */
export function thermalEfficiency(pBar, cutoff) {
  const W = steamWork(pBar, cutoff);
  if (W <= 0) return 0;
  const { rho, q } = satSteam(pBar);
  return W / (rho * clampCut(cutoff) * C.V_S * q);
}

/** Предел Карно 1 − Tc/Th. */
export function carnot(Th, Tc = C.T_COLD) {
  return Th > 0 ? Math.max(0, 1 - Tc / Th) : 0;
}

/** Отсечка с наибольшим КПД: P_EXHAUST/(pBar·1e5), в [0.1, 1]. */
export function optimalCutoff(pBar) {
  return clamp(C.P_EXHAUST / (pBar * 1e5), 0.1, 1);
}

/**
 * Замкнутый pV-контур для графика: впуск, n точек гиперболы, выхлоп. n + 4 точек.
 * @returns {{V:number, p:number}[]} V в м³, p в Па
 */
export function pvCycle(pBar, cutoff, n = 48) {
  const c = clampCut(cutoff);
  const p = pBar * 1e5;
  const V = C.V_S;
  const Vc = c * V;
  const pts = [{ V: 0, p }, { V: Vc, p }];
  for (let i = 1; i <= n; i++) {
    const v = Vc + ((V - Vc) * i) / n;
    pts.push({ V: v, p: (p * Vc) / v });
  }
  pts.push({ V, p: C.P_EXHAUST }, { V: 0, p: C.P_EXHAUST });
  return pts;
}

// ───────────────────────── ракета ─────────────────────────

/** Уравнение Циолковского ve·ln(m0/m1), м/с; m1 ≤ 0 или m0 ≤ m1 → 0. */
export function tsiolkovsky(ve, m0, m1) {
  if (!(m1 > 0) || !(m0 > m1)) return 0;
  return ve * Math.log(m0 / m1);
}

/**
 * Многоступенчатая ракета (PHYSICS §8). stages[0] — нижняя ступень, массы в тоннах.
 * @param {{engine:'solid'|'kerolox'|'hydrolox', fuel:number}[]} stages
 * @returns {{stages:{engine:string, fuel:number, m0:number, m1:number, dv:number}[], dv:number, launchMass:number, ok:boolean}}
 */
export function rocketStages(stages, payloadT = C.ROCKET.PAYLOAD_T) {
  const out = new Array(stages.length);
  let above = payloadT;
  let dv = 0;
  for (let i = stages.length - 1; i >= 0; i--) {
    const { engine, fuel } = stages[i];
    const e = C.ROCKET.ENGINES[engine];
    const f = Math.max(0, fuel || 0);
    const m1 = above + (e ? e.mEngine + e.s * f : 0);
    const m0 = m1 + f;
    const d = e ? tsiolkovsky(e.ve, m0, m1) : 0;
    out[i] = { engine, fuel: f, m0, m1, dv: d };
    dv += d;
    above = m0;
  }
  const launchMass = above;
  const ok = stages.length > 0 && dv >= C.ROCKET.DV_TARGET && launchMass <= C.ROCKET.LAUNCH_LIMIT_T;
  return { stages: out, dv, launchMass, ok };
}

// ── Инерция (TZ-B6 §2) ──

/** Момент инерции сплошного диска (и вала) относительно оси: J = ½·m·r² [кг·м²]. */
export function inertiaDisc(m, r) {
  return 0.5 * m * r * r;
}

/** Момент инерции тонкого обода: J = m·r² [кг·м²]. */
export function inertiaRing(m, r) {
  return m * r * r;
}

/** Масса сплошного стержня: m = ρ·π·d²/4·L [кг] (d, L в м, ρ в кг/м³). */
export function rodMass(d, L, rho) {
  return (rho * Math.PI * d * d * L) / 4;
}

// ── Источники и ремни из физики (TZ-B6 §5–6) ──

/**
 * Водяное колесо нижнего боя: струя отдаёт импульс лопаткам, M(ω) = ρ·Q·r·(v − ω·r).
 * Это та же линейная характеристика: M₀ = ρQvr, ω₀ = v/r.
 */
export function waterWheelChar(Q, v, r, rho = 1000) {
  const M0 = rho * Q * v * r;
  const w0 = v / r;
  return { M0, w0, M: (w) => Math.max(0, rho * Q * r * (v - w * r)) };
}

/** КПД цикла ТЭЦ: доля Карно, η = k·(1 − T_х/T_г) (TZ-B9). */
export function rankineEta(Th = C.T_HOT_TPP, Tc = C.T_COLD_TPP, share = C.RANKINE_SHARE) {
  return share * (1 - Tc / Th);
}

/** Электрическая мощность ТЭЦ от подачи угля, Вт. */
export function tppPower(coal) {
  return coal * C.Q_COAL * C.ETA_BOILER * rankineEta() * C.ETA_TGEN;
}

/**
 * Ветряк (TZ-A13): P_max = Cp·½·ρ·π·R²·v³ при быстроходности λ = ω·R/v. Линейная характеристика
 * M = M₀·(1 − ω/ω₀) с максимумом мощности в λ: ω₀ = 2·λ·v/R, M₀ = 4·P_max/ω₀.
 */
export function windmillChar(R, v = C.WIND_V, rho = C.RHO_AIR, Cp = C.CP_WIND, lambda = C.TSR_WIND) {
  const Pmax = Cp * 0.5 * rho * Math.PI * R * R * v ** 3;
  const w0 = (2 * lambda * v) / R;
  return { M0: (4 * Pmax) / w0, w0, Pmax };
}

/**
 * Предельный момент ремня по формуле Эйлера: T₁/T₂ ≤ e^(μθ) ⇒ M_max = T₂·(e^(μθ) − 1)·r [Н·м].
 * T₂ — натяжение ведомой ветви [Н], θ — угол обхвата [рад], r — радиус шкива [м].
 */
export function beltMaxTorque(T2, mu, theta, r) {
  return T2 * (Math.exp(mu * theta) - 1) * r;
}

// ── Котёл (TZ-B6 §7) ──

/** Давление насыщенного пара воды [Па] по Антуану (99…374 °C): lg p[мм рт. ст.] = A − B/(C + t). */
export function pSat(T) {
  const t = T - 273.15;
  return 10 ** (8.14019 - 1810.94 / (244.485 + t)) * 133.322;
}

/** Температура насыщения [К] при давлении p [Па] (обратная к pSat). */
export function tSat(p) {
  const t = 1810.94 / (8.14019 - Math.log10(p / 133.322)) - 244.485;
  return t + 273.15;
}

/** Теплота парообразования [Дж/кг], линейно между 100 и 200 °C (таблица: 2257 и 1940 кДж/кг). */
export function hfg(T) {
  return 2257e3 - 3170 * (T - 373.15);
}

/**
 * Шаг котла: вода массой mw (уровень держит питательный насос), температура T.
 * C·dT/dt = Q_in − ṁ·(h_fg + c·(T − T_пит)) − hA·(T − T_окр); выше p_max открыт клапан.
 * @param {{mw:number, T:number, hA?:number, pMax?:number}} boiler
 * @param {number} Qin тепло от топки [Вт] @param {number} mOut расход пара в машину [кг/с] @param {number} dt [с]
 * @returns {{boiler, Qin, Qsteam, Qloss, Qvent}} энергии за шаг [Дж]
 */
export function boilerStep(boiler, Qin, mOut, dt) {
  const cw = 4186;
  const Tfeed = 293.15;
  const Tamb = 293.15;
  const hA = boiler.hA ?? 50;
  const Cb = boiler.mw * cw;
  const sub = Math.max(1, Math.ceil(dt / 0.05));
  const h = dt / sub;
  let T = boiler.T;
  let Es = 0;
  let El = 0;
  let Ev = 0;
  for (let i = 0; i < sub; i++) {
    const qs = mOut * (hfg(T) + cw * (T - Tfeed));
    const ql = hA * (T - Tamb);
    T += ((Qin - qs - ql) * h) / Cb;
    Es += qs * h;
    El += ql * h;
    if (boiler.pMax && pSat(T) > boiler.pMax) {
      const Tv = tSat(boiler.pMax);
      Ev += Cb * (T - Tv); // излишек тепла уходит паром через клапан
      T = Tv;
    }
  }
  return { boiler: { ...boiler, T }, Qin: Qin * dt, Qsteam: Es, Qloss: El, Qvent: Ev };
}

// ── Модули станков (TZ-B7) ──

/** Рабочий угол кривошипа: ползун у мёртвой точки проходит s при r·(1 − cos φ) = s. null — ход больше 2r. */
export function crankWorkAngle(s, r) {
  if (!(s >= 0) || !(r > 0) || s > 2 * r) return null;
  return Math.acos(1 - s / r);
}

/** Сила на ползуне кривошипно-шатунного механизма (шатун ≫ r): F = M / (r·sin φ) [Н]. */
export function crankSliderForce(M, r, phi) {
  return M / (r * Math.max(Math.sin(phi), 1e-6));
}

/** Кулачок с равномерным подъёмом h за полоборота: dh/dφ = h/π ⇒ F = M·π/h [Н]. */
export function camForce(M, h) {
  return (M * Math.PI) / h;
}

/** КПД винта: η = tg λ / tg(λ + φ), λ = arctg(p/(π·d)), φ = arctg μ. При λ < φ винт самотормозящий (η < ½). */
export function screwEta(p, d, mu) {
  const lam = Math.atan(p / (Math.PI * d));
  const phi = Math.atan(mu);
  return Math.tan(lam) / Math.tan(lam + phi);
}

/** Осевая сила винта: F = 2π·M·η / p [Н] (p — шаг, м). */
export function screwForce(M, p, eta) {
  return (2 * Math.PI * M * eta) / p;
}

/** Рычаг: F₂ = F₁·a/b (ход меняется обратно: s₂ = s₁·b/a). */
export function leverForce(F1, a, b) {
  return (F1 * a) / b;
}

/** Энергия удара: E = ½·m·v² [Дж]. */
export function impactEnergy(m, v) {
  return 0.5 * m * v * v;
}

/** Энергия маховика: E = ½·J·ω² [Дж]. */
export function flywheelEnergy(J, w) {
  return 0.5 * J * w * w;
}

// ── Прочность, нагрев, колебания, усталость (TZ-B8) ──

/** Касательное напряжение при кручении сплошного вала: τ = 16·M/(π·d³) [Па]. */
export function shaftTau(M, d) {
  return (16 * Math.abs(M)) / (Math.PI * d ** 3);
}

/** Угол закручивания: φ = M·L/(G·J_p), J_p = π·d⁴/32 [рад]. */
export function shaftTwist(M, L, d, G) {
  return (M * L) / (G * ((Math.PI * d ** 4) / 32));
}

/** Изгиб зуба по Льюису: σ = F_t/(b·m·Y) [Па]; F_t = 2M/d — окружная сила. */
export function lewisStress(Ft, b, m, Y) {
  return Math.abs(Ft) / (b * m * Y);
}

/** Окружное напряжение во вращающемся ободе: σ = ρ·ω²·r² [Па]. */
export function hoopStress(rho, w, r) {
  return rho * w * w * r * r;
}

/** Критическая скорость вала на двух опорах с массой посередине: ω_c = √(48·E·I/(L³·m)), I = π·d⁴/64. */
export function shaftCriticalSpeed(E, d, L, m) {
  const I = (Math.PI * d ** 4) / 64;
  return Math.sqrt((48 * E * I) / (L ** 3) / m);
}

/** Амплитуда вынужденных колебаний: (F/k)/√((1 − r²)² + (2ζr)²), r = ω/ω_c [м]. */
export function resonanceAmp(F, k, w, wc, zeta) {
  const r = w / wc;
  return F / k / Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2);
}

/** Шаг нагрева (точное решение): C·dT/dt = P − hA·(T − T₀). */
export function thermalStep(T, P, C, hA, T0, dt) {
  const Tss = T0 + P / hA;
  return Tss + (T - Tss) * Math.exp((-hA * dt) / C);
}

/**
 * Усталость по Майнеру с кривой Баскина: N(σ) = N₀·(σ_f/σ_a)^m (m = 8, N₀ = 10⁶) выше предела
 * выносливости σ_f; ниже — деталь живёт вечно. Возвращает прирост повреждения D за n циклов.
 */
export function minerDamage(sigmaA, sigmaF, cycles, m = 8, N0 = 1e6) {
  if (!(sigmaA > sigmaF)) return 0;
  return cycles / (N0 * (sigmaF / sigmaA) ** m);
}

/** Стрела провиса ленты: f = w·L²/(8·T), w — вес погонного метра, Н/м; T — натяжение, Н (парабола ≈ цепная линия). */
export function beltSag(w, L, T) {
  return T > 0 ? (w * L * L) / (8 * T) : Infinity;
}
