// Материалы, трение и геометрия деталей (TZ-B6 §1–2). Владелец — TZ-B6. Только СИ.
// Числа — типичные справочные значения (MatWeb, Engineering ToolBox, справочники по
// сопротивлению материалов); где разброс велик, стоит «±» — берётся осторожная граница.

/**
 * ρ [кг/м³], E, G [Па], sigmaY — предел текучести (для чугуна и дерева — прочности) [Па],
 * tauY — касательный предел [Па], sigmaF — предел выносливости [Па],
 * cp [Дж/(кг·К)], k [Вт/(м·К)], alpha [1/К].
 */
export const MATERIALS = Object.freeze({
  alloy_steel: { rho: 7850, E: 210e9, G: 80e9, sigmaY: 785e6, tauY: 455e6, sigmaF: 400e6, cp: 490, k: 40, alpha: 12e-6 }, // сталь 40Х, закалка + отпуск (TZ-A13)
  steel: { rho: 7850, E: 200e9, G: 79e9, sigmaY: 250e6, tauY: 144e6, sigmaF: 160e6, cp: 490, k: 50, alpha: 12e-6 }, // конструкционная сталь (S235)
  cast_iron: { rho: 7200, E: 100e9, G: 40e9, sigmaY: 150e6, tauY: 100e6, sigmaF: 70e6, cp: 460, k: 50, alpha: 11e-6 }, // серый чугун, ± (хрупкий: σ_в на растяжение)
  brass: { rho: 8500, E: 100e9, G: 37e9, sigmaY: 200e6, tauY: 115e6, sigmaF: 100e6, cp: 380, k: 110, alpha: 19e-6 },
  wood_oak: { rho: 700, E: 11e9, G: 0.7e9, sigmaY: 50e6, tauY: 8e6, sigmaF: 20e6, cp: 2000, k: 0.17, alpha: 5e-6 }, // вдоль волокон, ±
  hemp_rope: { rho: 1500, E: 2e9, sigmaY: 50e6, tauY: 10e6, G: 0.5e9, sigmaF: 15e6, cp: 1300, k: 0.1, alpha: 10e-6 }, // ±
  leather_belt: { rho: 950, E: 0.25e9, G: 0.05e9, sigmaY: 25e6, tauY: 5e6, sigmaF: 8e6, cp: 1500, k: 0.15, alpha: 30e-6 }, // ±
});

/** Коэффициенты трения покоя μ_s и скольжения μ_k (Engineering ToolBox, ±). */
export const FRICTION = Object.freeze({
  steel_steel_dry: { muS: 0.74, muK: 0.57 },
  steel_steel_oiled: { muS: 0.12, muK: 0.06 }, // подшипник скольжения со смазкой
  leather_iron: { muS: 0.6, muK: 0.4 }, // ремень по чугунному шкиву (берём μ_k)
  rope_wood: { muS: 0.5, muK: 0.4 },
});

/** Радиус цапфы подшипника, м — плечо силы трения в опоре. */
export const R_JOURNAL = 0.025;

/**
 * Геометрия деталей для инерции и массы (TZ-B6 §2). parts: детали, вращающиеся с ω тайла.
 *   rod  { d, L, mat } — сплошной вал: J = ½·m·(d/2)²
 *   disc { r, t, mat } — сплошной диск: J = ½·m·r², m = ρ·π·r²·t
 *   ring { m, r }      — обод (масса в ободе): J = m·r²
 * Обоснования — docs/PHYSICS.md §«Динамика».
 */
export const GEOM = Object.freeze({
  smelter: { parts: [{ kind: 'disc', r: 0.3, t: 0.05, mat: 'steel' }] }, // крыльчатка воздуходувки (TZ-B9)
  rollmill: { parts: [{ kind: 'disc', r: 0.15, t: 0.8, mat: 'steel' }, { kind: 'disc', r: 0.15, t: 0.8, mat: 'steel', out: true }] }, // два валка
  wiredraw: { parts: [{ kind: 'disc', r: 0.25, t: 0.2, mat: 'cast_iron' }] }, // тяговый барабан
  generator: { parts: [{ kind: 'disc', r: 0.3, t: 0.4, mat: 'steel' }] }, // ротор
  windmill: { parts: [{ kind: 'ring', m: 160, r: 1.6 }, { kind: 'rod', d: 0.12, L: 3, mat: 'steel' }] }, // 4 деревянных крыла ≈ 40 кг, центр масс на ~1,6 м (TZ-A13)
  brake: { parts: [{ kind: 'disc', r: 0.25, t: 0.12, mat: 'cast_iron' }] }, // тормозной барабан
  crank: { parts: [{ kind: 'ring', m: 14, r: 0.36 }, { kind: 'rod', d: 0.05, L: 0.6, mat: 'steel' }] }, // чугунный штурвал + ось
  shaft: { parts: [{ kind: 'rod', d: 0.08, L: 5, mat: 'steel' }] }, // клетка = 5 м; d = 80 мм — вал мельницы на кН·м (TZ-B8)
  gearbox: { parts: [{ kind: 'disc', r: 0.15, t: 0.05, mat: 'cast_iron' }, { kind: 'disc', r: 0.15, t: 0.05, mat: 'cast_iron', out: true }] },
  clutch: { parts: [{ kind: 'disc', r: 0.2, t: 0.04, mat: 'steel' }, { kind: 'disc', r: 0.2, t: 0.04, mat: 'steel', out: true }] }, // TZ-B8
  bevel: { parts: [{ kind: 'disc', r: 0.12, t: 0.04, mat: 'cast_iron' }, { kind: 'disc', r: 0.12, t: 0.04, mat: 'cast_iron' }] },
  tee: { parts: [{ kind: 'disc', r: 0.12, t: 0.04, mat: 'cast_iron' }, { kind: 'disc', r: 0.12, t: 0.04, mat: 'cast_iron' }] },
  waterwheel: { parts: [{ kind: 'ring', m: 1100, r: 2.5 }, { kind: 'rod', d: 0.2, L: 3, mat: 'wood_oak' }] }, // дубовый обод с лопатками
  hoist: { parts: [{ kind: 'disc', r: 0.15, t: 0.5, mat: 'wood_oak' }], load: 'bucket' }, // барабан + бадья m·r²
  drill: { parts: [{ kind: 'rod', d: 0.08, L: 2, mat: 'steel' }, { kind: 'disc', r: 0.25, t: 0.05, mat: 'steel' }] },
  press: { parts: [{ kind: 'disc', r: 0.4, t: 0.08, mat: 'cast_iron' }] }, // кулачковый вал с маховиком
  beltdrive: { parts: [{ kind: 'disc', r: 0.15, t: 0.6, mat: 'steel' }], load: 'belt' }, // ведущий ролик + лента
  bridge: { parts: [{ kind: 'rod', d: 0.08, L: 5, mat: 'steel' }] },
  steam: { parts: [{ kind: 'ring', m: 400, r: 1.0 }, { kind: 'rod', d: 0.1, L: 1.5, mat: 'steel' }] }, // маховик машины
  // модули (TZ-B7)
  flywheel: { parts: [{ kind: 'rod', d: 0.08, L: 1, mat: 'steel' }], load: 'flywheel' }, // + обод m·r² из параметров
  crankslider: { parts: [{ kind: 'disc', r: 0.25, t: 0.06, mat: 'cast_iron' }] },
  cam: { parts: [{ kind: 'disc', r: 0.3, t: 0.08, mat: 'cast_iron' }] },
  screw: { parts: [{ kind: 'rod', d: 0.05, L: 1, mat: 'steel' }] },
  bit: { parts: [{ kind: 'rod', d: 0.06, L: 1, mat: 'steel' }, { kind: 'disc', r: 0.1, t: 0.03, mat: 'steel' }] },
});

/**
 * Река главы 2 и колесо (TZ-B6 §5): расход Q [м³/с], скорость потока v [м/с], радиус r [м].
 * Подобраны так, чтобы ρQvr = 6000 Н·м и v/r = 1,2 рад/с — те же M₀ и ω₀, что в балансе главы 2.
 * Ручей шириной ≈ 1 м и глубиной ≈ 0,27 м при 3 м/с даёт 0,8 м³/с.
 */
export const WATER_WHEEL = Object.freeze({ Q: 0.8, v: 3, r: 2.5 });

/** Вода: теплоёмкость [Дж/(кг·К)]; теплота парообразования при 373,15 К [Дж/кг] и её наклон [Дж/(кг·К)]. */
export const WATER = Object.freeze({ cp: 4186, hfg100: 2257e3, dhfg: -3170, Tfeed: 293.15, Tamb: 293.15 });
