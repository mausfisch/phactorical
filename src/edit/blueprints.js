// Чертежи — сохранённые машины игрока (TZ-A8 T4). localStorage — только внутри функций.
import { COMPONENTS } from '../components.js';

const KEY = 'phactorical.blueprints';
const PREFIX = 'PHX1:';

/** Чертёж из буфера выделения. */
export function toBlueprint(clip, name, created = Date.now()) {
  return { v: 1, name: String(name || 'Чертёж'), w: clip.w, h: clip.h, tiles: clip.tiles.map((t) => ({ ...t })), created };
}

/** Буфер из чертежа (для вставки). */
export function clipOf(bp) {
  return { w: bp.w, h: bp.h, tiles: bp.tiles.map((t) => ({ ...t, params: { ...(t.params || {}) } })) };
}

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64decode(s) {
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** Строка, которой можно поделиться в чате: 'PHX1:' + base64(JSON). */
export function encodeBlueprint(bp) {
  return PREFIX + b64encode(JSON.stringify(bp));
}

/** Разбор строки. Никогда не бросает: { ok, bp } или { ok: false, error }. */
export function decodeBlueprint(str) {
  const s = String(str || '').trim();
  if (!s.startsWith(PREFIX)) return { ok: false, error: 'Это не строка чертежа: она должна начинаться с PHX1:' };
  let bp;
  try {
    bp = JSON.parse(b64decode(s.slice(PREFIX.length)));
  } catch {
    return { ok: false, error: 'Строка чертежа повреждена — скопируйте её целиком' };
  }
  if (!bp || bp.v !== 1) return { ok: false, error: 'Неизвестная версия чертежа' };
  if (!(bp.w >= 1 && bp.h >= 1 && bp.w <= 64 && bp.h <= 64) || !Array.isArray(bp.tiles)) return { ok: false, error: 'В чертеже неверный размер' };
  for (const t of bp.tiles) {
    if (!COMPONENTS[t.type]) return { ok: false, error: `В чертеже неизвестная деталь «${t.type}»` };
    if (!(t.dx >= 0 && t.dy >= 0 && t.dx < bp.w && t.dy < bp.h) || ![0, 1, 2, 3].includes(t.rot)) return { ok: false, error: 'В чертеже деталь вне рамки' };
  }
  return { ok: true, bp };
}

/** Все сохранённые чертежи. */
export function loadBlueprints() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list.filter((b) => b && b.v === 1) : [];
  } catch {
    return [];
  }
}

export function saveBlueprints(list) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

// ── Образцы (TZ-B9): готовые узлы завода. Их нельзя удалить, но можно поставить и разобрать. ──
const B = (dx, dy, type, rot = 0, params) => ({ dx, dy, type, rot, ...(params ? { params } : {}) });

export const PRESET_BLUEPRINTS = [
  {
    v: 1, preset: true, name: 'ТЭЦ на угле', w: 6, h: 2,
    note: 'Подъёмник — на угольный пласт. Котёл позади турбины, турбогенератор спереди, градирня сбоку.',
    tiles: [B(0, 1, 'windmill'), B(1, 1, 'hoist'), B(2, 1, 'tpp_boiler'), B(3, 1, 'tpp_turbine'), B(4, 1, 'tpp_gen'), B(3, 0, 'tpp_tower'), B(5, 1, 'pole')],
  },
  {
    v: 1, preset: true, name: 'Плавка железа', w: 4, h: 5,
    note: 'Верхний подъёмник — на железную руду, нижний — на угольный пласт. Печь дует от ветряка слева.',
    tiles: [B(2, 0, 'windmill', 1), B(2, 1, 'hoist', 1), B(1, 2, 'windmill'), B(2, 2, 'smelter'), B(2, 3, 'hoist', 3), B(2, 4, 'windmill', 3), B(3, 2, 'storage')],
  },
  {
    v: 1, preset: true, name: 'Генератор и свет', w: 4, h: 2,
    note: 'Ветряк крутит генератор; фонари горят, пока хватает тока.',
    tiles: [B(0, 0, 'windmill'), B(1, 0, 'generator', 0, { M: 500 }), B(2, 0, 'lamp'), B(1, 1, 'lamp'), B(3, 0, 'pole')],
  },
];
