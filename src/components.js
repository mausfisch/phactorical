// Каталог компонентов. Данные — из docs/ARCHITECTURE.md §6. Владелец после TZ-00 — B2.
// Порты заданы для rot = 0 (перед = восток); стороны: F перед, R справа, B зад, L слева.
import { sideToDir } from './dirs.js';

export const CATEGORIES = ['source', 'transmission', 'consumer', 'logistics', 'storage'];

const P = {
  R: { label: 'Плечо рукояти', unit: 'м', kind: 'range', min: 0.2, max: 0.8, step: 0.05, default: 0.25 },
  alphaDeg: { label: 'Угол силы', unit: '°', kind: 'angle', min: 0, max: 180, step: 5, default: 45 },
  m: { label: 'Масса бадьи', unit: 'кг', kind: 'range', min: 5, max: 80, step: 5, default: 40 },
  r: { label: 'Радиус барабана', unit: 'м', kind: 'range', min: 0.05, max: 0.3, step: 0.01, default: 0.15 },
  z1: { label: 'Зубья ведущей', unit: '', kind: 'select', options: [10, 20, 40, 80], default: 20 },
  z2: { label: 'Зубья ведомой', unit: '', kind: 'select', options: [10, 20, 40, 80], default: 20 },
  pBar: { label: 'Давление котла', unit: 'бар', kind: 'select', options: [2, 4, 6, 8, 10], default: 4 }, // котёл: паспорт 6 бар, разрыв ≈ 9 бар (TZ-B4)
  cutoff: { label: 'Отсечка', unit: '', kind: 'range', min: 0.1, max: 1, step: 0.05, default: 1 },
  // модули станков (TZ-B7)
  fm: { label: 'Масса обода', unit: 'кг', kind: 'range', min: 50, max: 800, step: 50, default: 300 },
  fr: { label: 'Радиус маховика', unit: 'м', kind: 'range', min: 0.3, max: 1.6, step: 0.1, default: 1.0 },
  cr: { label: 'Радиус кривошипа', unit: 'м', kind: 'range', min: 0.05, max: 0.5, step: 0.05, default: 0.15 },
  ch: { label: 'Подъём кулачка', unit: 'м', kind: 'range', min: 0.1, max: 1.5, step: 0.1, default: 0.5 },
  sp: { label: 'Шаг винта', unit: 'м', kind: 'range', min: 0.005, max: 0.05, step: 0.005, default: 0.01 },
  la: { label: 'Плечо силы a', unit: 'м', kind: 'range', min: 0.1, max: 1.0, step: 0.1, default: 0.6 },
  lb: { label: 'Плечо груза b', unit: 'м', kind: 'range', min: 0.1, max: 1.0, step: 0.1, default: 0.2 },
  mb: { label: 'Масса бойка', unit: 'кг', kind: 'range', min: 10, max: 400, step: 10, default: 50 },
  Rw: { label: 'Радиус крыльев', unit: 'м', kind: 'range', min: 2, max: 8, step: 0.5, default: 4 }, // TZ-A13
  Mb: { label: 'Момент тормоза', unit: 'Н·м', kind: 'range', min: 50, max: 5000, step: 50, default: 500 },
  rSmelt: { label: 'Рецепт', unit: '', kind: 'select', options: ['железо', 'медь'], default: 'железо' }, // TZ-B9
  rElec: { label: 'Рецепт', unit: '', kind: 'select', options: ['медь', 'алюминий'], default: 'медь' },
  rAsm: { label: 'Рецепт', unit: '', kind: 'select', options: ['мотор', 'рама', 'насос'], default: 'мотор' },
  Mg: { label: 'Нагрузка генератора', unit: 'Н·м', kind: 'range', min: 100, max: 20000, step: 100, default: 1000 },
  Mslip: { label: 'Момент сброса', unit: 'Н·м', kind: 'range', min: 500, max: 20000, step: 500, default: 5000 }, // TZ-B8
  op: { label: 'Операция', unit: '', kind: 'select', options: ['зубья', 'проточка'], default: 'зубья' },
};

const HEAD_ITEMS = { in: ['L', 'R'], out: 'F' };

const BELT_ITEMS = { in: ['B', 'L', 'R'], out: 'F' };

export const COMPONENTS = {
  // ── модули станков (TZ-B7): машина собирается из них; рецепт — физический порог ──
  flywheel: {
    id: 'flywheel', name: 'Маховик', category: 'transmission', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.6, placeable: true,
    mech: { ports: { F: 1, B: 1 }, eta: 'ETA_SHAFT' }, items: null, lin: null,
    params: { m: P.fm, r: P.fr },
    desc: 'Копит энергию E = ½·J·ω² и отдаёт её на пиках нагрузки: слабый источник бьёт сильно.',
  },
  crankslider: {
    id: 'crankslider', name: 'Кривошип-шатун', category: 'transmission', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 0.8, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: null, lin: { in: null, out: 'F' },
    params: { r: P.cr },
    desc: 'Вращение → возвратный ход 2r. У мёртвой точки сила F = M/(r·sin φ) огромна.',
  },
  cam: {
    id: 'cam', name: 'Кулачок', category: 'transmission', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 0.8, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: null, lin: { in: null, out: 'F' },
    params: { h: P.ch },
    desc: 'Поднимает шток на h за полоборота (F = M·π/h) и отпускает: боёк падает с энергией m·g·h.',
  },
  screw: {
    id: 'screw', name: 'Винт', category: 'transmission', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 0.8, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: null, lin: { in: null, out: 'F' },
    params: { p: P.sp },
    desc: 'Медленно, но с огромной силой: F = 2π·M·η/p. Мелкий шаг — самоторможение.',
  },
  lever2: {
    id: 'lever2', name: 'Рычаг', category: 'transmission', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 0.7, placeable: true,
    mech: null, items: null, lin: { in: 'B', out: 'F' },
    params: { a: P.la, b: P.lb },
    desc: 'F₂ = F₁·a/b, ход — наоборот: s₂ = s₁·b/a. Работа сохраняется.',
  },
  ram: {
    id: 'ram', name: 'Плита пресса', category: 'consumer', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.2, placeable: true,
    mech: null, items: HEAD_ITEMS, lin: { in: 'B', out: null },
    params: {},
    desc: 'Штамповка руды в пластины: нужно усилие ≥ 40 кН на последних 5 см хода.',
  },
  hammerhead: {
    id: 'hammerhead', name: 'Боёк', category: 'consumer', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.4, placeable: true,
    mech: null, items: HEAD_ITEMS, lin: { in: 'B', out: null },
    params: { m: P.mb },
    desc: 'Ковка пластин в детали: нужен удар с энергией ≥ 0,5 кДж.',
  },
  bit: {
    id: 'bit', name: 'Резец', category: 'consumer', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.0, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: HEAD_ITEMS, lin: null,
    params: { op: P.op },
    desc: 'Резание: «зубья» — момент ≥ 150 Н·м при ω ≥ 3 рад/с, «проточка» — ≥ 80 Н·м при ω ≥ 8 рад/с.',
  },

  // ── TZ-B9: металлургия, электричество, сборка, ТЭЦ из блоков ──
  smelter: {
    id: 'smelter', name: 'Плавильная печь', category: 'consumer', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 2.2, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: { in: ['L', 'R'], out: 'F' },
    params: { recipe: P.rSmelt },
    desc: 'Руда и уголь в тигель, воздух — от воздуходувки на валу. Чем быстрее вал, тем больше дутья и плавок.',
  },
  electrolyzer: {
    id: 'electrolyzer', name: 'Электролизёр', category: 'consumer', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.3, placeable: true,
    mech: null, items: { in: ['L', 'R', 'B'], out: 'F' }, elec: { kind: 'use' },
    params: { recipe: P.rElec },
    desc: 'Ток выделяет металл на катоде: m = M·I·t/(z·F). Алюминий требует 48 МДж на килограмм — нужна сильная сеть.',
  },
  rollmill: {
    id: 'rollmill', name: 'Прокатный стан', category: 'consumer', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.2, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: { in: ['L', 'R'], out: 'F' },
    params: {},
    desc: 'Валки обжимают горячее железо в лист. Работа деформации W = σ·V·ln(h₀/h₁).',
  },
  wiredraw: {
    id: 'wiredraw', name: 'Волочильный стан', category: 'consumer', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.0, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: { in: ['L', 'R'], out: 'F' },
    params: {},
    desc: 'Тянет катодную медь через фильеры: сечение в 4 раза меньше — получается провод.',
  },
  assembler: {
    id: 'assembler', name: 'Сборщик', category: 'consumer', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.6, placeable: true,
    mech: null, items: { in: ['L', 'R', 'B'], out: 'F' }, elec: { kind: 'use' },
    params: { recipe: P.rAsm },
    desc: 'Собирает изделия из нескольких деталей: мотор из провода, листа и шестерни; раму; насосный агрегат.',
  },
  generator: {
    id: 'generator', name: 'Генератор', category: 'source', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.1, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: null, elec: { kind: 'gen' },
    params: { M: P.Mg },
    desc: 'Вал вращает ротор в магнитном поле: P = η·M·ω уходит в сеть. Лишнее гасит балластный реостат.',
  },
  pole: {
    id: 'pole', name: 'Опора ЛЭП', category: 'logistics', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 2.6, placeable: true,
    mech: null, items: null, elec: { kind: 'wire' },
    params: {},
    desc: 'Проводит ток к соседям и к другим опорам в пределах 5 клеток.',
  },
  tpp_boiler: {
    id: 'tpp_boiler', name: 'Котёл ТЭЦ', category: 'source', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 2.6, placeable: true,
    mech: null, items: { in: ['L', 'R', 'B'], out: null },
    params: {},
    desc: 'Часть ТЭЦ: сжигает уголь и даёт пар 540 °C. Ставится позади турбины, уголь — лентой.',
  },
  tpp_turbine: {
    id: 'tpp_turbine', name: 'Паровая турбина', category: 'source', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.4, placeable: true,
    mech: null, items: null,
    params: {},
    desc: 'Сердце ТЭЦ. Сзади — котёл, спереди — турбогенератор, сбоку — градирня. Без любого из них стоит.',
  },
  tpp_gen: {
    id: 'tpp_gen', name: 'Турбогенератор', category: 'source', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 1.3, placeable: true,
    mech: null, items: null, elec: { kind: 'gen' },
    params: {},
    desc: 'Часть ТЭЦ: ставится перед турбиной и отдаёт ток в сеть.',
  },
  tpp_tower: {
    id: 'tpp_tower', name: 'Градирня', category: 'source', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 3.4, placeable: true,
    mech: null, items: null,
    params: {},
    desc: 'Часть ТЭЦ: охлаждает пар до 40 °C. Чем холоднее «холодильник», тем выше КПД: η = 1 − T_х/T_г.',
  },

  // ── TZ-A13: ветер, испытательный стенд, освещение ──
  windmill: {
    id: 'windmill', name: 'Ветряк', category: 'source', chapter: 'sandbox',
    placeOn: ['ground'], height: 3.2, placeable: true,
    mech: { ports: { F: 1 }, eta: null }, items: null,
    params: { R: P.Rw },
    desc: 'Берёт мощность у ветра: P = Cp·½·ρ·π·R²·v³. Вдвое длиннее крылья — вчетверо больше мощности.',
  },
  brake: {
    id: 'brake', name: 'Тормоз-динамометр', category: 'consumer', chapter: 'sandbox',
    placeOn: ['ground', 'ore'], height: 0.9, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: null,
    params: { M: P.Mb },
    desc: 'Тормоз Прони: колодки держат заданный момент, а мощность машины видна как P = M·ω.',
  },
  lamp: {
    id: 'lamp', name: 'Фонарь', category: 'logistics', chapter: 'sandbox',
    placeOn: ['ground', 'ore', 'dock'], height: 2.2, placeable: true,
    mech: null, items: null, elec: { kind: 'use' },
    params: {},
    desc: 'Освещает цех вокруг себя. Берёт 100 Вт из сети: без тока не горит.',
  },

  crank: {
    id: 'crank', name: 'Ворот', category: 'source', chapter: 1,
    placeOn: ['ground', 'ore'], height: 1.0, placeable: true,
    mech: { ports: { F: 1 }, eta: null }, items: null,
    params: { R: P.R, alphaDeg: P.alphaDeg },
    desc: 'Рукоять крутится с силой F: момент M = F·R·sin α.',
  },
  hoist: {
    id: 'hoist', name: 'Шахтный подъёмник', category: 'consumer', chapter: 1,
    placeOn: ['ore'], height: 2.4, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: { in: [], out: 'F' },
    params: { m: P.m, r: P.r },
    desc: 'Поднимает бадью руды из шахты. Нужен момент m·g·r.',
  },
  storage: {
    id: 'storage', name: 'Склад', category: 'storage', chapter: 1,
    placeOn: ['ground'], height: 1.2, placeable: false,
    mech: null, items: { in: ['F', 'B', 'L', 'R'], out: null },
    params: {},
    desc: 'Принимает всё, что привезли. Цель главы считается здесь.',
  },
  shaft: {
    id: 'shaft', name: 'Вал', category: 'transmission', chapter: 1,
    placeOn: ['ground', 'ore'], height: 0.35, placeable: true,
    mech: { ports: { F: 1, B: 1 }, eta: 'ETA_SHAFT' }, items: null,
    params: {},
    desc: 'Передаёт вращение по прямой. Каждая клетка вала теряет 1 %.',
  },
  gearbox: {
    id: 'gearbox', name: 'Редуктор', category: 'transmission', chapter: 2,
    placeOn: ['ground', 'ore'], height: 0.9, placeable: true,
    mech: { ports: { B: 1, F: 'ratio' }, eta: 'ETA_GEAR' }, items: null,
    params: { z1: P.z1, z2: P.z2 },
    desc: 'Меняет скорость на момент: ω₂ = ω₁·z₁/z₂.',
  },
  clutch: {
    id: 'clutch', name: 'Муфта', category: 'transmission', chapter: 2,
    placeOn: ['ground', 'ore'], height: 0.55, placeable: true,
    mech: { ports: { F: 1, B: 1 }, eta: 'ETA_SHAFT' }, items: null,
    params: { Mslip: P.Mslip },
    desc: 'Предохранительная фрикционная муфта: если момент выше порога, размыкается на 1 с и спасает валы и зубья.',
  },
  bevel: {
    id: 'bevel', name: 'Угловой редуктор', category: 'transmission', chapter: 2,
    placeOn: ['ground', 'ore'], height: 0.8, placeable: true,
    mech: { ports: { B: 1, R: 1 }, eta: 'ETA_BEVEL' }, items: null,
    params: {},
    desc: 'Поворачивает вал на 90°.',
  },
  tee: {
    id: 'tee', name: 'Тройник вала', category: 'transmission', chapter: 2,
    placeOn: ['ground', 'ore'], height: 0.8, placeable: true,
    mech: { ports: { F: 1, B: 1, R: 1 }, eta: 'ETA_TEE' }, items: null,
    params: {},
    desc: 'Делит вращение на две ветки.',
  },
  waterwheel: {
    id: 'waterwheel', name: 'Водяное колесо', category: 'source', chapter: 2,
    placeOn: ['river'], height: 2.2, placeable: true,
    mech: { ports: { F: 1 }, eta: null }, items: null,
    params: {},
    desc: 'Медленное и очень сильное. Ставится только на реку.',
  },
  drill: {
    id: 'drill', name: 'Бур', category: 'consumer', chapter: 2,
    placeOn: ['ore'], height: 2.0, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: { in: [], out: 'F' },
    params: {},
    desc: 'Добывает руду: чем быстрее крутится, тем больше.',
  },
  belt: {
    id: 'belt', name: 'Лента', category: 'logistics', chapter: 2,
    placeOn: ['ground', 'ore'], height: 0.2, placeable: true,
    mech: null, items: BELT_ITEMS,
    params: {},
    desc: 'Везёт предметы вперёд. Принимает сзади и с боков.',
  },
  beltdrive: {
    id: 'beltdrive', name: 'Привод ленты', category: 'logistics', chapter: 2,
    placeOn: ['ground', 'ore'], height: 0.7, placeable: true,
    mech: { ports: { L: 1, R: 1 }, eta: null }, items: { in: ['B'], out: 'F' },
    params: {},
    desc: 'Крутит всю ленту. Вал подключается сбоку.',
  },
  press: {
    id: 'press', name: 'Кузнечный молот', category: 'consumer', chapter: 2,
    placeOn: ['ground'], height: 1.8, placeable: true,
    mech: { ports: { B: 1 }, eta: null }, items: { in: ['L', 'R'], out: 'F' },
    params: {},
    desc: 'Куёт детали из руды. Руда — сбоку, вал — сзади.',
  },
  steam: {
    id: 'steam', name: 'Паровая машина', category: 'source', chapter: 3,
    placeOn: ['ground'], height: 2.0, placeable: true,
    mech: { ports: { F: 1 }, eta: null }, items: { in: ['B', 'L', 'R'], out: null },
    params: { pBar: P.pBar, cutoff: P.cutoff },
    desc: 'Сжигает уголь. Ранняя отсечка экономит пар.',
  },
  coaldock: {
    id: 'coaldock', name: 'Угольная пристань', category: 'logistics', chapter: 3,
    placeOn: ['dock'], height: 0.5, placeable: false,
    mech: null, items: { in: [], out: 'F' },
    params: {},
    desc: 'Баржа привозит немного угля.',
  },
  bridge: {
    id: 'bridge', name: 'Мост', category: 'logistics', chapter: 2,
    placeOn: ['ground', 'ore'], height: 0.6, placeable: true,
    mech: { ports: { L: 1, R: 1 }, eta: 'ETA_SHAFT' }, items: { in: ['B'], out: 'F' },
    params: {},
    desc: 'Вал внизу, лента сверху — пересечение без помех.',
  },
};

/**
 * Механические порты тайла с учётом поворота и параметров.
 * @param {{type:string, rot:number, params:object}} tile
 * @returns {{dir:number, g:number}[]} g — коэффициент скорости порта
 */
export function mechPorts(tile) {
  const def = COMPONENTS[tile.type];
  if (!def || !def.mech || tile.broken || tile.open > 0) return []; // сломанная деталь или разомкнутая муфта рвут сеть (TZ-B8)
  const out = [];
  for (const [side, g] of Object.entries(def.mech.ports)) {
    let gv = g;
    if (g === 'ratio') {
      const p = tileParams(tile);
      gv = p.z1 / p.z2;
    }
    out.push({ dir: sideToDir(side, tile.rot), g: gv });
  }
  return out;
}

/**
 * Предметные порты тайла.
 * @returns {{in:number[], out:number|null}}
 */
/** Стороны, куда игрок может развернуть выход станка (13.12: «нельзя настроить, куда выходят продукты»). */
export function outSides(type) {
  const def = COMPONENTS[type];
  if (!def || !def.items || !def.items.out || NO_OUT_CHOICE.has(type)) return [];
  const mech = def.mech ? Object.keys(def.mech.ports || {}) : [];
  return ['F', 'L', 'R', 'B'].filter((s) => !mech.includes(s));
}
const NO_OUT_CHOICE = new Set(['belt', 'beltdrive', 'bridge']);

export function itemPorts(tile) {
  const def = COMPONENTS[tile.type];
  if (!def || !def.items) return { in: [], out: null };
  const want = tile.params && tile.params.out;
  if (want && def.items.out && want !== def.items.out && outSides(tile.type).includes(want)) {
    // выход повёрнут: эта сторона больше не вход, а прежний выход становится входом
    const ins = [...new Set([...def.items.in, def.items.out])].filter((s) => s !== want);
    return { in: ins.map((s) => sideToDir(s, tile.rot)), out: sideToDir(want, tile.rot) };
  }
  return {
    in: def.items.in.map((s) => sideToDir(s, tile.rot)),
    out: def.items.out ? sideToDir(def.items.out, tile.rot) : null,
  };
}

/**
 * Линейные (возвратно-поступательные) порты тайла (TZ-B7): { in: dir|null, out: dir|null }.
 * Соединяются только «шток к штоку» с соседней клеткой; в сетях валов не участвуют.
 */
export function linPorts(tile) {
  const def = COMPONENTS[tile.type];
  if (!def || !def.lin) return { in: null, out: null };
  return {
    in: def.lin.in ? sideToDir(def.lin.in, tile.rot) : null,
    out: def.lin.out ? sideToDir(def.lin.out, tile.rot) : null,
  };
}

/** Значения параметров по умолчанию: { ключ: default }. Объект общий на тип — не менять (TZ-A9). */
const DEFAULTS = new Map();
export function defaultParams(type) {
  let out = DEFAULTS.get(type);
  if (out) return out;
  const def = COMPONENTS[type];
  out = {};
  if (def) for (const [k, p] of Object.entries(def.params)) out[k] = p.default;
  DEFAULTS.set(type, out);
  return out;
}

/**
 * Параметры тайла с умолчаниями: { ...defaultParams(type), ...tile.params }. Кэш по объекту tile.params
 * (параметры заменяются целиком, а не правятся на месте), чтобы горячие циклы не создавали объекты (TZ-A9).
 * Результат только читать.
 */
const MERGED = new WeakMap();
const MERGED_NONE = new Map();
export function tileParams(tile) {
  const own = tile.params;
  if (!own) {
    let m = MERGED_NONE.get(tile.type);
    if (!m) MERGED_NONE.set(tile.type, (m = { ...defaultParams(tile.type) }));
    return m;
  }
  const c = MERGED.get(own);
  if (c && c.type === tile.type) return c.p;
  const p = { ...defaultParams(tile.type), ...own };
  MERGED.set(own, { type: tile.type, p });
  return p;
}

/** Новый тайл с параметрами по умолчанию. */
export function makeTile(type, rot = 0, params = {}) {
  return { type, rot, params: { ...defaultParams(type), ...params } };
}
