// Карточка палитры (TZ-A25): модель не зависит от DOM и решателя текущей сети.
import { COMPONENTS, defaultParams } from '../components.js';
import { costOf, craftMode, CRAFT, levelBudget } from '../economy.js';
import { FORMULAS } from '../formulas.js';
import { getLang, tr } from '../i18n.js';
import { DEPOSITS, factoryRecipe, ITEM_NAMES, recipeFor } from '../recipes.js';
import { drawIcon } from '../render/drawComponents.js';
import { getTerrain } from '../state.js';
import { UPGRADES, upgradesFor } from '../upgrades.js';
import { icon, itemIcon } from './icons.js';
import { upgradeIcon } from './plate.js';

const DELAY = 400;
const FLOW = {
  steam: [['coal'], []],
  tpp_boiler: [['coal'], []],
  press: [['ore'], ['parts']],
  coaldock: [[], ['coal']],
  generator: [['power'], []],
};

/** Данные карточки для типа детали; рельеф читается из клетки под курсором. */
export function cardModel(type, state) {
  const def = COMPONENTS[type];
  if (!def) return null;
  const [input, output] = FLOW[type] || [[], []];
  const ins = [...input];
  const outs = [...output];
  const params = defaultParams(type);
  const factory = factoryRecipe(type, params);
  const recipe = factory || recipeFor(type, params);
  if (recipe) {
    ins.push(...(factory ? factory.inputs : [recipe.input]).map(({ item }) => item));
    outs.push(recipe.output.item);
  }
  if (def.category === 'source') outs.push('power');
  else if (def.category === 'transmission' || def.category === 'consumer' ||
           def.elec?.kind === 'use' || def.mech) ins.push('power');
  if (type === 'drill' || type === 'hoist') {
    const cell = state.hover;
    const terrain = cell && state.grid ? getTerrain(state, cell.x, cell.y) : null;
    const deposit = DEPOSITS[terrain];
    if (deposit) outs.push(deposit);
    else if (state.grid?.terrain) {
      const deposits = new Set();
      for (const cellTerrain of state.grid.terrain) {
        if (DEPOSITS[cellTerrain]) deposits.add(DEPOSITS[cellTerrain]);
      }
      outs.push(...deposits);
    }
    if (!outs.length) outs.push('ore');
  }
  const formula = FORMULAS.find((f) => f.appliesTo.length === 1 && f.appliesTo[0] === type)
    || FORMULAS.find((f) => f.appliesTo.includes(type)) || null;
  return {
    name: def.name,
    cost: costOf(type),
    craft: craftMode(state.level) ? CRAFT[type] || null : null,
    ins,
    outs,
    ports: {
      mech: Object.keys(def.mech?.ports || {}),
      in: [...(def.items?.in || [])],
      out: def.items?.out || null,
    },
    formula,
    ups: upgradesFor(type).map(({ id }) => id),
  };
}

let card = null;
let timer = 0;
let target = null;

const SIDES = { F: [3, 2], R: [2, 3], B: [1, 2], L: [2, 1] };
const numberFormat = { maximumFractionDigits: 3 };

function badge(mark, label, value) {
  const el = document.createElement('span');
  el.className = 'part-card-badge';
  el.innerHTML = mark;
  el.setAttribute('aria-label', tr(label));
  if (value != null) el.append(value.toLocaleString(getLang(), numberFormat));
  return el;
}

function itemBadge(item, value) {
  return item === 'power' ? badge(icon('zap', 16), 'Мощность')
    : badge(itemIcon(item, 16), ITEM_NAMES[item], value);
}

function drawPorts(ports) {
  const diagram = document.createElement('div');
  diagram.className = 'part-card-ports';
  diagram.setAttribute('aria-label', tr('Порты в исходном повороте.'));
  diagram.setAttribute('role', 'img');
  for (const [side, [column, row]] of Object.entries(SIDES)) {
    const edge = document.createElement('span');
    edge.style.gridArea = `${row} / ${column}`;
    if (ports.mech.includes(side)) edge.append(Object.assign(document.createElement('b'), { className: 'mech' }));
    if (ports.in.includes(side)) edge.append(Object.assign(document.createElement('b'), { className: 'in' }));
    if (ports.out === side) edge.append(Object.assign(document.createElement('b'), { className: 'out' }));
    diagram.append(edge);
  }
  return diagram;
}

function placeCard() {
  const rect = target.getBoundingClientRect();
  const left = Math.min(window.innerWidth - card.offsetWidth - 8,
    rect.left + (rect.width - card.offsetWidth) / 2);
  card.style.left = `${Math.max(8, Math.round(left))}px`;
  card.style.top = `${Math.max(8, Math.round(rect.top - card.offsetHeight - 8))}px`;
}

function showCard(button, type, state) {
  if (target !== button || !button.isConnected || state.scene !== 'level') return;
  const model = cardModel(type, state);
  if (!card) {
    card = document.createElement('div');
    card.className = 'part-card';
    card.id = 'part-card';
    card.setAttribute('role', 'tooltip');
    document.body.append(card);
  }
  const header = document.createElement('header');
  const canvas = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.height = Math.round(32 * dpr);
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  drawIcon(ctx, type, 32);
  const name = document.createElement('strong');
  name.textContent = tr(model.name);
  header.append(canvas, name);
  if (model.craft) {
    const cost = document.createElement('span');
    cost.className = 'part-card-cost';
    for (const [item, value] of Object.entries(model.craft)) cost.append(itemBadge(item, value));
    header.append(cost);
  } else if (levelBudget(state.level) != null) {
    header.append(badge(icon('coins', 15), 'Монеты', model.cost));
  }
  card.replaceChildren(header);
  if (model.ins.length || model.outs.length || model.ports.mech.length || model.ports.in.length || model.ports.out) {
    const io = document.createElement('div');
    io.className = 'part-card-io';
    if (model.ins.length || model.outs.length) {
      const empty = () => badge('—', 'Нет');
      io.append(...(model.ins.length ? model.ins.map((item) => itemBadge(item)) : [empty()]),
        badge(icon('arrow-right', 15), 'Вход и выход.'),
        ...(model.outs.length ? model.outs.map((item) => itemBadge(item)) : [empty()]));
    }
    io.append(drawPorts(model.ports));
    card.append(io);
  }
  if (model.formula || model.ups.length || button.dataset.key) {
    const footer = document.createElement('footer');
    if (model.formula) {
      const formula = document.createElement('span');
      formula.className = 'part-card-formula';
      formula.innerHTML = model.formula.html;
      for (const sub of formula.querySelectorAll('sub')) sub.textContent = tr(sub.textContent);
      formula.setAttribute('aria-label', tr(model.formula.title));
      footer.append(formula);
    }
    for (const id of model.ups) footer.append(badge(upgradeIcon(id), UPGRADES[id].name));
    if (button.dataset.key) {
      const key = document.createElement('kbd');
      key.textContent = button.dataset.key;
      footer.append(key);
    }
    card.append(footer);
  }
  card.hidden = false;
  button.setAttribute('aria-describedby', card.id);
  placeCard();
}

/** Скрыть карточку и отменить отложенный показ при смене ячейки или уровня. */
export function hidePartCard() {
  clearTimeout(timer);
  target?.removeAttribute('aria-describedby');
  target = null;
  if (card) card.hidden = true;
}

/** Показывать карточку через 400 мс при наведении или фокусе на кнопке детали. */
export function bindPartCard(button, type, state) {
  const schedule = () => {
    hidePartCard();
    target = button;
    timer = setTimeout(() => showCard(button, type, state), DELAY);
  };
  const leave = () => { if (target === button) hidePartCard(); };
  button.addEventListener('pointerenter', schedule);
  button.addEventListener('pointerleave', leave);
  button.addEventListener('focus', schedule);
  button.addEventListener('blur', leave);
  button.addEventListener('click', leave);
  button.addEventListener('keydown', (event) => { if (event.key === 'Escape') leave(); });
}
