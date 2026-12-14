// Рынок песочницы (13.12): продать произведённое за жетоны, купить исследования и фигурку.
// Участки покупаются щелчком по карте (цена висит над участком). Открывается кнопкой с жетонами в верхней панели.
import { icon, itemIcon } from './icons.js';
import { upgradeIcon } from './plate.js';
import { ITEM_NAMES } from '../recipes.js';
import { UPGRADES } from '../upgrades.js';
import { tr } from '../i18n.js';
import { stock } from '../economy.js';
import { fmt } from '../fmt.js';
import { SELL, RESEARCH, FIGURINE_PRICE, ecoOf, ecoOn, tokens, sellable, sell, buybackAmount, buyback, buyResearch, buyFigurine, plotPrice } from '../sandboxEco.js';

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
  state.ui.menuOpen = false;
  state.ui.storeOpen = false;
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
    else if (act === 'buyback') ok = buyback(state, id) > 0;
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
  if (!on || (sig && root.matches(':hover, :focus-within'))) return;
  const e = ecoOf(state);
  const available = stock(state);
  const items = Object.keys(SELL).map((k) => [k, sellable(state, k, available)]).filter(([, n]) => n > 0);
  const returns = Object.keys(e.sold).map((k) => [k, buybackAmount(state, k)]).filter(([, n]) => n > 0);
  const s = JSON.stringify([tokens(state), items, returns, e.research, e.figurine, e.plots.length]);
  if (s === sig) return;
  sig = s;
  const t = tokens(state);
  const parts = [];
  const balance = Math.max(0, e.earned - e.spent);
  parts.push(`<header class="mk-head"><h3>Рынок</h3><span class="mk-tok">${icon('coins', 16)}<b>${Number.isInteger(balance) ? balance : fmt(balance)}</b></span><button class="mk-x" data-act="close" aria-label="Закрыть рынок.">${icon('x', 14)}</button></header>`);
  // продажа
  parts.push('<div class="mk-label">Продать со склада</div>');
  if (!items.length) parts.push('<div class="mk-empty">Склад пуст. Всё, что привезут ленты, можно продать здесь.</div>');
  for (const [k, n] of items) {
    const unit = k === 'parts' ? 'шт' : 'кг';
    const gain = fmt(n * SELL[k], '');
    parts.push(`<div class="mk-row"><span class="mk-ic">${itemIcon(k, 22)}</span><span class="mk-name">${ITEM_NAMES[k] || k}<i><span>${fmt(n, unit)}</span> · <span>${tr(`${fmt(SELL[k], '')} за ${unit}`)}</span></i></span>`
      + `<button data-act="sell:${k}" data-tip="Продать всё." aria-label="Продать всё.">${icon('coins', 13)} +${gain}</button></div>`);
  }
  if (returns.length) parts.push('<div class="mk-label">Выкупить проданное</div>');
  for (const [k, n] of returns) {
    const unit = k === 'parts' ? 'шт' : 'кг';
    parts.push(`<div class="mk-row"><span class="mk-ic">${itemIcon(k, 22)}</span><span class="mk-name">${ITEM_NAMES[k]}<i>${fmt(n, unit)}</i></span>`
      + `<button data-act="buyback:${k}" data-tip="Купить обратно." aria-label="Купить обратно.">${icon('coins', 13)} ${fmt(n * SELL[k])}</button></div>`);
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
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset.act : null;
  const scroll = root.scrollTop;
  root.innerHTML = parts.join('');
  if (focused) root.querySelector('button[data-act="' + focused + '"]')?.focus({ preventScroll: true });
  root.scrollTop = scroll;
}
