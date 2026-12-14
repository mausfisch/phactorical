// Языки RU / EN / KK (TZ-A24; казахский — 14.12). Игра пишется по-русски; перевод накладывается поверх:
//  • DOM — MutationObserver переводит текстовые узлы и атрибуты (data-tip, placeholder, aria-label, title);
//  • холст — обёртка fillText/strokeText/measureText;
//  • числа и единицы — fmt.js спрашивает getLang().
// Словари — src/lang/en.js и src/lang/kk.js: точные строки и шаблоны с {n}. Нет строки в словаре — остаётся
// русский текст (для KK это нормально: казахстанский игрок прочтёт). Без DOM на верхнем уровне модуля.
import * as EN from './lang/en.js';
import * as KK from './lang/kk.js';

const LANGS = { en: EN, kk: KK };
export const LANG_LIST = ['ru', 'kk', 'en'];

let lang = 'ru';
const CYR = /[А-Яа-яЁё]/;

const UNITS_EN = {
  'Н·м': 'N·m', 'рад/с': 'rad/s', 'рад/с²': 'rad/s²', 'Вт': 'W', 'кВт': 'kW', 'МВт': 'MW', 'кг/с': 'kg/s', 'кг/мин': 'kg/min',
  'г/мин': 'g/min', 'шт/мин': 'pcs/min', 'дет/мин': 'parts/min', 'м/с': 'm/s', 'м/с²': 'm/s²', 'кг': 'kg', 'г': 'g', 'т': 't',
  'шт': 'pcs', 'с': 's', 'мс': 'ms', 'мин': 'min', 'м': 'm', 'км': 'km', 'Н': 'N', 'кН': 'kN', 'МПа': 'MPa', 'бар': 'bar',
  'Дж': 'J', 'кДж': 'kJ', 'МДж': 'MJ', 'МДж/кг': 'MJ/kg', 'кг·м²': 'kg·m²', 'К': 'K', 'кг/м': 'kg/m', 'кг/рад': 'kg/rad', 'л': 'l',
  'в мин': 'per min', 'операций в минуту': 'ops/min',
};
export const UNITS = UNITS_EN; // fmt.js на EN
const unitsOf = (l) => (l === 'en' ? UNITS_EN : (LANGS[l] && LANGS[l].UNITS) || {});
const dictOf = () => LANGS[lang] || null;

export function getLang() {
  return lang;
}

/** Язык при запуске: сохранённый, иначе язык браузера (русский и казахский — RU, остальное — EN). */
export function initLang(saved) {
  if (LANG_LIST.includes(saved)) lang = saved;
  else {
    const nav = (typeof navigator !== 'undefined' && navigator.language) || 'ru';
    lang = /^kk/i.test(nav) ? 'kk' : /^(ru|be|uk)/i.test(nav) ? 'ru' : 'en';
  }
  return lang;
}

export function setLang(l) {
  lang = LANG_LIST.includes(l) ? l : 'ru';
  compiled = null;
  cache.clear();
}

// ── шаблоны: «{0} из {1}» → регулярка; найденные части переводятся тоже ──
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let compiled = null;
function templates() {
  if (compiled) return compiled;
  // сначала самые конкретные (больше постоянного текста), общие вроде «{0}: {1}» — последними
  const list = ((dictOf() && dictOf().TEMPLATES) || []).map(([ru, en]) => [ru.trim(), en.trim()]);
  list.sort((a, b) => b[0].replace(/\{\d+\}/g, '').length - a[0].replace(/\{\d+\}/g, '').length);
  compiled = list.map(([ru, en]) => {
    const parts = ru.split(/\{\d+\}/);
    const idx = [...ru.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
    return { re: new RegExp(`^${parts.map(esc).join('(.+?)')}$`, 's'), idx, en };
  });
  return compiled;
}

const cache = new Map();
const unitRe = new Map();
function unitRegex() {
  const U = unitsOf(lang);
  if (!unitRe.has(lang)) unitRe.set(lang, Object.keys(U).length ? new RegExp(`^(.*?[\\d)%∞—])([\\u00a0 ]+)(${Object.keys(U).sort((a, b) => b.length - a.length).map(esc).join('|')})$`, 's') : null);
  return unitRe.get(lang);
}

function core(s) {
  const D = dictOf();
  if (!D) return null;
  if (D.DICT[s] !== undefined) return D.DICT[s];
  for (const t of templates()) {
    const m = t.re.exec(s);
    if (!m) continue;
    return t.en.replace(/\{(\d+)\}/g, (_, n) => tr(m[t.idx.indexOf(Number(n)) + 1] ?? ''));
  }
  const U = unitsOf(lang);
  const re = unitRegex();
  const u = re && re.exec(s);
  if (u) return `${u[1]}${u[2]}${U[u[3]]}`;
  if (U[s]) return U[s];
  return null;
}

/** Перевести строку на текущий язык (RU — как есть). Пробелы по краям сохраняются. */
export function tr(s) {
  if (lang === 'ru' || typeof s !== 'string' || !CYR.test(s)) return s;
  const hit = cache.get(s);
  if (hit !== undefined) return hit;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
  const out = core(m[2]);
  const res = out == null ? s : `${m[1]}${out}${m[3]}`;
  if (cache.size > 6000) cache.clear();
  cache.set(s, res);
  return res;
}

// ── DOM и холст ──
const ATTRS = ['data-tip', 'placeholder', 'aria-label', 'title'];

function translateNode(n) {
  if (n.nodeType === 3) {
    const v = n.nodeValue;
    if (v && CYR.test(v)) {
      const t = tr(v);
      if (t !== v) n.nodeValue = t;
    }
    return;
  }
  if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
  for (const a of ATTRS) {
    const v = n.getAttribute(a);
    if (v && CYR.test(v)) {
      const t = tr(v);
      if (t !== v) n.setAttribute(a, t);
    }
  }
  for (let c = n.firstChild; c; c = c.nextSibling) translateNode(c);
}

/** Включить перевод поверх игры (на EN и KK). */
export function installTranslator() {
  if (lang === 'ru' || typeof document === 'undefined') return;
  document.documentElement.lang = lang;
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
