// Значки интерфейса (TZ-A14, переделка по замечаниям человека 13.12): вместо пояснений — значки.
// Интерфейс — Lucide (ISC), предметы — Game-icons.net (CC BY 3.0). Данные — src/ui/iconData.js (tools/make-icons.py).
// Слова остаются только в подсказках при наведении — и там это целые предложения.
import { LUCIDE, GAME } from './iconData.js';
import { getTheme } from '../render/theme.js';
import { ITEM_NAMES } from '../recipes.js';

// Свои значки в стиле Lucide (24×24, обводка 2): подшипник.
const OWN = {
  bearing: '<g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4"/></g>'
    + '<g fill="currentColor"><circle cx="12" cy="5.3" r="1.6"/><circle cx="12" cy="18.7" r="1.6"/><circle cx="5.3" cy="12" r="1.6"/><circle cx="18.7" cy="12" r="1.6"/>'
    + '<circle cx="7.3" cy="7.3" r="1.6"/><circle cx="16.7" cy="16.7" r="1.6"/><circle cx="16.7" cy="7.3" r="1.6"/><circle cx="7.3" cy="16.7" r="1.6"/></g>',
};

/** SVG-строка значка интерфейса. Неизвестное имя — пустая строка (видно в тесте icons). */
export function icon(name, size = 16, cls = '') {
  const body = LUCIDE[name] || OWN[name];
  if (!body) return '';
  return `<svg class="i${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}

export function hasIcon(name) {
  return !!(LUCIDE[name] || OWN[name]);
}

/** Предмет → силуэт Game-icons. Металлы одной формы различаются цветом, как пластины в Factorio. */
export const ITEM_ICON = {
  ore: 'stone-pile', coal: 'coal-pile', parts: 'hexagonal-nut', plate: 'metal-disc', gear: 'cog', bar: 'wood-beam',
  cu_ore: 'rock', bauxite: 'stone-block', iron: 'metal-bar', copper: 'metal-bar', cu_pure: 'metal-plate', aluminium: 'metal-bar',
  sheet: 'metal-plate', wire: 'wire-coil', motor: 'turbine', frame: 'i-beam', pump: 'manual-water-pump',
};
// тёмные цвета предметов на тёмной панели не читаются — поднимаем
const ITEM_TINT = { coal: '#8f8a9e' };

export function itemColor(item) {
  if (ITEM_TINT[item]) return ITEM_TINT[item];
  const items = (getTheme() && getTheme().items) || {};
  return items[item] || '#d9d3e8';
}

/** SVG-строка предмета в его цвете. */
export function itemIcon(item, size = 20, cls = '') {
  const body = GAME[ITEM_ICON[item]] || GAME['stone-pile'];
  return `<svg class="it${cls ? ` ${cls}` : ''}" viewBox="0 0 512 512" width="${size}" height="${size}" style="color:${itemColor(item)}" aria-hidden="true">${body}</svg>`;
}

export function itemName(item) {
  return ITEM_NAMES[item] || item;
}

// ── состояние детали: тон и значок; слова — только в подсказке, целым предложением ──
// run — работает (видно по анимации), idle — тихо, warn — жёлтый значок, stop — красный крест.
export const STATUS_INFO = {
  ok: { tone: 'run', icon: '', text: 'Работает.' },
  idle: { tone: 'idle', icon: '', text: 'Стоит без дела.' },
  no_source: { tone: 'idle', icon: 'unplug', text: 'Не подключена к источнику силы.' },
  no_drive: { tone: 'idle', icon: 'unplug', text: 'У ленты нет привода.' },
  stalled: { tone: 'stop', icon: 'x', text: 'Нагрузка больше, чем может дать источник.' },
  jammed: { tone: 'stop', icon: 'x', text: 'Передачи заклинило: в одной сети несовместимые скорости.' },
  conflict: { tone: 'stop', icon: 'x', text: 'В одной сети два источника, и они мешают друг другу.' },
  loop: { tone: 'stop', icon: 'repeat', text: 'Лента замкнута в кольцо.' },
  no_power: { tone: 'stop', icon: 'zap-off', text: 'Нет электричества.' },
  broken: { tone: 'stop', icon: 'wrench', text: 'Деталь сломана, нужен ремонт.' },
  blocked: { tone: 'warn', icon: 'package-x', text: 'Выход забит, готовое некуда отдавать.' },
  overloaded: { tone: 'warn', icon: 'triangle-alert', text: 'Лента не успевает увозить груз.' },
  starved: { tone: 'warn', icon: 'circle-slash', text: 'Не хватает сырья на входе.' },
  coal_limited: { tone: 'warn', icon: 'flame', text: 'Котлу не хватает угля.' },
  low_power: { tone: 'warn', icon: 'zap', text: 'Электричества меньше, чем нужно, и станок работает медленнее.' },
  tpp_incomplete: { tone: 'warn', icon: 'puzzle', text: 'ТЭЦ собрана не полностью.' },
};

/** Состояние детали с учётом поломки (TZ-B8): сломанная — всегда красный ключ. */
export function statusInfo(status, tile) {
  if (tile && (tile.broken || tile.seized)) return STATUS_INFO.broken;
  return STATUS_INFO[status] || STATUS_INFO.idle;
}

// ── величины: символ или значок, имя — в подсказку ──
// sym — физический символ (сам по себе значок для этой игры), icon — значок Lucide, item — предмет.
export const QUANT = {
  'M₀': { sym: 'M₀', name: 'Пусковой момент' },
  'ω₀': { sym: 'ω₀', name: 'Скорость холостого хода' },
  ω: { sym: 'ω', name: 'Угловая скорость' },
  M: { sym: 'M', name: 'Момент' },
  P: { icon: 'zap', name: 'Мощность' },
  'P max': { icon: 'zap', sub: 'max', name: 'Наибольшая мощность' },
  η: { sym: 'η', name: 'КПД' },
  'η Карно': { sym: 'η', sub: 'К', name: 'КПД Карно, предел для этих температур' },
  Уголь: { item: 'coal', name: 'Уголь' },
  Котёл: { icon: 'gauge', name: 'Давление в котле' },
  'Поток P': { icon: 'zap', name: 'Мощность через деталь' },
  'ω вх': { sym: 'ω', sub: 'вх', name: 'Скорость на входе' },
  'ω вых': { sym: 'ω', sub: 'вых', name: 'Скорость на выходе' },
  'M вх': { sym: 'M', sub: 'вх', name: 'Момент на входе' },
  'M вых': { sym: 'M', sub: 'вых', name: 'Момент на выходе' },
  'Скорость бадьи': { sym: 'v', name: 'Скорость бадьи' },
  Добыча: { item: 'ore', name: 'Добыча' },
  'Руда на входе': { item: 'ore', name: 'Руда на входе' },
  Детали: { item: 'parts', name: 'Детали' },
  v: { sym: 'v', name: 'Скорость ленты' },
  Загрузка: { icon: 'percent', name: 'Загрузка ленты' },
  Пропускная: { icon: 'gauge', name: 'Пропускная способность' },
  Длина: { sym: 'L', name: 'Длина' },
  Поставка: { item: 'coal', name: 'Поставка угля' },
  'Энергия ½Jω²': { sym: 'E', name: 'Запас энергии маховика' },
  Операций: { icon: 'repeat', name: 'Операций в минуту' },
  'Предел станка': { icon: 'gauge', name: 'Сколько операций станок может сделать' },
  'Энергия на операцию': { sym: 'E', name: 'Энергия на одну операцию' },
  Сеть: { icon: 'zap', name: 'Электросеть: есть и нужно' },
  'P в сеть': { icon: 'zap', sub: 'сеть', name: 'Мощность в сеть' },
  'Доля k': { sym: 'k', name: 'Доля нужной мощности, которую даёт сеть' },
  'Тепло котла': { icon: 'flame', name: 'Тепловая мощность котла' },
  'КПД цикла': { sym: 'η', name: 'КПД цикла' },
  'Ток в сеть': { icon: 'zap', sub: 'сеть', name: 'Мощность в сеть' },
  'Средний момент': { sym: 'M̄', name: 'Средний момент' },
  'J (инерция)': { sym: 'J', name: 'Момент инерции' },
  'ε (разгон)': { sym: 'ε', name: 'Угловое ускорение' },
  Потери: { icon: 'heater', name: 'Потери на трение' },
  'Кручение τ': { sym: 'τ', name: 'Напряжение кручения и его предел' },
  'Обечайка σ': { sym: 'σ', name: 'Напряжение в стенке котла и его предел' },
  'Обод σ': { sym: 'σ', name: 'Напряжение в ободе и его предел' },
  'Зуб σ': { sym: 'σ', name: 'Напряжение в зубе и его предел' },
  Температура: { icon: 'thermometer', name: 'Температура' },
  Вибрация: { icon: 'activity', name: 'Вибрация' },
  'Усталость D': { sym: 'D', name: 'Накопленная усталость' },
  Муфта: { sym: 'M', name: 'Момент через муфту и момент проскальзывания' },
  Состояние: { icon: 'wrench', name: 'Состояние' },
  Усилие: { sym: 'F', name: 'Усилие' },
  Удар: { sym: 'E', name: 'Энергия удара' },
  'Момент на резце': { sym: 'M', name: 'Момент на резце' },
  'ω привода': { sym: 'ω', name: 'Скорость привода' },
  Мощность: { icon: 'zap', name: 'Мощность' },
  'Не хватает': { icon: 'circle-slash', name: 'Чего не хватает' },
  Момент: { sym: 'M', name: 'Момент' },
  Нагрузка: { icon: 'gauge', name: 'Нагрузка относительно предела' },
  'КПД пути': { sym: 'η', name: 'КПД пути от источника' },
  'Предел ветра': { icon: 'wind', name: 'Мощность ветра на эту площадь' },
  Предел: { icon: 'gauge', name: 'Сколько операций станок может сделать' },
};
const BY_NAME = Object.fromEntries(Object.entries(ITEM_NAMES).map(([k, v]) => [v, k]));

/** Метка величины: символ, значок или предмет. Неизвестная — короткий текст (видно в тесте). */
export function quantOf(label) {
  if (QUANT[label]) return QUANT[label];
  if (BY_NAME[label]) return { item: BY_NAME[label], name: label };
  return { text: label, name: label };
}

/** HTML бейджа величины. */
export function quantBadge(q, size = 15) {
  if (q.item) return itemIcon(q.item, size + 3);
  if (q.icon) return `${icon(q.icon, size)}${q.sub ? `<sub>${q.sub}</sub>` : ''}`;
  if (q.sym) return `<i class="sym">${q.sym}</i>${q.sub ? `<sub>${q.sub}</sub>` : ''}`;
  return `<span class="qt">${q.text}</span>`;
}

// ── значки для холста (мир): SVG → Image, кэш по ключу ──
const imgCache = new Map();

/** Image значка для ctx.drawImage; пока грузится — null. */
export function glyphImage(svg, keyName) {
  if (typeof Image === 'undefined') return null;
  let e = imgCache.get(keyName);
  if (!e) {
    const img = new Image();
    e = { img, ok: false };
    img.onload = () => { e.ok = true; };
    const withNs = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNs)}`;
    imgCache.set(keyName, e);
  }
  return e.ok ? e.img : null;
}
