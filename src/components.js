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
  pBar: { label: 'Давление котла', unit: 'бар', kind: 'select', options: [2, 4, 6], default: 4 },
  cutoff: { label: 'Отсечка', unit: '', kind: 'range', min: 0.1, max: 1, step: 0.05, default: 1 },
};

const BELT_ITEMS = { in: ['B', 'L', 'R'], out: 'F' };

export const COMPONENTS = {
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
    desc: 'Передаёт вращение по прямой. Каждый тайл теряет 1 %.',
  },
  gearbox: {
    id: 'gearbox', name: 'Редуктор', category: 'transmission', chapter: 2,
    placeOn: ['ground', 'ore'], height: 0.9, placeable: true,
    mech: { ports: { B: 1, F: 'ratio' }, eta: 'ETA_GEAR' }, items: null,
    params: { z1: P.z1, z2: P.z2 },
    desc: 'Меняет скорость на момент: ω₂ = ω₁·z₁/z₂.',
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
  if (!def || !def.mech) return [];
  const out = [];
  for (const [side, g] of Object.entries(def.mech.ports)) {
    let gv = g;
    if (g === 'ratio') {
      const p = { ...defaultParams(tile.type), ...(tile.params || {}) };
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
export function itemPorts(tile) {
  const def = COMPONENTS[tile.type];
  if (!def || !def.items) return { in: [], out: null };
  return {
    in: def.items.in.map((s) => sideToDir(s, tile.rot)),
    out: def.items.out ? sideToDir(def.items.out, tile.rot) : null,
  };
}

/** Значения параметров по умолчанию: { ключ: default }. */
export function defaultParams(type) {
  const def = COMPONENTS[type];
  const out = {};
  if (!def) return out;
  for (const [k, p] of Object.entries(def.params)) out[k] = p.default;
  return out;
}

/** Новый тайл с параметрами по умолчанию. */
export function makeTile(type, rot = 0, params = {}) {
  return { type, rot, params: { ...defaultParams(type), ...params } };
}
