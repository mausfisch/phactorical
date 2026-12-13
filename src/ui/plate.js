// «Табличка» детали — общая для инспектора и мастерской (переделка интерфейса 13.12).
// Как в Factorio и Satisfactory: что входит → полоса работы → что выходит, значками и числами;
// под ней — плитки величин (символ или значок + число). Слова — только в подсказках.
// Чистая часть (flowFor, statTiles, rateText) тестируется в Node; DOM — функции render*.
import { C } from '../physics.js';
import { fmt } from '../fmt.js';
import { ITEM_NAMES, RECIPES, factoryRecipe } from '../recipes.js';
import { COMPONENTS } from '../components.js';
import { key } from '../state.js';
import { icon, itemIcon, itemName, quantOf, quantBadge, statusInfo } from './icons.js';
import { GAME } from './iconData.js';
import { UPGRADES, SLOTS, upgradesFor, modsOf } from '../upgrades.js';

const PER_PART = C.ORE_PER_PART || 2;

/** Мощность: Вт, кВт, МВт. */
export function powerText(W) {
  if (!Number.isFinite(W)) return '—';
  const a = Math.abs(W);
  if (a >= 1e6) return fmt(W / 1e6, 'МВт');
  if (a >= 1e3) return fmt(W / 1e3, 'кВт');
  return fmt(W, 'Вт');
}

/** Поток предмета (кг/с во всём решателе) → в минуту: детали — штуки, остальное — г или кг. */
export function rateText(item, kgPerSec) {
  if (!Number.isFinite(kgPerSec)) return '—';
  const m = kgPerSec * 60;
  if (item === 'parts') return fmt(m / PER_PART, 'шт/мин');
  if (m > 0 && m < 1) return fmt(m * 1000, 'г/мин');
  return fmt(m, 'кг/мин');
}

/** Запас предмета (кг): детали — штуки. */
export function amountText(item, kg) {
  if (!Number.isFinite(kg)) return '—';
  if (item === 'parts') return `${Math.floor(kg / PER_PART + 1e-9)} шт`;
  if (kg > 0 && kg < 1) return fmt(kg * 1000, 'г');
  if (kg >= 1000) return fmt(kg / 1000, 'т');
  return fmt(kg, 'кг');
}

const slotItem = (item, kgPerSec) => ({ item, text: rateText(item, kgPerSec), tip: `${itemName(item)}: ${rateText(item, kgPerSec)}` });
const slotPower = (W, tip) => ({ icon: 'zap', text: powerText(W), tip });
const slotSym = (sym, text, tip) => ({ sym, text, tip });

/** Машина из модулей (головка + шток), в которую входит клетка. */
function machineOf(state, k) {
  const list = (state.sim && state.sim.machines) || [];
  return list.find((m) => m.head === k || m.conv === k || (m.tiles || []).includes(k)) || null;
}

/**
 * Что входит и что выходит.
 * @returns {{ins: object[], outs: object[], util: number|null}} util — доля работы 0…1 для полосы (null — полосы нет)
 */
export function flowFor(tile, res, state, x, y) {
  const I = (res && res.info) || {};
  const P = (res && res.power) || 0;
  const w = (res && res.omega) || 0;
  const t = tile.type;
  const ins = [];
  const outs = [];
  let util = null;
  const mechOut = () => outs.push(slotPower(Math.abs(P), `Мощность на валу: ${powerText(Math.abs(P))}, ω = ${fmt(w, 'рад/с')}`));
  switch (t) {
    case 'crank':
      ins.push({ icon: 'hand', text: fmt(I.F || 0, 'Н'), tip: 'Сила человека на рукояти.' });
      mechOut();
      util = I.M0 > 0 ? Math.min(1, Math.abs(res.torque || 0) / I.M0) : null;
      break;
    case 'waterwheel':
      ins.push({ icon: 'waves', text: '', tip: 'Течение реки.' });
      mechOut();
      util = I.w0 > 0 ? Math.min(1, w / I.w0) : null;
      break;
    case 'windmill':
      ins.push({ icon: 'wind', text: Number.isFinite(I.v) ? fmt(I.v, 'м/с') : '', tip: 'Скорость ветра.' });
      mechOut();
      util = I.Pmax > 0 ? Math.min(1, Math.abs(P) / I.Pmax) : null;
      break;
    case 'steam':
      ins.push(slotItem('coal', I.coalIn || 0));
      mechOut();
      util = I.coalNeed > 0 ? Math.min(1, (I.coalIn || 0) / I.coalNeed) : null;
      break;
    case 'hoist':
    case 'drill': {
      const dep = state.grid && state.grid.terrain ? state.grid.terrain[y * state.grid.w + x] : 'ore';
      const item = { ore: 'ore', cu: 'cu_ore', al: 'bauxite', coalbed: 'coal' }[dep] || 'ore';
      ins.push(slotPower(Math.abs(P), `Мощность привода: ${powerText(Math.abs(P))}`));
      outs.push(slotItem(item, (res && res.rate) || 0));
      util = I.potential > 0 ? Math.min(1, (res.rate || 0) / I.potential) : null;
      break;
    }
    case 'press':
      ins.push(slotItem('ore', I.oreIn || 0), slotPower(Math.abs(P), `Мощность привода: ${powerText(Math.abs(P))}`));
      outs.push(slotItem('parts', (I.partsOut || 0) * PER_PART));
      util = I.capacity > 0 ? Math.min(1, (I.partsOut || 0) / I.capacity) : null;
      break;
    case 'generator':
      ins.push(slotPower(Math.abs(P), `Механическая мощность на валу: ${powerText(Math.abs(P))}`));
      outs.push(slotPower(I.Pe || 0, `Мощность в сеть: ${powerText(I.Pe || 0)}`));
      util = I.grid && I.grid.supply > 0 ? Math.min(1, I.grid.demand / I.grid.supply) : null;
      break;
    case 'tpp_boiler': case 'tpp_turbine': case 'tpp_gen': case 'tpp_tower': {
      const T = I.tpp;
      if (!T) break;
      ins.push(slotItem('coal', T.coal || 0));
      outs.push(slotPower(T.Pe || 0, `Мощность в сеть: ${powerText(T.Pe || 0)}`));
      util = T.missing && T.missing.length ? 0 : 1;
      break;
    }
    case 'lamp': case 'pole':
      if (I.grid) {
        ins.push(slotPower(I.grid.supply, `В сети есть ${powerText(I.grid.supply)}, нужно ${powerText(I.grid.demand)}`));
        util = Math.min(1, I.grid.k ?? 0);
      }
      break;
    case 'belt': case 'beltdrive': {
      const b = res && res.belt >= 0 && (state.sim.belts || []).find((q) => q.id === res.belt);
      if (b) for (const [it, v] of Object.entries(b.outflow || {})) if (v > 1e-9) outs.push(slotItem(it, v));
      util = Number.isFinite(I.util) ? Math.min(1, I.util) : null;
      break;
    }
    case 'smelter': case 'rollmill': case 'wiredraw': case 'electrolyzer': case 'assembler': {
      const rec = factoryRecipe(t, tile.params || {});
      if (!rec) break;
      for (const i of rec.inputs) ins.push(slotItem(i.item, (I.ops || 0) * i.kg)); // расход, а не то, что подвезли
      if (rec.energy.kind === 'elec') {
        const need = (I.ops || 0) * rec.energy.E;
        ins.push(slotPower(need, `Электричество: ${powerText(need)}`));
      } else ins.push(slotPower(Math.abs(P), `Мощность на валу: ${powerText(Math.abs(P))}`));
      outs.push(slotItem(rec.output.item, (I.ops || 0) * rec.output.kg));
      util = I.capacity > 0 ? Math.min(1, (I.ops || 0) / I.capacity) : 0;
      break;
    }
    default: {
      // машина из модулей (TZ-A8): головка, шток, преобразователь
      const m = state && machineOf(state, key(x, y));
      const r = m && m.recipes && m.recipes[0];
      const rec = r && RECIPES[r.id];
      if (rec) {
        ins.push(slotItem(rec.input.item, (m.rate || 0) * rec.input.kg));
        if (m.delivers && m.delivers.P != null) ins.push(slotPower(m.delivers.P, `Мощность привода: ${powerText(m.delivers.P)}`));
        outs.push(slotItem(rec.output.item, (m.rate || 0) * rec.output.kg));
        util = r.ok ? Math.min(1, r.margin || 1) : 0;
      }
    }
  }
  return { ins, outs, util };
}

// строки, которые уже показаны полосой «вход → выход»
const IN_FLOW = /^(Рецепт|Вход: |Операций|Предел станка|Добыча|Руда на входе|Детали|Уголь|Ток в сеть|P в сеть|Сеть)/;

/** Плитки величин: [{q, value}] из строк инспектора (rowsFor и др.). */
export function statTiles(rows, { skipFlow = true, skipPower = false } = {}) {
  const out = [];
  for (const [label, value] of rows) {
    if (skipFlow && IN_FLOW.test(label)) continue;
    if (skipPower && /^(P|Мощность)$/.test(label)) continue; // мощность уже стоит в полосе «вход → выход»
    out.push({ q: quantOf(label), value, label });
  }
  return out;
}

// ───────────────────────── DOM ─────────────────────────

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function slotHtml(s, big) {
  const g = s.item ? itemIcon(s.item, big ? 30 : 24) : s.icon ? icon(s.icon, big ? 22 : 18) : `<i class="sym">${s.sym}</i>`;
  return `<span class="pl-slot${s.item ? ' item' : ''}" data-tip="${(s.tip || '').replace(/"/g, '&quot;')}">${g}</span>${s.text ? `<b>${s.text}</b>` : ''}`;
}

/** Полоса «входы → работа → выходы». tone: run | warn | stop | idle. */
export function renderFlow(box, flow, tone, big = false) {
  const sig = JSON.stringify([flow, tone]);
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.innerHTML = '';
  if (!flow.ins.length && !flow.outs.length) {
    box.style.display = 'none';
    return;
  }
  box.style.display = '';
  box.className = `pl-flow ${tone}${big ? ' big' : ''}`;
  const side = (list, cls) => {
    const s = el('div', `pl-side ${cls}`);
    for (const it of list) s.append(el('div', 'pl-cell', slotHtml(it, big)));
    return s;
  };
  if (flow.ins.length) box.append(side(flow.ins, 'in'));
  const mid = el('div', 'pl-mid');
  const bar = el('div', 'pl-bar');
  const fill = el('i');
  fill.style.width = `${Math.round((flow.util == null ? (tone === 'run' ? 1 : 0) : flow.util) * 100)}%`;
  bar.append(fill);
  mid.append(bar);
  if (flow.ins.length && flow.outs.length) mid.append(el('span', 'pl-arrow', icon('arrow-right', 14)));
  box.append(mid);
  if (flow.outs.length) box.append(side(flow.outs, 'out'));
}

/** Плитки величин. */
export function renderStats(box, tiles, big = false) {
  const sig = JSON.stringify(tiles.map((t) => [t.label, t.value]));
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.innerHTML = '';
  box.className = `pl-stats${big ? ' big' : ''}`;
  box.style.display = tiles.length ? '' : 'none';
  for (const t of tiles) {
    const c = el('div', 'pl-stat');
    c.dataset.tip = t.q.name;
    c.append(el('span', 'pl-q', quantBadge(t.q, big ? 16 : 14)), el('span', 'pl-v', t.value));
    box.append(c);
  }
}

/**
 * Значок детали с состоянием: работает — по кругу бежит тонкая дуга; стоит — красный крест в углу;
 * не хватает чего-то — жёлтый значок причины. Подсказка — целое предложение.
 */
export function renderBadge(holder, status, tile) {
  const info = statusInfo(status, tile);
  const sig = `${info.tone}:${info.icon}`;
  holder.dataset.tip = info.text;
  holder.dataset.tone = info.tone;
  if (holder.dataset.sig === sig) return;
  holder.dataset.sig = sig;
  let b = holder.querySelector('.pl-badge');
  if (!info.icon) {
    if (b) b.remove();
    return;
  }
  if (!b) {
    b = el('span', 'pl-badge');
    holder.append(b);
  }
  b.innerHTML = icon(info.icon, 12);
}

/** Склад как инвентарь: клетки предметов с запасом и потоком. */
export function renderInventory(box, I) {
  const totals = (I && I.totals) || {};
  const rates = (I && I.rates) || {};
  const items = Object.keys(ITEM_NAMES).filter((it) => (totals[it] || 0) > 1e-9 || (rates[it] || 0) > 1e-12);
  const sig = JSON.stringify(items.map((it) => [it, amountText(it, totals[it] || 0), rateText(it, rates[it] || 0)]));
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.innerHTML = '';
  box.className = 'pl-inv';
  for (const it of items) {
    const c = el('div', 'pl-inv-cell');
    c.dataset.tip = `${itemName(it)}: ${amountText(it, totals[it] || 0)}, ${rateText(it, rates[it] || 0)}`;
    c.innerHTML = `${itemIcon(it, 28)}<b>${amountText(it, totals[it] || 0)}</b><i>${rateText(it, rates[it] || 0)}</i>`;
    box.append(c);
  }
  if (!items.length) for (let i = 0; i < 4; i++) box.append(el('div', 'pl-inv-cell empty'));
}

// ── улучшения: гнёзда-квадраты, как слоты модулей в Factorio ──
const UP_ICON = { bearings: () => icon('bearing', 20), alloy: () => `<svg class="it" viewBox="0 0 512 512" width="22" height="22" aria-hidden="true">${GAME.anvil}</svg>`, fins: () => icon('heater', 20),
  carbide: () => `<svg class="it" viewBox="0 0 512 512" width="22" height="22" aria-hidden="true">${GAME['metal-disc']}</svg>`,
  buckets: () => icon('droplet', 20), airfoil: () => icon('fan', 20) };

/** Значок улучшения. */
export function upgradeIcon(id) {
  return UP_ICON[id] ? UP_ICON[id]() : icon('wrench', 20);
}

/**
 * Гнёзда улучшений. Нет улучшений у детали — один бледный крест. Пустое гнездо — бледный плюс.
 * onSlot(i, id) — щелчок по гнезду (мастерская снимает улучшение; инспектор открывает мастерскую).
 */
export function renderSlots(box, tile, onSlot) {
  const ups = upgradesFor(tile.type);
  const mods = modsOf(tile);
  const sig = JSON.stringify([ups.length, mods]);
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.innerHTML = '';
  box.classList.add('pl-slots');
  if (!ups.length) {
    const s = el('div', 'pl-up none', icon('x', 16));
    s.dataset.tip = 'Этой детали улучшения не нужны.';
    box.append(s);
    return;
  }
  for (let i = 0; i < SLOTS; i++) {
    const id = mods[i];
    const s = el('button', `pl-up${id ? ' on' : ''}`, id ? upgradeIcon(id) : icon('plus', 16));
    s.dataset.tip = id ? `${UPGRADES[id].name}. ${UPGRADES[id].why}` : 'Свободное гнездо для улучшения.';
    if (onSlot) s.addEventListener('click', () => onSlot(i, id));
    box.append(s);
  }
}

export { COMPONENTS };
