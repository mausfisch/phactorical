// Инспектор выбранного компонента: статус, параметры, числа, кастомные блоки, формулы.
// Владелец — TZ-A2. Чистые помощники (statusText, unlockHint, rowsFor) покрыты tests/ui.test.js.
import { touch } from '../edit/history.js';
import { COMPONENTS, defaultParams, outSides } from '../components.js';
import { C } from '../physics.js';
import { fmt, fmtPct, fmtPerMin } from '../fmt.js';
import { getTile, key } from '../state.js';
import { formulasFor } from '../formulas.js';
import { drawIcon } from '../render/drawComponents.js';
import { getPanel, togglePanel } from './panels.js';
import { ITEM_NAMES, ITEMS_FACTORY, factoryRecipe } from '../recipes.js';
import { copyRegion } from '../edit/selection.js';
import { repairTile } from '../sim/stress.js';
import { openWorkshop } from './workshop.js';
import { icon as uiIcon, statusInfo, itemIcon } from './icons.js';
import { talkAbout } from './tutorial.js';
import { hasTalk } from '../levels/partTalk.js';
import { PARAM_TIPS } from '../levels/paramTips.js';
import { flowFor, statTiles, renderFlow, renderStats, renderBadge, renderInventory, renderSlots } from './plate.js';

const STATUS = {
  ok: 'Работает',
  idle: 'Простаивает',
  stalled: 'Встал: не хватает момента',
  no_source: 'Нет источника силы',
  jammed: 'Заклинило: несовместимые передачи',
  conflict: 'Два источника в одной сети',
  blocked: 'Выходу некуда отдавать',
  overloaded: 'Лента перегружена',
  starved: 'Не хватает сырья',
  no_drive: 'У ленты нет привода',
  loop: 'Лента замкнута в кольцо',
  coal_limited: 'Не хватает угля',
  no_power: 'Нет электричества',
  low_power: 'Мало электричества: работает долей мощности',
  tpp_incomplete: 'ТЭЦ не собрана',
};

/** Подпись статуса решателя. */
export function statusText(status) {
  return STATUS[status] || '—';
}

/** Когда откроется закрытая формула. */
export function unlockHint(unlock) {
  if (unlock === 'start') return 'в начале главы';
  const e = unlock && unlock.event;
  if (e === 'stalled') return 'когда что-то встанет';
  if (e === 'started') return 'когда что-то запустится';
  if (e === 'goal_progress') return unlock.ratio >= 0.75 ? 'когда цель почти достигнута' : 'на полпути к цели';
  if (e === 'overloaded') return 'когда лента перегрузится';
  if (e === 'coal_limited') return 'когда не хватит угля';
  if (e === 'crash') return 'после неудачного пуска';
  if (e === 'placed') return `когда поставишь «${(COMPONENTS[unlock.tileType] || {}).name || unlock.tileType}»`;
  return 'позже';
}

const num = (x, unit, d) => (typeof x === 'number' && Number.isFinite(x) ? fmt(x, unit, d) : '—');
const pct = (x) => (typeof x === 'number' && Number.isFinite(x) ? fmtPct(x) : '—');
const perMin = (x, unit) => (typeof x === 'number' && Number.isFinite(x) ? fmtPerMin(x, unit) : '—');

/**
 * Строки «подпись — значение» для типа компонента.
 * @returns {[string, string][]}
 */
/** Мощность с приставкой: Вт, кВт, МВт (TZ-B9 — ТЭЦ даёт мегаватты). */
function pw(v) {
  if (!Number.isFinite(v)) return num(v, 'Вт');
  const a = Math.abs(v);
  return a >= 1e6 ? num(v / 1e6, 'МВт') : a >= 1e3 ? num(v / 1e3, 'кВт') : num(v, 'Вт');
}

export function rowsFor(tile, res, state) {
  const I = (res && res.info) || {};
  const w = res && res.omega;
  const M = res && res.torque;
  const P = res && res.power;
  switch (tile.type) {
    case 'crank':
      return [['M₀', num(I.M0, 'Н·м')], ['ω₀', num(I.w0, 'рад/с')], ['ω', num(w, 'рад/с')], ['M', num(M, 'Н·м')], ['P', num(P, 'Вт')], ['P max', num(I.M0 * I.w0 / 4, 'Вт')]];
    case 'waterwheel':
      return [['M₀', num(I.M0, 'Н·м')], ['ω₀', num(I.w0, 'рад/с')], ['ω', num(w, 'рад/с')], ['P', num(P, 'Вт')]];
    case 'steam':
      return [['ω', num(w, 'рад/с')], ['M₀', num(I.M0, 'Н·м')], ['P', num(P, 'Вт')], ['η', pct(I.eta)], ['η Карно', pct(I.carnot)],
        ['Уголь', `${num(I.coalIn, 'кг/с')} / нужно ${num(I.coalNeed, 'кг/с')}`],
        ...(Number.isFinite(I.pBoiler) ? [['Котёл', `${num(I.pBoiler, 'бар')} (клапан ${num(I.pValve, 'бар')})`]] : [])];
    case 'shaft': case 'bevel': case 'tee': case 'bridge':
      return [['ω', num(w, 'рад/с')], ['Поток P', num(P, 'Вт')]];
    case 'gearbox':
      return [['ω вх', num(I.wIn, 'рад/с')], ['ω вых', num(I.wOut, 'рад/с')], ['M вх', num(I.MIn, 'Н·м')], ['M вых', num(I.MOut, 'Н·м')], ['P', num(P, 'Вт')]];
    case 'hoist':
      return [['M', num(M, 'Н·м')], ['ω', num(w, 'рад/с')], ['Скорость бадьи', num(I.v, 'м/с')], ['Добыча', num(res && res.rate, 'кг/с')]];
    case 'drill':
      return [['M', num(M, 'Н·м')], ['ω', num(w, 'рад/с')], ['Добыча', num(res && res.rate, 'кг/с')]];
    case 'press':
      return [['M', num(M, 'Н·м')], ['ω', num(w, 'рад/с')], ['Руда на входе', num(I.oreIn, 'кг/с')], ['Детали', perMin(I.partsOut, 'дет/мин')]];
    case 'belt': case 'beltdrive':
      return [['v', num(I.v, 'м/с')], ['Загрузка', pct(I.util)], ['Пропускная', num(I.cap, 'кг/с')], ['Длина', num(I.L, 'м')]];
    case 'storage': {
      const r = I.rates || {};
      const t = I.totals || {};
      const k = C.ORE_PER_PART || 2;
      return [['Руда', `${num(r.ore, 'кг/с')}, всего ${num(t.ore, 'кг')}`], ['Уголь', `${num(r.coal, 'кг/с')}, всего ${num(t.coal, 'кг')}`],
        ['Детали', `${perMin((r.parts || 0) / k, 'дет/мин')}, всего ${num((t.parts || 0) / k, 'шт')}`],
        ...['plate', 'gear', 'bar', ...ITEMS_FACTORY].filter((it) => (r[it] || 0) > 0 || (t[it] || 0) > 0)
          .map((it) => [ITEM_NAMES[it], `${num(r[it], 'кг/с')}, всего ${num(t[it], 'кг')}`])];
    }
    case 'coaldock':
      return [['Поставка', num(res ? res.rate : C.COALDOCK_RATE, 'кг/с')]];
    case 'flywheel':
      return [['ω', num(w, 'рад/с')], ['Энергия ½Jω²', num(res && res.inertia > 0 ? 0.5 * res.inertia * w * w : NaN, 'Дж')], ['Поток P', num(P, 'Вт')]];
    // ── завод (TZ-B9) ──
    case 'smelter': case 'rollmill': case 'wiredraw': case 'electrolyzer': case 'assembler': {
      const rec = factoryRecipe(tile.type, tile.params || {});
      if (!rec) return [];
      const rows = [['Рецепт', `${rec.inputs.map((i) => `${ITEM_NAMES[i.item].toLowerCase()} ${num(i.kg, 'кг')}`).join(' + ')} → ${ITEM_NAMES[rec.output.item].toLowerCase()} ${num(rec.output.kg, 'кг')}`]];
      for (const i of rec.inputs) rows.push([`Вход: ${ITEM_NAMES[i.item].toLowerCase()}`, num(I.inRates ? I.inRates[i.item] : 0, 'кг/с')]);
      rows.push(['Операций', perMin(I.ops || 0, 'в мин')], ['Предел станка', perMin(I.capacity || 0, 'в мин')]);
      if (I.short) rows.push(['Не хватает', ITEM_NAMES[I.short]]);
      if (rec.energy.kind === 'elec') {
        rows.push(['Энергия на операцию', num(rec.energy.E / 1e6, 'МДж')]);
        if (I.grid) rows.push(['Сеть', `${pw(I.grid.supply)} из ${pw(I.grid.demand)}`]);
      } else rows.push(['ω', num(w, 'рад/с')], ['M', num(M, 'Н·м')]);
      return rows;
    }
    case 'generator':
      return [['ω', num(w, 'рад/с')], ['M', num(M, 'Н·м')], ['P в сеть', pw(I.Pe)],
        ...(I.grid ? [['Сеть', `${pw(I.grid.supply)}, нужно ${pw(I.grid.demand)}`]] : [['Сеть', 'не подключён']])];
    case 'pole': case 'lamp':
      return I.grid ? [['Сеть', `${pw(I.grid.supply)}, нужно ${pw(I.grid.demand)}`], ['Доля k', pct(I.grid.k)]] : [['Сеть', 'не подключено']];
    case 'tpp_boiler': case 'tpp_turbine': case 'tpp_gen': case 'tpp_tower': {
      const T = I.tpp;
      if (!T) return [['ТЭЦ', 'рядом нет турбины']];
      const rows = [];
      if (T.missing && T.missing.length) rows.push(['Не хватает', T.missing.join(', ')]);
      rows.push(['Уголь', num(T.coal, 'кг/с')], ['Тепло котла', pw(T.Pth)], ['КПД цикла', pct(T.eta)], ['Ток в сеть', pw(T.Pe)]);
      return rows;
    }
    case 'crankslider': case 'cam': case 'screw':
      return [['ω', num(w, 'рад/с')], ['Средний момент', num(M, 'Н·м')], ['P', num(P, 'Вт')]];
    default:
      return [];
  }
}

/** Динамика (TZ-B6): инерция, угловое ускорение, потери — для деталей на валу. */
export function dynamicRows(res) {
  if (!res || !(res.inertia > 0)) return [];
  const out = [['J (инерция)', num(res.inertia, 'кг·м²')]];
  if (Math.abs(res.alpha || 0) > 1e-3) out.push(['ε (разгон)', num(res.alpha, 'рад/с²')]);
  if ((res.loss || 0) > 1e-6) out.push(['Потери', num(res.loss, 'Вт')]);
  return out;
}

/** Прочность и нагрев (TZ-B8): «τ = 84 МПа из 144 (58 %) — запас 1,7», температура, ремонт. */
export function loadRows(load) {
  if (!load) return [];
  const rows = [];
  if (load.broken) return [['Состояние', load.repair > 0 ? `ремонт… ${num(load.repair, 'с')}` : 'сломано']];
  const pct = (x) => `${Math.round(x * 100)} %`;
  const reserve = load.u >= 1 ? ` — перегруз ×${num(load.u, '')}` : load.u > 0 ? ` — запас ${num(1 / load.u, '')}` : '';
  if (load.limit === 'slip') return [['Муфта', `${num(load.M, 'Н·м')} из ${num(load.Ms, 'Н·м')}${load.open > 0 ? ' — разомкнута' : ''}`]];
  if (load.limit === 'tau') rows.push(['Кручение τ', `${num(load.tau / 1e6, 'МПа')} из ${num(load.tauY / 1e6, 'МПа')} (${pct(load.u)})${reserve}`]);
  if (load.limit === 'p') rows.push(['Обечайка σ', `${num(load.sigma / 1e6, 'МПа')} из ${num(load.sigmaY / 1e6, 'МПа')} (${pct(load.u)})${reserve}`]);
  if (load.limit === 'sigma' || load.limit === 'hoop') rows.push([load.limit === 'hoop' ? 'Обод σ' : 'Зуб σ', `${num(load.sigma / 1e6, 'МПа')} из ${num(load.sigmaY / 1e6, 'МПа')} (${pct(load.u)})${reserve}`]);
  if (load.T > 298) rows.push(['Температура', num(load.T - 273.15, '°C')]);
  if (load.vib > 0.005) rows.push(['Вибрация', load.wc ? `ω_c = ${num(load.wc, 'рад/с')}` : 'есть']);
  if (load.D > 0.01) rows.push(['Усталость D', pct(load.D)]);
  return rows;
}

export const MAIN_ROWS = 7;

/**
 * Разбивка строк (Миллер): на виду — основные строки детали (до 7), предупреждение о нагрузке,
 * если деталь напряжена (u ≥ 0,7); остальное (динамика, прочность в норме) — в «Подробнее».
 */
export function splitRows(base, dyn, load, loadObj) {
  const urgent = loadObj && loadObj.u >= 0.7 ? load : [];
  const calm = urgent.length ? [] : load;
  const main = [...base.slice(0, MAIN_ROWS - urgent.length), ...urgent];
  const more = [...base.slice(MAIN_ROWS - urgent.length), ...dyn, ...calm];
  return { main, more };
}

/** Машина, в которую входит клетка (головка, шток, рычаг или преобразователь). */
export function machineOf(state, k) {
  const list = (state.sim && state.sim.machines) || [];
  return list.find((m) => m.head === k || m.conv === k || (m.tiles || []).includes(k)) || null;
}

/** Строки карточки машины (TZ-A8 T5): что выдаёт головка и чего не хватает. */
export function machineRows(m) {
  const d = m.delivers || {};
  const rows = [];
  if (d.F != null) rows.push(['Усилие', num(d.F / 1000, 'кН')]);
  if (d.E != null) rows.push(['Удар', num(d.E, 'Дж')]);
  if (d.M != null) rows.push(['Момент на резце', num(d.M, 'Н·м')]);
  if (d.omega != null) rows.push(['ω привода', num(d.omega, 'рад/с')]);
  rows.push(['Операций', perMin(m.rate, 'в мин')]);
  if (d.P != null) rows.push(['Мощность', num(d.P, 'Вт')]);
  return rows;
}

// ───────────────────────── DOM ─────────────────────────

let root = null;
let built = null; // { key, tile, levelId, unlockedSize, els }
let lastNumbers = 0;

export function initInspector() {
  if (typeof document === 'undefined') return;
  root = document.getElementById('inspector');
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function teardown() {
  if (built && built.panel && built.panel.unmount) built.panel.unmount(built.els.custom);
  built = null;
  if (root) root.innerHTML = '';
}

export function buildParams(container, tile, state, x, y) {
  const def = COMPONENTS[tile.type];
  const params = { ...defaultParams(tile.type), ...(tile.params || {}) };
  const controls = [];
  for (const [k, pd] of Object.entries(def.params || {})) {
    const row = el('div', 'insp-param');
    const head = el('div', 'insp-param-head');
    head.append(el('span', 'insp-param-label', pd.label));
    if (PARAM_TIPS[`${tile.type}.${k}`]) row.dataset.tip = PARAM_TIPS[`${tile.type}.${k}`]; // что делает ползунок
    const val = el('span', 'insp-param-val');
    head.append(val);
    row.append(head);
    const set = (value) => {
      touch(state, x, y, `param:${x},${y}:${k}`); // история: правки подряд — одно действие
      tile.params = { ...(tile.params || {}), [k]: value };
      state.events.push({ type: 'param_changed', x, y, key: k, value });
    };
    if (pd.kind === 'select') {
      const seg = el('div', 'insp-seg');
      // рецепт станка — значками выходного предмета, как выбор рецепта в Factorio
      const recOut = k === 'recipe' ? (o) => { const r = factoryRecipe(tile.type, { recipe: o }); return r && r.output.item; } : null;
      if (recOut) seg.classList.add('icons');
      const btns = pd.options.map((o) => {
        const b = el('button', 'insp-seg-btn', String(o));
        const it = recOut && recOut(o);
        if (it) {
          b.innerHTML = itemIcon(it, 22);
          b.dataset.tip = ITEM_NAMES[it] || String(o);
        }
        b.addEventListener('click', () => { set(o); state.events.push({ type: 'ui_click' }); });
        seg.append(b);
        return b;
      });
      row.append(seg);
      controls.push(() => {
        const cur = (tile.params || {})[k] ?? pd.default;
        btns.forEach((b, i) => {
          const active = pd.options[i] === cur;
          b.classList.toggle('on', active);
          if (b.getAttribute('aria-pressed') !== String(active)) b.setAttribute('aria-pressed', String(active));
        });
        val.textContent = pd.unit ? `${cur} ${pd.unit}` : '';
      });
    } else {
      const input = el('input', 'insp-range');
      input.type = 'range';
      input.setAttribute('aria-label', pd.label);
      input.min = pd.min; input.max = pd.max; input.step = pd.step;
      input.value = params[k];
      let dragging = false;
      input.addEventListener('pointerdown', () => { dragging = true; });
      input.addEventListener('pointerup', () => { dragging = false; });
      input.addEventListener('pointercancel', () => { dragging = false; });
      input.addEventListener('input', () => set(Number(input.value)));
      row.append(input);
      controls.push(() => {
        const cur = (tile.params || {})[k] ?? pd.default;
        if (!dragging && Number(input.value) !== cur) input.value = cur;
        val.textContent = pd.unit === '°' ? `${cur}°` : fmt(cur, pd.unit);
      });
    }
    container.append(row);
  }
  // выход станка: куда отдавать готовое (13.12). Стороны — относительно поворота детали.
  const sides = tile.locked ? [] : outSides(tile.type);
  if (sides.length > 1) {
    const row = el('div', 'insp-param');
    const head = el('div', 'insp-param-head');
    head.append(el('span', 'insp-param-label', 'Выход'));
    row.append(head);
    const seg = el('div', 'insp-seg icons');
    const ICO = { F: 'arrow-up', L: 'corner-up-left', R: 'corner-up-right', B: 'arrow-down' };
    const TIP = { F: 'Выход вперёд [O]', L: 'Выход влево [O]', R: 'Выход вправо [O]', B: 'Выход назад [O]' };
    const def0 = (COMPONENTS[tile.type].items || {}).out;
    const btns = sides.map((sd) => {
      const b = el('button', 'insp-seg-btn');
      b.innerHTML = uiIcon(ICO[sd], 18);
      b.dataset.tip = TIP[sd];
      b.addEventListener('click', () => {
        touch(state, x, y, `param:${x},${y}:out`);
        tile.params = { ...(tile.params || {}), out: sd === def0 ? undefined : sd };
        state.events.push({ type: 'param_changed', x, y, key: 'out', value: sd });
        state.events.push({ type: 'ui_click' });
      });
      seg.append(b);
      return b;
    });
    row.append(seg);
    container.append(row);
    controls.push(() => {
      const cur = (tile.params && tile.params.out) || def0;
      btns.forEach((b, i) => b.classList.toggle('on', sides[i] === cur));
    });
  }
  return controls;
}

function build(state, x, y, tile) {
  teardown();
  const def = COMPONENTS[tile.type];
  const els = {};
  // шапка: значок с состоянием, имя, мастерская, закрыть. Без описаний — состояние видно по значку.
  const head = el('div', 'insp-head');
  const holder = el('div', 'insp-iconbox');
  const icon = el('canvas', 'insp-icon');
  const dpr = window.devicePixelRatio || 1;
  icon.width = 52 * dpr; icon.height = 52 * dpr;
  const ic = icon.getContext('2d');
  ic.scale(dpr, dpr);
  drawIcon(ic, tile.type, 52);
  holder.append(icon);
  els.badge = holder;
  const name = el('div', 'insp-name', def.name);
  const ws = el('button', 'insp-btn');
  ws.innerHTML = uiIcon('maximize-2', 16);
  ws.dataset.tip = 'Мастерская [E]';
  ws.addEventListener('click', () => openWorkshop(state, x, y));
  const close = el('button', 'insp-btn');
  close.innerHTML = uiIcon('x', 16);
  close.dataset.tip = 'Закрыть [Esc]';
  close.addEventListener('click', () => { state.selected = null; });
  const info = el('button', 'insp-btn');
  info.innerHTML = uiIcon('info', 16);
  info.dataset.tip = 'Кассандра расскажет о детали';
  info.addEventListener('click', () => talkAbout(state, x, y));
  if (!hasTalk(tile.type)) info.style.display = 'none';
  head.append(holder, name, info, ws, close);
  const tabs = el('div', 'inspect-tabs');
  tabs.innerHTML = '<label><input type="radio" name="inspect-view" checked><span>Обзор</span></label><label><input type="radio" name="inspect-view"><span>Формулы</span></label>';
  root.append(tabs, head);

  els.flow = el('div', 'pl-flow');
  root.append(els.flow);
  els.inv = el('div', 'pl-inv');
  root.append(els.inv);
  els.stats = el('div', 'pl-stats');
  root.append(els.stats);

  els.controls = [];
  if (!tile.locked && (Object.keys(def.params || {}).length || outSides(tile.type).length > 1)) {
    const box = el('div', 'insp-params');
    els.controls = buildParams(box, tile, state, x, y);
    root.append(box);
  }
  const foot = el('div', 'insp-foot');
  els.slots = el('div', 'pl-slots');
  els.actions = el('div', 'insp-actions');
  foot.append(els.slots, els.actions);
  root.append(foot);
  els.custom = el('div', 'insp-custom');
  root.append(els.custom);
  els.formulas = el('div', 'insp-formulas');
  root.append(els.formulas);

  const panel = getPanel(tile.type);
  if (panel && panel.mount) panel.mount(els.custom, state, x, y);
  built = { key: key(x, y), tile, levelId: state.level && state.level.id, unlockedSize: -1, els, panel };
  root.style.display = 'block';
}

/** «Ещё 3 формулы откроются по ходу игры». */
export function lockedLine(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  const w = m10 === 1 && m100 !== 11 ? 'формула откроется' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'формулы откроются' : 'формул откроются';
  return `Ещё ${n} ${w} по ходу игры`;
}

function renderFormulas(state, x, y) {
  const { tile, els } = built;
  const { unlocked, locked } = formulasFor(tile.type, state.unlockedFormulas);
  els.formulas.innerHTML = '';
  els.formulaVals = [];
  if (!unlocked.length && !locked.length) return;
  for (const f of unlocked) {
    const card = el('div', 'formula-card');
    const t = el('div', 'formula-title', f.title);
    t.dataset.tip = f.explain; // «почему» — в подсказке, целыми предложениями
    const html = el('div', 'formula-html');
    html.innerHTML = f.html;
    const vals = el('div', 'formula-values');
    card.append(t, html, vals);
    els.formulas.append(card);
    els.formulaVals.push([f, vals]);
  }
  // закрытые — бледные замки, число и «когда» — в подсказке
  if (locked.length) {
    const row = el('div', 'insp-locked');
    row.dataset.tip = `${lockedLine(locked.length)}.`;
    for (let i = 0; i < Math.min(5, locked.length); i++) row.insertAdjacentHTML('beforeend', uiIcon('lock', 13));
    els.formulas.append(row);
  }
  built.unlockedSize = state.unlockedFormulas.size;
}

function refreshNumbers(state, x, y) {
  const { tile, els } = built;
  const res = state.sim.tiles[key(x, y)];
  const st = res ? res.status : null;
  const info = statusInfo(st, tile);
  renderBadge(els.badge, st, tile);
  root.dataset.tone = info.tone;
  const flow = flowFor(tile, res, state, x, y);
  renderFlow(els.flow, flow, info.tone);
  if (tile.type === 'storage') renderInventory(els.inv, res && res.info);
  else els.inv.style.display = 'none';
  const rows = tile.type === 'storage' ? [] : rowsFor(tile, res, state);
  const load = loadRows(res && res.load);
  const urgent = res && res.load && res.load.u >= 0.7 ? load : [];
  const m = machineOf(state, key(x, y));
  const mrows = m ? machineRows(m).filter(([k]) => k !== 'Операций') : [];
  renderStats(els.stats, statTiles([...urgent, ...rows, ...mrows, ...(urgent.length ? [] : load), ...dynamicRows(res)], { skipPower: flow.ins.length + flow.outs.length > 0 }));
  renderSlots(els.slots, tile, () => openWorkshop(state, x, y));
  const need = (tile.broken || tile.seized || tile.cracked) && !(tile.repairT > 0);
  const label = !need ? '' : tile.broken ? 'Починить' : tile.seized ? 'Расклинить' : 'Заменить';
  if (els.actions.dataset.label !== label) {
    els.actions.dataset.label = label;
    els.actions.innerHTML = '';
    if (label) {
      const b = el('button', 'insp-repair');
      b.innerHTML = `${uiIcon('wrench', 15)}<span>${label}</span>`;
      b.dataset.tip = 'Ремонт занимает 3 секунды.';
      b.addEventListener('click', () => repairTile(state, key(x, y)));
      els.actions.append(b);
    }
    if (m) {
      const save = el('button', 'insp-btn');
      save.innerHTML = uiIcon('layers', 16);
      save.dataset.tip = 'Сохранить машину как чертёж';
      save.addEventListener('click', () => saveMachine(state, m));
      els.actions.append(save);
    }
  }
  const ctx = { tile, res, C, state };
  for (const [f, node] of els.formulaVals || []) node.textContent = f.values(ctx);
}

/** Машина из модулей → черновик чертежа. */
function saveMachine(state, m) {
  const keys = [...new Set([...(m.tiles || []), m.conv].filter(Boolean))].map((q) => q.split(',').map(Number));
  const xs = keys.map((q) => q[0]);
  const ys = keys.map((q) => q[1]);
  state.blueprintDraft = copyRegion(state, { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
  togglePanel('blueprints', true);
}

/** Каждый кадр: следит за выбором, перестраивает при смене, числа — до 10 раз в секунду. */
export function updateInspector(state) {
  if (!root) return;
  const sel = state.selected;
  const tile = sel ? getTile(state, sel.x, sel.y) : null;
  if (!tile) {
    if (built) teardown();
    root.style.display = 'none';
    return;
  }
  const k = key(sel.x, sel.y);
  if (!built || built.key !== k || built.tile !== tile || built.levelId !== (state.level && state.level.id)) {
    build(state, sel.x, sel.y, tile);
  }
  if (built.unlockedSize !== state.unlockedFormulas.size) renderFormulas(state, sel.x, sel.y);
  for (const c of built.els.controls) c();
  if (built.panel && built.panel.update) built.panel.update(built.els.custom, state, sel.x, sel.y);
  const now = performance.now();
  if (now - lastNumbers > 100) {
    lastNumbers = now;
    refreshNumbers(state, sel.x, sel.y);
  }
}
