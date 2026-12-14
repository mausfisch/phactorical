// Форматирование чисел для интерфейса. Десятичная запятая, неразрывные пробелы.
// Разделитель число–единица: U+00A0; разряды: U+202F; минус: U+2212.

import { getLang, tr, UNITS } from './i18n.js';

const NBSP = ' ';
const NNBSP = ' ';
const MINUS = '−';

/**
 * Число со значащими цифрами и единицей.
 * @param {number} value
 * @param {string} [unit]
 * @param {number} [digits] значащих цифр
 * @returns {string} напр. fmt(0.96307,'рад/с') → '0,963 рад/с'
 */
export function fmt(value, unit = '', digits = 3) {
  if (Number.isNaN(value) || typeof value !== 'number') return '—';
  let s;
  if (value === Infinity) s = '∞';
  else if (value === -Infinity) s = MINUS + '∞';
  else if (value === 0) s = '0';
  else {
    s = value.toPrecision(digits);
    if (s.includes('e')) {
      const n = Number(s);
      const mag = Math.floor(Math.log10(Math.abs(n)));
      // малые: столько знаков после запятой, сколько нужно для digits значащих; большие — целые
      s = mag < 0 ? n.toFixed(Math.min(20, digits - 1 - mag)) : n.toFixed(0);
    }
    const neg = s.startsWith('-');
    if (neg) s = s.slice(1);
    let [int, frac] = s.split('.');
    if (int.length > 3) int = int.replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
    s = (neg ? MINUS : '') + int + (frac ? ',' + frac : '');
  }
  if (getLang() === 'en') {
    // TZ-A24: 1,234.5 kg/min
    s = s.replace(',', '.').replace(new RegExp(NNBSP, 'g'), ',');
    return unit ? s + NBSP + (UNITS[unit] || unit) : s;
  }
  return unit ? s + NBSP + tr(unit) : s;
}

/** Доля → целые проценты: 0.78 → '78 %'. */
export function fmtPct(x) {
  if (Number.isNaN(x) || typeof x !== 'number') return '—';
  if (!Number.isFinite(x)) return fmt(x, '%');
  const p = Math.round(x * 100);
  return (p < 0 ? MINUS : '') + Math.abs(p) + NBSP + '%';
}

/** В секунду → в минуту: fmtPerMin(4/60,'дет/мин') → '4,00 дет/мин'. */
export function fmtPerMin(perSec, unit) {
  return fmt(perSec * 60, unit);
}

/** Радианы → градусы. */
export function deg(r) {
  return (r * 180) / Math.PI;
}

/** Градусы → радианы. */
export function rad(d) {
  return (d * Math.PI) / 180;
}
