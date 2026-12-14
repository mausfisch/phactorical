// Верхний остров: пауза, скорость, мощность сети, склад, меню ☰ (TZ-A2 → TZ-A14, docs/UI.md §2).
// «Физика», «Свет», звук, настройки и выход — в меню ☰ (клавиши F, L, M остаются).
import { setScene } from '../scenes/sceneManager.js';
import { toggleMute } from '../audio/audio.js';
import { fmt } from '../fmt.js';
import { ITEM_NAMES } from '../recipes.js';
import { itemIcon, icon } from './icons.js';
import { amountText, rateText } from './plate.js';
import { levelBudget, moneyLeft, craftMode, stock } from '../economy.js';
import { ecoOn, ecoOf, sell } from '../sandboxEco.js';
import { toggleMarket } from './market.js';

let root = null;
let btns = null;
let menuEl = null;
let storeEl = null;

// Значки — простая векторная графика 16×16 в цвете текста (docs/DESIGN.md: без эмодзи).
const svg = (body) => `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
const ICON = {
  pause: svg('<rect x="4" y="3" width="2.6" height="10" rx="1"/><rect x="9.4" y="3" width="2.6" height="10" rx="1"/>'),
  play: svg('<path d="M5 3.3v9.4c0 .5.5.8.9.5l7-4.7a.6.6 0 0 0 0-1l-7-4.7c-.4-.3-.9 0-.9.5z"/>'),
  menu: svg('<path class="st" d="M3 4.5h10M3 8h10M3 11.5h10"/>'),
  bolt: svg('<path d="M9.2 1.5 3.5 9h3.8l-.9 5.5L12.5 7H8.6z"/>'),
  box: svg('<path class="st" d="M2.5 5.2 8 2.5l5.5 2.7v5.6L8 13.5l-5.5-2.7zM2.5 5.2 8 8l5.5-2.8M8 8v5.5"/>'),
};
const shown = new WeakMap();
function setIcon(btn, name) {
  if (shown.get(btn) === name) return;
  shown.set(btn, name);
  btn.innerHTML = ICON[name];
}

// ── чистая модель острова (тестируется в Node) ──

/** Мощность в Вт → «кВт / МВт». */
export function fmtPower(W) {
  if (W >= 1e6) return fmt(W / 1e6, 'МВт');
  if (W >= 1e3) return fmt(W / 1e3, 'кВт');
  return fmt(W, 'Вт');
}

/** Количество предмета на складе: детали — штуки, остальное — г / кг / т. */
export function fmtAmount(item, v) {
  return amountText(item, v);
}

/** То же в минуту. */
export function fmtRate(item, perSec) {
  return rateText(item, perSec);
}

/**
 * Что показывает остров.
 * power — сумма выработки всех сетей; level: ok — хватает, warn — где-то k < 1, bad — сеть со спросом без выработки.
 * store — главный предмет главы (в песочнице — самый большой запас) и его количество.
 */
function inventoryOf(state) {
  return craftMode(state.level) ? stock(state) : state.sim?.storage?.totals || {};
}

export function hudModel(state, totals = inventoryOf(state)) {
  const grids = (state.sim && state.sim.power) || [];
  let power = null;
  if (grids.length) {
    let sup = 0;
    let level = 'ok';
    for (const g of grids) {
      sup += g.supply || 0;
      if ((g.supply || 0) <= 0 && (g.demand || 0) > 0) level = 'bad';
      else if (level === 'ok' && g.k < 0.999 && (g.demand || 0) > 0) level = 'warn';
    }
    power = { text: fmtPower(sup), level };
  }
  let item = state.level && state.level.goal && state.level.goal.item;
  if (!item) {
    let best = 0;
    for (const [k, v] of Object.entries(totals)) if (v > best) { best = v; item = k; }
  }
  const store = item ? { item, name: ITEM_NAMES[item] || item, text: fmtAmount(item, totals[item] || 0) } : null;
  // бюджет главы (13.12): сколько осталось; жёлтый — меньше 15 %, коралл — не хватает даже на вал
  const b = levelBudget(state.level);
  let budget = null;
  if (b != null) {
    const left = moneyLeft(state);
    budget = { text: String(left), total: b, level: left < 2 ? 'bad' : left < b * 0.15 ? 'warn' : 'ok' };
  }
  // песочница (13.12): жетоны и рынок
  if (ecoOn(state)) {
    const e = ecoOf(state);
    const balance = Math.max(0, e.earned - e.spent);
    budget = { text: Number.isInteger(balance) ? String(balance) : fmt(balance), market: true, level: 'ok' };
  }
  return { power, store, budget };
}

/** Все предметы склада с ненулевым запасом или потоком — для выпадающего списка. */
export function storeRows(state, have = inventoryOf(state)) {
  const st = (state.sim && state.sim.storage) || { totals: {}, rates: {} };
  const rows = [];
  // песочница: на складе — то, что можно тратить на стройку (набор + привезённое − построенное)
  const keys = new Set([...Object.keys(have), ...Object.keys(st.rates || {})]);
  for (const k of keys) {
    const v = Math.max(0, have[k] || 0);
    const r = (st.rates || {})[k] || 0;
    if (v > 1e-9 || r > 1e-12) rows.push({ item: k, name: ITEM_NAMES[k] || k, amount: fmtAmount(k, v), rate: fmtRate(k, r) });
  }
  return rows;
}

// ── DOM ──

/** Открыть/закрыть меню ☰ (его же открывает Esc в конце цепочки). */
export function setMenuOpen(state, open) {
  state.ui.menuOpen = !!open;
}

let stateRefHud = null;

export function initHud(state, hooks = {}) {
  if (typeof document === 'undefined') return;
  stateRefHud = state;
  root = document.getElementById('hud');
  root.innerHTML = '';
  // «Динамический остров» (TZ-A11): чёрная капсула по центру сверху, внутри — группы
  const group = (cls) => {
    const g = document.createElement('div');
    g.className = `hud-group ${cls || ''}`;
    root.append(g);
    return g;
  };
  let parent = root;
  const mk = (label, title, onClick) => {
    const b = document.createElement('button');
    b.className = 'hud-btn';
    b.innerHTML = label;
    b.dataset.tip = title; // подсказка tooltip.js (клавиша в [ ] уходит в kbd)
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
      state.events.push({ type: 'ui_click' });
    });
    parent.append(b);
    return b;
  };
  btns = {};
  parent = group('hud-play');
  btns.pause = mk(ICON.pause, 'Пауза [Пробел]', () => { state.paused = !state.paused; });
  parent = group('hud-seg');
  btns.x1 = mk('×1', 'Скорость ×1', () => { state.speed = 1; });
  btns.x2 = mk('×2', 'Скорость ×2', () => { state.speed = 2; });
  btns.x4 = mk('×4', 'Скорость ×4', () => { state.speed = 4; });
  parent = group('hud-stat');
  btns.money = mk('', 'Бюджет главы', () => { if (ecoOn(stateRefHud)) toggleMarket(stateRefHud); });
  btns.money.classList.add('hud-cap');
  btns.power = mk('', 'Мощность всех электросетей', () => {});
  btns.power.classList.add('hud-cap');
  btns.store = mk('', 'Склад: щелчок — все предметы', () => { state.ui.storeOpen = !state.ui.storeOpen; });
  btns.store.classList.add('hud-cap');
  parent = group('hud-sys');
  btns.menu = mk(ICON.menu, 'Меню [Esc]', () => setMenuOpen(state, !state.ui.menuOpen));

  // выпадающий склад
  storeEl = document.createElement('div');
  storeEl.className = 'hud-drop hud-store';
  root.append(storeEl);
  storeEl.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-sell]');
    if (!button) return;
    event.stopPropagation();
    if (sell(state, button.dataset.sell, Infinity) > 0) {
      state.events.push({ type: 'ui_click' });
      lastRows = '';
    }
  });

  // меню ☰
  menuEl = document.createElement('div');
  menuEl.className = 'hud-drop hud-menu';
  const item = (label, keyName, onClick, toggle) => {
    const b = document.createElement('button');
    b.className = 'hud-menu-item';
    b.innerHTML = `<span>${label}</span>${keyName ? `<kbd>${keyName}</kbd>` : ''}`;
    if (toggle) b.dataset.toggle = toggle;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
      state.events.push({ type: 'ui_click' });
    });
    menuEl.append(b);
    return b;
  };
  const sep = () => menuEl.append(Object.assign(document.createElement('hr'), {}));
  item('Продолжить', 'Esc', () => setMenuOpen(state, false));
  btns.market = item('Рынок', '', () => toggleMarket(state));
  sep();
  btns.phys = item('Векторы и потоки', 'F', () => { state.physicsView = !state.physicsView; }, 'phys');
  btns.light = item('Свечение', 'L', () => { state.settings.lighting = state.settings.lighting === false; }, 'light');
  btns.sound = item('Звук', 'M', () => { toggleMute(); state.settings.muted = !state.settings.muted; }, 'sound');
  sep();
  item('Настройки', '', () => { setMenuOpen(state, false); if (hooks.openSettings) hooks.openSettings(); });
  item('Выйти в меню глав', '', () => { setMenuOpen(state, false); setScene(state, 'menu'); });
  root.append(menuEl);

  // щелчок мимо закрывает выпадающие окна
  document.addEventListener('pointerdown', (e) => {
    if (!root.contains(e.target)) {
      state.ui.menuOpen = false;
      state.ui.storeOpen = false;
    }
  });
}

let lastModel = '';
let lastRows = '';
let lastPaused;

export function updateHud(state) {
  if (!btns) return;
  setIcon(btns.pause, state.paused ? 'play' : 'pause');
  if (lastPaused !== state.paused) {
    lastPaused = state.paused;
    btns.pause.setAttribute('aria-label', state.paused ? 'Продолжить' : 'Пауза');
  }
  btns.x1.classList.toggle('on', state.speed === 1);
  btns.x2.classList.toggle('on', state.speed === 2);
  btns.x4.classList.toggle('on', state.speed === 4);
  btns.phys.classList.toggle('on', !!state.physicsView);
  btns.light.classList.toggle('on', state.settings.lighting !== false);
  btns.sound.classList.toggle('on', !state.settings.muted);
  menuEl.classList.toggle('open', !!state.ui.menuOpen);
  btns.market.hidden = !ecoOn(state);
  btns.money.setAttribute('aria-expanded', String(!!state.ui.marketOpen));

  const totals = inventoryOf(state);
  const m = hudModel(state, totals);
  const key = JSON.stringify(m);
  if (key !== lastModel) {
    lastModel = key;
    btns.money.style.display = m.budget ? '' : 'none';
    if (m.budget) {
      btns.money.innerHTML = `${icon('coins', 15)}${m.budget.market ? '<span>Рынок</span>' : ''}<span>${m.budget.text}</span>`;
      btns.money.setAttribute('aria-label', m.budget.market ? 'Рынок' : 'Бюджет главы');
      btns.money.dataset.level = m.budget.level;
      btns.money.dataset.tip = m.budget.market ? 'Жетоны. Щёлкни, чтобы открыть рынок.' : `Бюджет: осталось ${m.budget.text} из ${m.budget.total}. Снос возвращает цену.`;
    }
    btns.power.style.display = m.power ? '' : 'none';
    if (m.power) {
      btns.power.innerHTML = `${ICON.bolt}<span>${m.power.text}</span>`;
      btns.power.dataset.level = m.power.level;
    }
    btns.store.style.display = m.store ? '' : 'none';
    if (m.store) {
      btns.store.innerHTML = `${itemIcon(m.store.item, 18)}<span>${m.store.text}</span>`;
      btns.store.dataset.tip = `${m.store.name} на складе. Щелчок — все предметы`;
    }
    // группа целиком прячется, если в ней ничего нет
    btns.power.parentElement.style.display = m.power || m.store || m.budget ? '' : 'none';
  }
  const open = !!state.ui.storeOpen && !!m.store;
  storeEl.classList.toggle('open', open);
  if (open) {
    const rows = storeRows(state, totals);
    const rk = JSON.stringify(rows);
    if (rk !== lastRows && (!lastRows || !storeEl.querySelector('button:hover, button:focus'))) {
      lastRows = rk;
      const scroll = storeEl.scrollTop;
      storeEl.innerHTML = rows.length
        ? rows.map((r) => `<div class="hud-store-row" data-tip="${r.name}">${itemIcon(r.item, 20)}<b>${r.amount}</b><i>${r.rate}</i>${ecoOn(state) && totals[r.item] > 0 ? `<button class="hud-sell" data-sell="${r.item}">Продать</button>` : ''}</div>`).join('')
        : `<div class="hud-store-empty">${icon('package', 18)}</div>`;
      storeEl.scrollTop = scroll;
    }
  }
}
