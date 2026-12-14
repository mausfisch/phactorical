// Языки RU / EN / KK. Игра пишется по-русски; перевод накладывается поверх:
//  • DOM — MutationObserver переводит текстовые узлы и атрибуты (data-tip, placeholder, aria-label, title);
//  • холст — обёртка fillText/strokeText/measureText;
//  • числа и единицы — fmt.js спрашивает getLang().
// Словари — src/lang/: точные строки и шаблоны с {n}.
import * as en from './lang/en.js';
import * as kk from './lang/kk.js';

export const LANGUAGES = [['ru', 'Русский'], ['kk', 'Қазақша'], ['en', 'English']];
const LOCALES = { en, kk };

export function supportedLang(value) {
  return LANGUAGES.some(([id]) => id === value);
}

let lang = 'ru';
const CYR = /[А-Яа-яЁё]/;

export const UNITS = {
  'Н·м': 'N·m', 'рад/с': 'rad/s', 'рад/с²': 'rad/s²', 'Вт': 'W', 'кВт': 'kW', 'МВт': 'MW', 'кг/с': 'kg/s', 'кг/мин': 'kg/min',
  'г/мин': 'g/min', 'шт/мин': 'pcs/min', 'дет/мин': 'parts/min', 'м/с': 'm/s', 'м/с²': 'm/s²', 'кг': 'kg', 'г': 'g', 'т': 't',
  'шт': 'pcs', 'с': 's', 'мс': 'ms', 'мин': 'min', 'м': 'm', 'км': 'km', 'Н': 'N', 'кН': 'kN', 'МПа': 'MPa', 'бар': 'bar',
  'Дж': 'J', 'кДж': 'kJ', 'МДж': 'MJ', 'МДж/кг': 'MJ/kg', 'кг·м²': 'kg·m²', 'К': 'K', 'кг/м': 'kg/m', 'кг/рад': 'kg/rad', 'л': 'l',
  'в мин': 'per min', 'операций в минуту': 'ops/min',
};

export function getLang() {
  return lang;
}

/** Язык при запуске: сохранённый, иначе язык браузера. */
export function initLang(saved) {
  if (supportedLang(saved)) lang = saved;
  else {
    const nav = (typeof navigator !== 'undefined' && navigator.language) || 'ru';
    const primary = nav.toLowerCase().split('-')[0];
    lang = supportedLang(primary) ? primary : /^(be|uk)$/.test(primary) ? 'ru' : 'en';
  }
  return lang;
}

export function setLang(l) {
  lang = supportedLang(l) ? l : 'ru';
}

// ── шаблоны: «{0} из {1}» → регулярка; найденные части переводятся тоже ──
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const compiled = new Map();
function templates(locale) {
  if (compiled.has(locale)) return compiled.get(locale);
  // сначала самые конкретные (больше постоянного текста), общие вроде «{0}: {1}» — последними
  const list = LOCALES[locale].TEMPLATES.map(([ru, local]) => [ru.trim(), local.trim()]);
  list.sort((a, b) => b[0].replace(/\{\d+\}/g, '').length - a[0].replace(/\{\d+\}/g, '').length);
  const patterns = list.map(([ru, local]) => {
    const parts = ru.split(/\{\d+\}/);
    const idx = [...ru.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
    return { re: new RegExp(`^${parts.map(esc).join('(.+?)')}$`, 's'), idx, local };
  });
  compiled.set(locale, patterns);
  return patterns;
}

const cache = { en: new Map(), kk: new Map() };
const unitSets = { en: UNITS, kk: kk.UNITS };
const unitRegex = (units) => new RegExp(`^(.*?[\\d)%∞—])([\\u00a0 ]+)(${Object.keys(units).sort((a, b) => b.length - a.length).map(esc).join('|')})$`, 's');
const unitPatterns = { en: unitRegex(UNITS), kk: unitRegex(kk.UNITS) };

function core(s, locale) {
  const dict = LOCALES[locale].DICT;
  if (Object.hasOwn(dict, s)) return dict[s];
  for (const t of templates(locale)) {
    const m = t.re.exec(s);
    if (!m) continue;
    return t.local.replace(/\{(\d+)\}/g, (_, n) => tr(m[t.idx.indexOf(Number(n)) + 1] ?? '', locale));
  }
  const units = unitSets[locale];
  const u = unitPatterns[locale].exec(s);
  if (u) return `${u[1]}${u[2]}${units[u[3]]}`;
  if (Object.hasOwn(units, s)) return units[s];
  return null;
}

/** Перевести строку на текущий язык (RU — как есть). Пробелы по краям сохраняются. */
export function tr(s, locale = lang) {
  if (!Object.hasOwn(LOCALES, locale) || typeof s !== 'string' || !CYR.test(s)) return s;
  const memo = cache[locale];
  const hit = memo.get(s);
  if (hit !== undefined) return hit;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
  const out = core(m[2], locale);
  const res = out == null ? s : `${m[1]}${out}${m[3]}`;
  if (memo.size > 6000) memo.clear();
  memo.set(s, res);
  return res;
}

// ── DOM и холст ──
const ATTRS = ['data-tip', 'placeholder', 'aria-label', 'title'];

function translateNode(n) {
  if (n.nodeType === 3) {
    if (n.parentElement?.closest('[translate="no"], [data-raw]')) return;
    const v = n.nodeValue;
    if (v && CYR.test(v)) {
      const t = tr(v);
      if (t !== v) n.nodeValue = t;
    }
    return;
  }
  if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' ||
      n.closest('[translate="no"], [data-raw]')) return;
  for (const a of ATTRS) {
    const v = n.getAttribute(a);
    if (v && CYR.test(v)) {
      const t = tr(v);
      if (t !== v) n.setAttribute(a, t);
    }
  }
  for (let c = n.firstChild; c; c = c.nextSibling) translateNode(c);
}

/** Перевод DOM и Canvas на выбранном языке. Вызывается при запуске. */
export function installTranslator() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  if (lang === 'ru') return;
  translateNode(document.body);
  const obs = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') translateNode(m.target);
      else if (m.type === 'attributes') translateNode(m.target);
      else for (const n of m.addedNodes) translateNode(n);
    }
  });
  obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  const P = globalThis.CanvasRenderingContext2D && globalThis.CanvasRenderingContext2D.prototype;
  if (P && !P.__i18n) {
    P.__i18n = true;
    for (const f of ['fillText', 'strokeText', 'measureText']) {
      const orig = P[f];
      P[f] = function (text, ...rest) {
        return orig.call(this, typeof text === 'string' ? tr(text) : text, ...rest);
      };
    }
  }
}
