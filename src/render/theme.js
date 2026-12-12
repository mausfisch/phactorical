// Темы оформления: все цвета, материалы, параметры анимаций и света (docs/STYLE.md).
// Владелец — TZ-A5 (цвета переведены на OKLCH в TZ-A6). Чтобы поменять внешний вид — правь значения здесь.
import { oklch } from './color.js';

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

// Цвета задаются в OKLCH (L 0..1, C хрома, H тон°) — см. docs/DESIGN.md §2.2, §3.
// Три роли цвета: краска (categories), свет (status), чернила (overlay-векторы).
const GRAPHITE = 255; // тон нейтральных серых «Абстракции»
const g = (L, a) => oklch(L, 0.006, GRAPHITE, a);
const BLUE = 258; // тон «Чертежа»
const bp = (L, C, a) => oklch(L, C, BLUE, a);

/** Пять категорий одной светлоты и хромы — меняется только тон. */
const cats = (L, C) => ({
  source: oklch(L, C, 160),
  transmission: oklch(L, C, 85),
  consumer: oklch(L, C, 40),
  logistics: oklch(L, C, 235),
  storage: oklch(L, C, 300),
});

const ABSTRACT_TEXT = oklch(0.96, 0.004, 90);
const ABSTRACT_STALLED = oklch(0.66, 0.22, 27);
const ABSTRACT_ORE = oklch(0.7, 0.12, 50);

const BLUE_TEXT = oklch(0.95, 0.02, 250);
const BLUE_STALLED = oklch(0.68, 0.2, 25);
const BLUE_ORE = oklch(0.8, 0.11, 60);

export const THEMES = {
  abstract: {
    id: 'abstract',
    name: 'Абстракция',
    bg: g(0.3),
    ground: { top: g(0.355), line: oklch(1, 0, 0, 0.07), edgeLeft: g(0.25), edgeRight: g(0.22), grid: 'dots' },
    terrain: {
      ore: { base: g(0.355), dot: ABSTRACT_ORE },
      river: { base: oklch(0.5, 0.09, 245), streak: oklch(1, 0, 0, 0.22) },
      rock: { top: g(0.32), side: g(0.25) },
      dock: { base: oklch(0.42, 0.03, 60), plank: oklch(0, 0, 0, 0.22) },
    },
    faceShade: { left: 0.86, right: 0.72 },
    materials: {
      body: { base: ABSTRACT_TEXT },
      body2: { base: oklch(0.86, 0.004, 90) },
      dark: { base: g(0.42) },
      belt: { base: g(0.45) },
      metal: { base: oklch(0.84, 0.006, GRAPHITE) },
      hole: { base: g(0.16) },
      coal: { base: oklch(0.17, 0.002, 90) },
      glass: { base: '#ffffff' },
      fire: { base: oklch(0.8, 0.16, 60) },
      off: { base: g(0.64) },
    },
    categories: cats(0.8, 0.1),
    items: { ore: ABSTRACT_ORE, coal: oklch(0.17, 0.002, 90), parts: oklch(0.97, 0.004, 90) },
    status: { ok: oklch(0.8, 0.17, 150), stalled: ABSTRACT_STALLED, warn: oklch(0.85, 0.16, 80), off: g(0.55) },
    stroke: { edge: oklch(1, 0, 0, 0.55), edgeWidth: 1, line: 1.6 },
    overlay: {
      power: oklch(0.9, 0.15, 100),
      velocity: oklch(0.82, 0.14, 215),
      force: oklch(0.72, 0.21, 350),
      torque: oklch(0.87, 0.18, 128),
      label: g(0.2, 0.9),
      text: ABSTRACT_TEXT,
      inset: g(0.2, 0.84),
      line: oklch(1, 0, 0, 0.18),
    },
    ui: {
      panel: g(0.215, 0.94),
      line: oklch(1, 0, 0, 0.08),
      text: ABSTRACT_TEXT,
      muted: oklch(0.74, 0.008, GRAPHITE),
      onText: g(0.22),
      danger: ABSTRACT_STALLED,
    },
    anim: { ...ANIM },
    light: {
      enabled: true,
      dir: [-0.2, 0.5, 0.85],
      ambient: 0.66,
      intensity: 0.4,
      tint: [1.0, 0.98, 0.95],
      shadow: 0.28,
      shadowLen: 26,
      vignette: 0.26,
      resolution: 0.5,
    },
  },

  blueprint: {
    id: 'blueprint',
    name: 'Чертёж',
    bg: bp(0.26, 0.06),
    ground: { top: bp(0.31, 0.06), line: oklch(0.8, 0.08, 250, 0.16), edgeLeft: bp(0.22, 0.06), edgeRight: bp(0.19, 0.06), grid: 'lines' },
    terrain: {
      ore: { base: bp(0.31, 0.06), dot: BLUE_ORE },
      river: { base: oklch(0.4, 0.09, 250), streak: oklch(0.88, 0.06, 240, 0.3) },
      rock: { top: bp(0.24, 0.05), side: bp(0.18, 0.05) },
      dock: { base: oklch(0.36, 0.03, 260), plank: oklch(0, 0, 0, 0.25) },
    },
    faceShade: { left: 0.84, right: 0.68 },
    materials: {
      body: { base: oklch(0.91, 0.04, 250) },
      body2: { base: oklch(0.82, 0.06, 250) },
      dark: { base: bp(0.4, 0.07) },
      belt: { base: bp(0.36, 0.07) },
      metal: { base: oklch(0.95, 0.02, 250) },
      hole: { base: bp(0.14, 0.03) },
      coal: { base: bp(0.15, 0.02) },
      glass: { base: '#ffffff' },
      fire: { base: oklch(0.87, 0.12, 75) },
      off: { base: bp(0.55, 0.05) },
    },
    categories: cats(0.84, 0.1),
    items: { ore: BLUE_ORE, coal: bp(0.15, 0.02), parts: '#ffffff' },
    status: { ok: oklch(0.86, 0.16, 160), stalled: BLUE_STALLED, warn: oklch(0.88, 0.14, 85), off: bp(0.55, 0.05) },
    stroke: { edge: oklch(0.93, 0.04, 245, 0.8), edgeWidth: 1.2, line: 1.4 },
    overlay: {
      power: oklch(0.92, 0.14, 100),
      velocity: oklch(0.85, 0.13, 210),
      force: oklch(0.76, 0.19, 345),
      torque: oklch(0.9, 0.17, 130),
      label: bp(0.18, 0.05, 0.9),
      text: BLUE_TEXT,
      inset: bp(0.18, 0.05, 0.86),
      line: oklch(0.85, 0.06, 250, 0.22),
    },
    ui: {
      panel: bp(0.2, 0.05, 0.94),
      line: oklch(0.85, 0.06, 250, 0.12),
      text: BLUE_TEXT,
      muted: oklch(0.76, 0.05, 250),
      onText: bp(0.2, 0.05),
      danger: BLUE_STALLED,
    },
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

/** CSS-переменные интерфейса из темы (docs/DESIGN.md §3). */
export function themeCssVars(t = active) {
  const v = {
    '--bg': t.bg,
    '--panel': t.ui.panel,
    '--line': t.ui.line,
    '--text': t.ui.text,
    '--muted': t.ui.muted,
    '--on-text': t.ui.onText,
    '--danger': t.ui.danger,
  };
  for (const [k, c] of Object.entries(t.categories)) v[`--${k}`] = c;
  for (const k of ['ok', 'stalled', 'warn', 'off']) v[`--${k}`] = t.status[k];
  for (const k of ['power', 'velocity', 'force', 'torque']) v[`--v-${k}`] = t.overlay[k];
  return v;
}

/** Записать переменные темы в :root (только в браузере). */
export function applyCssVars(t = active) {
  if (typeof document === 'undefined') return;
  const st = document.documentElement.style;
  for (const [k, c] of Object.entries(themeCssVars(t))) st.setProperty(k, c);
}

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
