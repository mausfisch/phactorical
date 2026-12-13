// Рынок песочницы (13.12): продать произведённое за жетоны, купить исследования и фигурку.
// Участки покупаются щелчком по карте (цена висит над участком). Открывается кнопкой с жетонами в верхней панели.
import { icon, itemIcon } from './icons.js';
import { upgradeIcon } from './plate.js';
import { ITEM_NAMES } from '../recipes.js';
import { UPGRADES } from '../upgrades.js';
import { fmt } from '../fmt.js';
import { SELL, RESEARCH, FIGURINE_PRICE, ecoOf, ecoOn, tokens, sellable, sell, buyResearch, buyFigurine, plotPrice } from '../sandboxEco.js';

let root = null;
let sig = '';

const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};

export function toggleMarket(state) {
  state.ui.marketOpen = !state.ui.marketOpen;
  sig = '';
}

export function initMarket(state) {
  if (typeof document === 'undefined') return;
  root = el('aside', 'market side-panel');
  root.id = 'market';
  root.style.display = 'none';
  document.body.append(root);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const [act, id] = b.dataset.act.split(':');
    let ok = false;
    if (act === 'sell') ok = sell(state, id, Infinity) > 0;
    else if (act === 'res') ok = buyResearch(state, id);
    else if (act === 'fig') ok = buyFigurine(state);
    else if (act === 'close') { state.ui.marketOpen = false; ok = true; }
    state.events.push({ type: ok ? 'ui_click' : 'place_denied', reason: ok ? undefined : 'Не хватает жетонов' });
    sig = '';
  });
}

export function updateMarket(state) {
  if (!root) return;
  const on = ecoOn(state) && state.ui.marketOpen && state.scene === 'level' && !state.ui.dialog && !state.ui.workshop;
  root.style.display = on ? '' : 'none';
  if (!on) return;
  const e = ecoOf(state);
  const items = Object.keys(SELL).map((k) => [k, sellable(state, k)]).filter(([, n]) => n > 0);
  const s = JSON.stringify([tokens(state), items, e.research, e.figurine, e.plots.length]);
  if (s === sig) return;
  sig = s;
  const t = tokens(state);
  const parts = [];
  parts.push(`<header class="mk-head"><h3>Рынок</h3><span class="mk-tok">${icon('coins', 16)}<b>${t}</b></span><button class="mk-x" data-act="close">${icon('x', 14)}</button></header>`);
  // продажа
  parts.push('<div class="mk-label">Продать со склада</div>');
  if (!items.length) parts.push('<div class="mk-empty">Склад пуст. Всё, что привезут ленты, можно продать здесь.</div>');
  for (const [k, n] of items) {
    const unit = k === 'parts' ? 'шт' : 'кг';
    const gain = Math.floor(n * SELL[k]);
    parts.push(`<div class="mk-row"><span class="mk-ic">${itemIcon(k, 22)}</span><span class="mk-name">${ITEM_NAMES[k] || k}<i>${fmt(n, '')} ${unit} · ${fmt(SELL[k], '')} за ${unit}</i></span>`
      + `<button data-act="sell:${k}" ${gain < 1 ? 'disabled' : ''}>${icon('coins', 13)} +${gain}</button></div>`);
  }
  // участки
  parts.push(`<div class="mk-label">Участки</div><div class="mk-empty">Щёлкни по тёмному участку рядом со своими, чтобы купить его. Следующий стоит ${plotPrice(state)}.</div>`);
  // исследования
  parts.push('<div class="mk-label">Исследования улучшений</div>');
  for (const [id, r] of Object.entries(RESEARCH)) {
    const done = e.research.includes(id);
    parts.push(`<div class="mk-row${done ? ' done' : ''}"><span class="mk-ic">${upgradeIcon(id)}</span><span class="mk-name">${UPGRADES[id].name}<i>${UPGRADES[id].what}</i></span>`
      + (done ? `<span class="mk-ok">${icon('check', 14)}</span>` : `<button data-act="res:${id}" ${t < r.price ? 'disabled' : ''}>${icon('coins', 13)} ${r.price}</button>`) + '</div>');
  }
  // фигурка
  parts.push('<div class="mk-label">Сувенир</div>');
  parts.push(`<div class="mk-row mk-fig"><img src="src/assets/figurine.png" alt=""><span class="mk-name">Фигурка кошки<i>Встанет рядом со складом.</i></span>`
    + (e.figurine ? `<span class="mk-ok">${icon('check', 14)}</span>` : `<button data-act="fig" ${t < FIGURINE_PRICE ? 'disabled' : ''}>${icon('coins', 13)} ${FIGURINE_PRICE}</button>`) + '</div>');
  root.innerHTML = parts.join('');
}
