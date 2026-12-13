// Модульные улучшения деталей (TZ-A13). Как и рецепты — не «бонусы», а физика: каждое меняет
// одну величину в решателе (КПД, предел текучести, теплоотдачу) и вид модели.
// Хранятся в tile.params.mods — строка «id,id»: копирование, чертежи, сохранение и отмена работают как есть.
// У детали SLOTS гнёзд.

import { COMPONENTS } from './components.js';

export const SLOTS = 2;

const SHAFTLIKE = ['shaft', 'bridge', 'tee', 'flywheel', 'bevel'];
const GEARED = ['gearbox', 'bevel', 'tee'];
const ROTATING = ['shaft', 'bridge', 'tee', 'bevel', 'gearbox', 'clutch', 'flywheel', 'beltdrive'];

/**
 * id → { name, short, what (что меняет), why (откуда число), formula, applies: типы, glyph }.
 * Числа — справочные: μ подшипника скольжения со смазкой 0,06 (FRICTION.steel_steel_oiled),
 * качения ≈ 0,002; сталь 40Х после улучшения σт ≈ 785 МПа, τт ≈ 0,58·σт.
 */
export const UPGRADES = {
  bearings: {
    id: 'bearings', name: 'Подшипники качения', short: 'Подшипники',
    what: 'Потери в детали × 0,4',
    why: 'Шарики катятся, а не скользят: μ ≈ 0,002 вместо 0,06 у втулки со смазкой. Остаются потери в зацеплении и уплотнениях.',
    formula: 'η′ = 1 − 0,4·(1 − η)',
    applies: ROTATING,
  },
  alloy: {
    id: 'alloy', name: 'Легированная сталь 40Х', short: 'Сталь 40Х',
    what: 'Предел: вал τт 144 → 455 МПа, зубья σт 150 → 785 МПа',
    why: 'Хром и закалка с отпуском поднимают предел текучести в 3 раза против обычной стали и в 5 — против чугуна.',
    formula: 'τ = 16·M/(π·d³) ≤ τт',
    applies: [...new Set([...SHAFTLIKE, ...GEARED, 'clutch'])],
  },
  fins: {
    id: 'fins', name: 'Рёбра охлаждения', short: 'Рёбра',
    what: 'Теплоотдача h·A × 3',
    why: 'Рёбра втрое увеличивают площадь, с которой воздух уносит тепло трения: деталь остывает быстрее и не клинит.',
    formula: 'P = h·A·(T − T₀)',
    applies: ROTATING,
  },
  // 13.12 (просьба человека): улучшения должны давать выработку, а не только беречь детали
  carbide: {
    id: 'carbide', name: 'Твёрдосплавные зубья', short: 'Твёрдый сплав',
    what: 'Добыча бура × 1,6 при той же мощности',
    why: 'Карбид вольфрама вдвое твёрже стали: зуб не тупится и за оборот снимает больше породы. Момент тот же — значит, на килограмм уходит меньше джоулей.',
    formula: 'ṁ = 1,6·c·ω',
    applies: ['drill'],
  },
  buckets: {
    id: 'buckets', name: 'Ковши вместо лопаток', short: 'Ковши',
    what: 'Момент колеса × 1,8',
    why: 'Плоская лопатка гасит струю, ковш разворачивает её назад: импульс меняется почти вдвое (колесо Пелтона).',
    formula: 'M₀ = ρQvr·(1 + cos β)',
    applies: ['waterwheel'],
  },
  airfoil: {
    id: 'airfoil', name: 'Профильные лопасти', short: 'Профиль',
    what: 'Cp 0,35 → 0,47',
    why: 'Лопасть-крыло работает подъёмной силой, а не напором: ветряк снимает больше энергии ветра. Потолок — предел Беца 0,59.',
    formula: 'P = Cp·½ρπR²v³',
    applies: ['windmill'],
  },
};

/** Множитель добычи бура. */
export function drillFactor(tile) {
  return hasMod(tile, 'carbide') ? 1.6 : 1;
}

/** Множитель момента водяного колеса: ковш разворачивает струю, β ≈ 165° → (1 + cos 15°)·0,9 ≈ 1,8. */
export function wheelFactor(tile) {
  return hasMod(tile, 'buckets') ? 1.8 : 1;
}

/** Коэффициент мощности ветряка (null — по умолчанию). */
export function windCp(tile) {
  return hasMod(tile, 'airfoil') ? 0.47 : null;
}

/** Какие улучшения подходят типу детали. */
export function upgradesFor(type) {
  if (!COMPONENTS[type]) return [];
  return Object.values(UPGRADES).filter((u) => u.applies.includes(type));
}

/** Установленные улучшения детали (массив id, в порядке установки). */
export function modsOf(tile) {
  const m = tile && tile.params && tile.params.mods;
  return m ? String(m).split(',').filter((id) => UPGRADES[id]) : [];
}

/** Стоит ли улучшение id. Без выделения памяти: горячие циклы решателя. */
export function hasMod(tile, id) {
  const m = tile && tile.params && tile.params.mods;
  if (!m) return false;
  const s = String(m);
  const i = s.indexOf(id);
  if (i < 0) return false;
  const end = i + id.length;
  return (i === 0 || s[i - 1] === ',') && (end === s.length || s[end] === ',');
}

/**
 * Поставить или снять улучшение. Параметры заменяются целиком (кэш tileParams — по объекту).
 * @returns {{ ok: boolean, reason?: string, mods: string[] }}
 */
export function toggleMod(tile, id) {
  const cur = modsOf(tile);
  if (cur.includes(id)) {
    const mods = cur.filter((m) => m !== id);
    tile.params = { ...(tile.params || {}), mods: mods.join(',') };
    if (!mods.length) delete tile.params.mods;
    return { ok: true, mods };
  }
  if (!UPGRADES[id] || !UPGRADES[id].applies.includes(tile.type)) return { ok: false, reason: 'Этой детали не подходит', mods: cur };
  if (cur.length >= SLOTS) return { ok: false, reason: `Гнёзд только ${SLOTS}: сначала сними одно улучшение`, mods: cur };
  const mods = [...cur, id];
  tile.params = { ...(tile.params || {}), mods: mods.join(',') };
  return { ok: true, mods };
}

/** КПД детали с улучшениями. */
export function upgradedEta(tile, eta) {
  return hasMod(tile, 'bearings') ? 1 - 0.4 * (1 - eta) : eta;
}

/** Множитель теплоотдачи. */
export function finsFactor(tile) {
  return hasMod(tile, 'fins') ? 3 : 1;
}
