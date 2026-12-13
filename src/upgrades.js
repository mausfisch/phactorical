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
};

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
