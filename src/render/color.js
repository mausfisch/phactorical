// Цвет в OKLCH (docs/DESIGN.md §2.2, §3). Владелец — TZ-A6.
// Формулы OKLab — Björn Ottosson (2020). Чистые функции, без DOM.

const toLin = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const toGam = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);

function labToLinear(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function linearToLab(r, g, b) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const EPS = 1e-4;
const inGamut = (rgb) => rgb.every((x) => x >= -EPS && x <= 1 + EPS);
const hex2 = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0');

/**
 * Цвет из OKLCH. Вне sRGB хрома уменьшается (тон и светлота сохраняются).
 * @param {number} L 0..1  @param {number} C 0..~0.37  @param {number} H градусы
 * @param {number} [alpha] если задано и < 1 — строка rgba(…)
 */
export function oklch(L, C, H, alpha) {
  const h = (H * Math.PI) / 180;
  const lin = (c) => labToLinear(L, c * Math.cos(h), c * Math.sin(h));
  let rgb = lin(C);
  if (!inGamut(rgb)) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(lin(mid))) lo = mid;
      else hi = mid;
    }
    rgb = lin(lo);
  }
  const g = rgb.map(toGam);
  if (alpha !== undefined && alpha < 1) {
    const [r, gg, b] = g.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255));
    return `rgba(${r},${gg},${b},${alpha})`;
  }
  return `#${g.map(hex2).join('')}`;
}

/** '#rgb' | '#rrggbb' | 'rgb(…)' | 'rgba(…)' → [r, g, b, a] (0..255, a 0..1). */
export function parseColor(color) {
  if (color.startsWith('#')) {
    let h = color.slice(1);
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const p = color.match(/[\d.]+/g).map(Number);
  return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
}

/** Цвет → { L, C, H } (H в градусах 0..360). */
export function toOklch(color) {
  const [r, g, b] = parseColor(color).map((x, i) => (i < 3 ? toLin(x / 255) : x));
  const [L, a, bb] = linearToLab(r, g, b);
  const C = Math.hypot(a, bb);
  let H = (Math.atan2(bb, a) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { L, C, H };
}

function luminance(color) {
  const [r, g, b] = parseColor(color).map((x) => toLin(x / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Контраст по WCAG 2 (1..21). Цвета непрозрачные (полупрозрачный — сначала over). */
export function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Полупрозрачный цвет поверх непрозрачного фона → '#rrggbb'. */
export function over(color, bg) {
  const [r, g, b, a] = parseColor(color);
  const [R, G, B] = parseColor(bg);
  const mix = (f, k) => Math.round(f * a + k * (1 - a)).toString(16).padStart(2, '0');
  return `#${mix(r, R)}${mix(g, G)}${mix(b, B)}`;
}

/** Расстояние между цветами в OKLab (ΔE_ok; ~0.02 — едва заметно). */
export function deltaE(a, b) {
  const lab = (c) => {
    const [r, g, bb] = parseColor(c).map((x) => toLin(x / 255));
    return linearToLab(r, g, bb);
  };
  const p = lab(a);
  const q = lab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
