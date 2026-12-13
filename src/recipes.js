// Рецепты обработки — физические пороги, а не готовые станки (TZ-B7 §4). Владелец — TZ-B7.
// Любая машина, головка которой выдаёт нужную физику, рецепт берёт.

/** Все виды предметов на лентах и складах. Новые (TZ-B9) — в конце: старые главы считают те же числа. */
export const ITEMS_BASE = ['ore', 'coal', 'parts', 'plate', 'gear', 'bar'];
export const ITEMS_FACTORY = ['cu_ore', 'bauxite', 'iron', 'copper', 'cu_pure', 'aluminium', 'sheet', 'wire', 'motor', 'frame', 'pump'];
export const ITEMS_ALL = [...ITEMS_BASE, ...ITEMS_FACTORY];

export const ITEM_NAMES = {
  ore: 'Руда', coal: 'Уголь', parts: 'Детали', plate: 'Пластины', gear: 'Шестерни', bar: 'Прутки',
  cu_ore: 'Медная руда', bauxite: 'Бокситы', iron: 'Железо', copper: 'Черновая медь', cu_pure: 'Катодная медь',
  aluminium: 'Алюминий', sheet: 'Стальной лист', wire: 'Медный провод', motor: 'Электромоторы', frame: 'Рамы', pump: 'Насосные агрегаты',
};

/** Что добывает подъёмник или бур на клетке рельефа (TZ-B9). */
export const DEPOSITS = { ore: 'ore', cu: 'cu_ore', al: 'bauxite', coalbed: 'coal' };

// ── Заводские рецепты (TZ-B9). Числа выведены из физики; расчёт — в комментарии к каждому. ──
const Q_COAL = 29e6; // теплота сгорания каменного угля, Дж/кг
const FARADAY = 96485; // Кл/моль

/** Энергия электролиза на 1 кг металла: E = U·z·F/M (закон Фарадея × напряжение ванны), Дж/кг. */
export function electrolysisEnergy(U, z, M) {
  return (U * z * FARADAY) / M;
}

/** Работа пластической деформации на 1 кг: W = σ·(1/ρ)·ln(степени обжатия)/η, Дж/кг. */
export function deformWork(sigma, rho, ratio, eta) {
  return (sigma * Math.log(ratio)) / rho / eta;
}

/**
 * Рецепт станка: { id, name, machine, inputs: [{item, kg}], output: {item, kg},
 *   energy: { kind: 'mech', revs } — оборотов вала на операцию (момент станка — в components),
 *         | { kind: 'elec', E } — Дж электроэнергии на операцию }.
 */
export const FACTORY_RECIPES = {
  // Железо: руда (≈60 % Fe) + уголь. Восстановление и плавка ≈ 8,5 МДж на кг Fe, КПД печи 0,5:
  // уголь = 0,6 кг · 8,5 МДж / (29 МДж · 0,5) ≈ 0,35 кг. Дутьё: 2,8 м³ воздуха · 10 кДж/м³ = 28 кДж → 56 оборотов при 80 Н·м.
  iron: { id: 'iron', opt: 'железо', name: 'Плавка железа', machine: 'smelter', inputs: [{ item: 'ore', kg: 1 }, { item: 'coal', kg: (0.6 * 8.5e6) / (Q_COAL * 0.5) }], output: { item: 'iron', kg: 0.6 }, energy: { kind: 'mech', revs: 28e3 / (2 * Math.PI * 80) } },
  // Черновая медь: концентрат (≈25 % Cu), штейновая плавка почти сама себя греет — 4 МДж на кг Cu.
  copper: { id: 'copper', opt: 'медь', name: 'Плавка меди', machine: 'smelter', inputs: [{ item: 'cu_ore', kg: 1 }, { item: 'coal', kg: (0.25 * 4e6) / (Q_COAL * 0.5) }], output: { item: 'copper', kg: 0.25 }, energy: { kind: 'mech', revs: 10e3 / (2 * Math.PI * 80) } },
  // Электролитическое рафинирование меди: U = 0,3 В, z = 2, M = 63,5 г/моль → 0,91 МДж/кг.
  refine: { id: 'refine', opt: 'медь', name: 'Рафинирование меди', machine: 'electrolyzer', inputs: [{ item: 'copper', kg: 1 }], output: { item: 'cu_pure', kg: 0.99 }, energy: { kind: 'elec', E: 0.99 * electrolysisEnergy(0.3, 2, 0.06355) } },
  // Алюминий (Холл — Эру): U = 4,5 В, z = 3, M = 27 г/моль → 48 МДж/кг (в жизни 47–54).
  // Бокситы → глинозём → металл упрощены до «2 кг бокситов на 0,5 кг алюминия».
  aluminium: { id: 'aluminium', opt: 'алюминий', name: 'Электролиз алюминия', machine: 'electrolyzer', inputs: [{ item: 'bauxite', kg: 2 }], output: { item: 'aluminium', kg: 0.5 }, energy: { kind: 'elec', E: 0.5 * electrolysisEnergy(4.5, 3, 0.02698) } },
  // Горячая прокатка: σ ≈ 120 МПа при 1000 °C, обжатие ×10, η = 0,6 → 58 кДж/кг; стан 300 Н·м.
  sheet: { id: 'sheet', opt: 'лист', name: 'Прокатка листа', machine: 'rollmill', inputs: [{ item: 'iron', kg: 1 }], output: { item: 'sheet', kg: 1 }, energy: { kind: 'mech', revs: deformWork(120e6, 7870, 10, 0.6) / (2 * Math.PI * 300) } },
  // Волочение меди: σт ≈ 250 МПа, сечение ×4, η = 0,6 → 64 кДж/кг; стан 150 Н·м.
  wire: { id: 'wire', opt: 'провод', name: 'Волочение провода', machine: 'wiredraw', inputs: [{ item: 'cu_pure', kg: 1 }], output: { item: 'wire', kg: 1 }, energy: { kind: 'mech', revs: deformWork(250e6, 8960, 4, 0.6) / (2 * Math.PI * 150) } },
  // Сборка: электроэнергия на операцию — гайковёрты, сварка, контроль.
  motor: { id: 'motor', opt: 'мотор', name: 'Электромотор', machine: 'assembler', inputs: [{ item: 'wire', kg: 0.5 }, { item: 'sheet', kg: 0.5 }, { item: 'gear', kg: 0.7 }], output: { item: 'motor', kg: 1.7 }, energy: { kind: 'elec', E: 60e3 } },
  frame: { id: 'frame', opt: 'рама', name: 'Рама', machine: 'assembler', inputs: [{ item: 'aluminium', kg: 0.5 }, { item: 'bar', kg: 0.9 }], output: { item: 'frame', kg: 1.4 }, energy: { kind: 'elec', E: 40e3 } },
  pump: { id: 'pump', opt: 'насос', name: 'Насосный агрегат', machine: 'assembler', inputs: [{ item: 'motor', kg: 1.7 }, { item: 'frame', kg: 1.4 }], output: { item: 'pump', kg: 3.1 }, energy: { kind: 'elec', E: 80e3 } },
};

/** Рецепты станка по типу. */
export function factoryRecipes(machine) {
  return Object.values(FACTORY_RECIPES).filter((r) => r.machine === machine);
}

/** Выбранный рецепт станка (params.recipe — id; по умолчанию первый). */
export function factoryRecipe(machine, params = {}) {
  const list = factoryRecipes(machine);
  return list.find((r) => r.opt === params.recipe || r.id === params.recipe) || list[0] || null;
}

/**
 * Recipe = { id, name, head, input:{item,kg}, output:{item,kg}, needs, workJ? , revs? }
 *   ram:        F_min [Н] на последних s_w [м] хода — работа на штамповку workJ = F_min·s_w
 *   hammerhead: E_min [Дж] — энергия одного удара
 *   bit:        M_min [Н·м] при omega_min [рад/с], revs — оборотов резца на одну деталь
 */
export const RECIPES = {
  stamp: {
    id: 'stamp', name: 'Штамповка', head: 'ram',
    input: { item: 'ore', kg: 1 }, output: { item: 'plate', kg: 0.8 },
    needs: { F_min: 40e3, s_w: 0.05 }, workJ: 40e3 * 0.05,
  },
  forge: {
    id: 'forge', name: 'Ковка', head: 'hammerhead',
    input: { item: 'plate', kg: 0.8 }, output: { item: 'parts', kg: 0.8 },
    needs: { E_min: 500 },
  },
  cutgear: {
    id: 'cutgear', name: 'Нарезка зубьев', head: 'bit', op: 'зубья',
    input: { item: 'parts', kg: 0.8 }, output: { item: 'gear', kg: 0.7 },
    needs: { M_min: 150, omega_min: 3 }, revs: 12,
  },
  turn: {
    id: 'turn', name: 'Проточка', head: 'bit', op: 'проточка',
    input: { item: 'ore', kg: 1 }, output: { item: 'bar', kg: 0.9 },
    needs: { M_min: 80, omega_min: 8 }, revs: 20,
  },
};

/** Рецепт головки (у резца — по выбранной операции). */
export function recipeFor(headType, params = {}) {
  if (headType === 'bit') return Object.values(RECIPES).find((r) => r.head === 'bit' && r.op === (params.op || 'зубья')) || null;
  return Object.values(RECIPES).find((r) => r.head === headType) || null;
}
