// Темы оформления: все цвета, материалы, параметры анимаций и света (docs/STYLE.md).
// Владелец — TZ-A5. Чтобы поменять внешний вид — правь значения здесь.

const ANIM = {
  omegaTau: 0.3, // с — разгон/торможение вращения на экране
  maxSpin: 12, // рад/с — потолок видимого вращения
  popDur: 0.42, // с — «пружинка» при установке
  popOvershoot: 1.7, // сила перелёта пружинки
  removeDur: 0.25, // с — исчезновение при удалении
  rotDur: 0.18, // с — плавный поворот на 90°
  shakeDur: 0.45, // с — встряска при остановке
  shakeAmp: 0.05, // клетки
  hoverLift: 0.18, // единицы высоты — подъём под курсором
  hoverTau: 0.08, // с
  beltVisual: 3, // ускорение лент на экране
  pulseHz: 1.5, // пульс индикатора «встал»
};

export const THEMES = {
  abstract: {
    id: 'abstract',
    name: 'Абстракция',
    bg: '#23252a',
    ground: { top: '#30333a', line: 'rgba(255,255,255,0.05)', edgeLeft: '#1d1f23', edgeRight: '#18191c', grid: 'dots' },
    terrain: {
      ore: { base: '#30333a', dot: '#d0804f' },
      river: { base: '#2d5f8f', streak: 'rgba(255,255,255,0.2)' },
      rock: { top: '#2a2d33', side: '#1c1e22' },
      dock: { base: '#4a4038', plank: 'rgba(0,0,0,0.22)' },
    },
    faceShade: { left: 0.86, right: 0.72 },
    materials: {
      body: { base: '#f0efeb' },
      body2: { base: '#d6d5d0' },
      dark: { base: '#454951' },
      belt: { base: '#4b4f57' },
      metal: { base: '#c9cbd0' },
      hole: { base: '#121316' },
      coal: { base: '#18181a' },
      glass: { base: '#ffffff' },
      fire: { base: '#ff9a3c' },
      off: { base: '#8e9096' },
    },
    categories: { source: '#4cc38a', transmission: '#f0b429', consumer: '#ef6f4a', logistics: '#4fa3e0', storage: '#a78bfa' },
    items: { ore: '#d0804f', coal: '#141414', parts: '#f7f7f2' },
    status: { ok: '#4cd98f', stalled: '#ff4d4d', warn: '#ffb020', off: '#6b6e75' },
    stroke: { edge: 'rgba(255,255,255,0.55)', edgeWidth: 1, line: 1.6 },
    overlay: { power: '#ffd84d', velocity: '#4fd1ff', force: '#ff7ad9', torque: '#b7ff4f', label: 'rgba(18,20,24,0.88)', text: '#f2f2ef', inset: 'rgba(18,20,24,0.82)' },
    anim: { ...ANIM },
    light: {
      enabled: true,
      dir: [-0.2, 0.5, 0.85],
      ambient: 0.64,
      intensity: 0.4,
      tint: [1.0, 0.98, 0.95],
      shadow: 0.28,
      shadowLen: 26,
      vignette: 0.28,
      resolution: 0.5,
    },
  },

  blueprint: {
    id: 'blueprint',
    name: 'Чертёж',
    bg: '#0f1f3a',
    ground: { top: '#16294a', line: 'rgba(140,190,255,0.14)', edgeLeft: '#0b1830', edgeRight: '#081226', grid: 'lines' },
    terrain: {
      ore: { base: '#16294a', dot: '#ffb36b' },
      river: { base: '#1b3f70', streak: 'rgba(160,210,255,0.3)' },
      rock: { top: '#0f1d38', side: '#081022' },
      dock: { base: '#2e3a52', plank: 'rgba(0,0,0,0.25)' },
    },
    faceShade: { left: 0.84, right: 0.68 },
    materials: {
      body: { base: '#cfe3ff' },
      body2: { base: '#a9c7f0' },
      dark: { base: '#29426b' },
      belt: { base: '#22385c' },
      metal: { base: '#e6f1ff' },
      hole: { base: '#060c18' },
      coal: { base: '#0b0f18' },
      glass: { base: '#ffffff' },
      fire: { base: '#ffcf7a' },
      off: { base: '#5d6f8c' },
    },
    categories: { source: '#5ef2b0', transmission: '#ffd66b', consumer: '#ff8a6b', logistics: '#7cc8ff', storage: '#c3a6ff' },
    items: { ore: '#ffb36b', coal: '#0b0f18', parts: '#ffffff' },
    status: { ok: '#5ef2b0', stalled: '#ff5c5c', warn: '#ffd66b', off: '#5d6f8c' },
    stroke: { edge: 'rgba(220,238,255,0.8)', edgeWidth: 1.2, line: 1.4 },
    overlay: { power: '#ffe27a', velocity: '#8fe0ff', force: '#ff9be3', torque: '#c8ff7a', label: 'rgba(6,14,30,0.88)', text: '#e8f2ff', inset: 'rgba(6,14,30,0.85)' },
    anim: { ...ANIM },
    light: {
      enabled: true,
      dir: [-0.25, 0.45, 0.86],
      ambient: 0.66,
      intensity: 0.38,
      tint: [0.92, 0.96, 1.05],
      shadow: 0.22,
      shadowLen: 22,
      vignette: 0.4,
      resolution: 0.5,
    },
  },
};

const DEFAULT = 'abstract';
let active = THEMES[DEFAULT];
let version = 1;

/** Активная тема. */
export function getTheme() {
  return active;
}

/** Включить тему по id (неизвестный id → тема по умолчанию). */
export function setTheme(name) {
  active = THEMES[name] || THEMES[DEFAULT];
  version++;
  return active;
}

/** Номер версии темы: меняется при каждом setTheme (для сброса кэшей значков и т.п.). */
export function themeVersion() {
  return version;
}

export function listThemes() {
  return Object.values(THEMES).map((t) => ({ id: t.id, name: t.name }));
}

/** Цвет hex/rgb, умноженный на k (0..1+). */
export function shade(color, k) {
  let r;
  let g;
  let b;
  if (color.startsWith('#')) {
    const n = parseInt(color.slice(1), 16);
    r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255;
  } else {
    [r, g, b] = color.match(/[\d.]+/g).map(Number);
  }
  const c = (x) => Math.max(0, Math.min(255, Math.round(x * k)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

/** Цвета граней материала { top, left, right } (left/right — из материала или затемнение base). */
export function faceColors(mat, theme = active) {
  return {
    top: mat.base,
    left: mat.left || shade(mat.base, theme.faceShade.left),
    right: mat.right || shade(mat.base, theme.faceShade.right),
  };
}

/**
 * Материал по имени из модели.
 * @param {string} name 'body' | 'accent' | 'status' | 'item.ore' | …
 * @param {{category?:string, status?:string, dim?:boolean}} ctx
 * @returns {{base:string, left?:string, right?:string}}
 */
export function materialFor(name, ctx = {}, theme = active) {
  let base;
  if (name === 'accent') base = ctx.dim ? theme.materials.off.base : theme.categories[ctx.category] || theme.categories.transmission;
  else if (name === 'status') base = theme.status[ctx.status] || theme.status.off;
  else if (name.startsWith('item.')) base = theme.items[name.slice(5)] || theme.items.ore;
  else {
    const m = theme.materials[name] || theme.materials.body;
    if (!ctx.dim) return m;
    base = m.base;
    return { base: shade(base, 0.72) };
  }
  return { base };
}
