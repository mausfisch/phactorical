// Финал «Космодром» (TZ-B5): конструктор ракеты, уравнение Циолковского, полёт. Владелец — TZ-B5.
// Полёт — заранее рассчитанный план (flightPlan) и чистая функция положения от времени (rocketState);
// анимация только проигрывает их. Случайность — лишь в искрах пламени.
import { icon as uiIcon } from '../ui/icons.js';
import { C, rocketStages } from '../physics.js';
import { setScene } from './sceneManager.js';
import { formulaById } from '../formulas.js';
import { markCompleted } from '../save.js';
import { showEnding, hideAll } from '../ui/modals.js';
import { getTheme } from '../render/theme.js';
import { syncTheme } from '../render/renderer.js';
import { renderRocket } from '../render3d/rocket3d.js';
import * as post from '../render/post.js';
import * as audio from '../audio/audio.js';

export const LOSSES = 1500; // м/с: гравитация и сопротивление — константа
export const FLIGHT_TIME = 8; // с
const BURN_SHARE = 0.7; // горение — 70 % полёта
const V_ORBIT = 7900; // м/с
const MAX_STAGES = 3;
const ENGINE_IDS = ['solid', 'kerolox', 'hydrolox'];
const DEFAULT_STAGES = () => [{ engine: 'kerolox', fuel: 100 }];

const smooth = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/**
 * План полёта. Длительность горения ступени ∝ её Δv; всё горение — 0,7·FLIGHT_TIME.
 * @param {{engine:string, fuel:number}[]} stages stages[0] — нижняя
 */
export function flightPlan(stages) {
  const r = rocketStages(stages);
  const reason = r.launchMass > C.ROCKET.LAUNCH_LIMIT_T ? 'mass' : r.dv >= C.ROCKET.DV_TARGET ? null : 'dv';
  const Tb = BURN_SHARE * FLIGHT_TIME;
  const segments = [];
  let t = 0;
  r.stages.forEach((s, i) => {
    const d = r.dv > 0 ? (s.dv / r.dv) * Tb : Tb / r.stages.length;
    segments.push({ stage: i, t0: t, t1: t + d, dv: s.dv });
    t += d;
  });
  if (segments.length) segments[segments.length - 1].t1 = Tb; // без накопленной ошибки
  return { ok: reason === null, reason, dv: r.dv, launchMass: r.launchMass, vMax: Math.max(0, r.dv - LOSSES), segments, stages: r.stages };
}

/**
 * Положение ракеты в момент t. alt, down — условные 0…1; v — м/с.
 * Успех: после горения — орбита (alt = 1). Провал: подъём по инерции (coast), затем падение (fall), к FLIGHT_TIME — земля.
 */
export function rocketState(plan, t) {
  const Tb = BURN_SHARE * FLIGHT_TIME;
  const T = Math.min(Math.max(0, t), FLIGHT_TIME);
  const last = plan.segments.length - 1;
  let stage = last;
  for (const s of plan.segments) if (T < s.t1) { stage = s.stage; break; }
  if (plan.reason === 'mass') return { alt: 0, down: 0, v: 0, stage: 0, phase: 'fall' };
  const f = clamp01(T / Tb); // доля сожжённого Δv (длительности ∝ Δv)
  if (plan.ok) {
    if (T < Tb) return { alt: smooth(f), down: f * f * f, v: plan.vMax * f, stage, phase: 'burn' };
    return { alt: 1, down: 1 + (T - Tb) * 0.25, v: V_ORBIT, stage: last, phase: 'orbit' };
  }
  // провал: в конце горения высота Ab = ½·(v/v_орб); баллистика с вершиной на 40 % оставшегося времени
  const Ab = 0.5 * Math.min(0.99, plan.vMax / V_ORBIT);
  if (T < Tb) return { alt: Ab * smooth(f), down: 0.4 * f * f * f, v: plan.vMax * f, stage, phase: 'burn' };
  const Tf = FLIGHT_TIME - Tb;
  const ta = 0.4 * Tf;
  const g = Ab / (Tf * Tf * (0.5 - 0.4));
  const tau = T - Tb;
  const alt = Math.max(0, Ab + g * ta * tau - (g * tau * tau) / 2);
  const vy = g * (ta - tau); // условная вертикальная скорость
  const v = Math.min(plan.vMax, (plan.vMax * Math.abs(vy)) / Math.max(1e-9, g * ta));
  return { alt: tau >= Tf ? 0 : alt, down: 0.4 + 0.3 * (tau / Tf), v, stage: last, phase: tau < ta ? 'coast' : 'fall' };
}

// ───────────────────────── форматирование ─────────────────────────

const NNBSP = ' ';
const int = (x) => Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
const t1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
const ratio = (x) => (Math.round(x * 100) / 100).toFixed(2).replace('.', ',');
const pct = (x) => `${Math.round(x * 100)}${NNBSP}%`;

// ───────────────────────── сцена ─────────────────────────

const S = {
  stages: DEFAULT_STAGES(),
  root: null,
  els: null,
  flight: null, // { plan, t, debris:[], parts:[], sepDone:Set, done, endT, crashT }
  stars: null,
  time: 0,
};

const HIDE = ['hud', 'goals', 'inspector', 'palette', 'toasts', 'blueprints', 'stats'];

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function click(state, fn) {
  return () => {
    if (S.flight && !S.flight.done) return;
    state.events.push({ type: 'ui_click' });
    fn();
    render(state);
  };
}

function unlock(state, id) {
  if (!state.unlockedFormulas) state.unlockedFormulas = new Set();
  if (state.unlockedFormulas.has(id)) return;
  state.unlockedFormulas.add(id);
  state.events.push({ type: 'formula_unlocked', id });
}

export function enter(state, options) {
  S.stages = DEFAULT_STAGES();
  S.flight = null;
  S.time = 0;
  S.demo = options?.demo === true;
  unlock(state, 'tsiolkovsky');
  if (typeof document === 'undefined') return;
  hideAll();
  for (const id of HIDE) {
    const e = document.getElementById(id);
    if (e) e.style.display = 'none';
  }
  S.root = document.getElementById('rocket-ui');
  if (!S.root) return;
  S.root.style.display = 'block';
  build(state);
}

export function exit() {
  S.flight = null;
  if (S.root) {
    S.root.style.display = 'none';
    S.root.innerHTML = '';
  }
  S.root = null;
  S.els = null;
}

/** Каркас панели: заголовок, ступени, итоги, кнопки, результат. */
function build(state) {
  const r = S.root;
  r.innerHTML = '';
  const panel = el('div', 'rk-panel');
  const head = el('div', 'rk-head');
  head.append(el('h1', 'rk-title', 'Космодром'));
  // требования значками (переделка 13.12); пояснение — в подсказке, целыми предложениями
  const req = el('div', 'rk-req');
  const chip = (html, tip) => {
    const c = el('span', 'rk-chip');
    c.innerHTML = html;
    c.dataset.tip = tip;
    req.append(c);
  };
  chip(`${uiIcon('package', 15)}<b>1</b> т`, 'Полезная нагрузка — одна тонна.');
  chip(`<i class="sym">Δv</i><b>${int(C.ROCKET.DV_TARGET)}</b> м/с`, `Для орбиты нужно ${int(V_ORBIT)} м/с и ещё ${int(LOSSES)} м/с уходит на гравитацию и воздух.`);
  chip(`${uiIcon('weight', 15)}<b>≤ ${C.ROCKET.LAUNCH_LIMIT_T}</b> т`, `Стартовый стол выдерживает до ${C.ROCKET.LAUNCH_LIMIT_T} тонн.`);
  head.append(req);
  const stages = el('div', 'rk-stages');
  const add = el('button', 'rk-add');
  add.innerHTML = `${uiIcon('plus', 15)}<span>Добавить ступень</span>`;
  add.addEventListener('click', click(state, () => {
    if (S.stages.length < MAX_STAGES) S.stages.push({ engine: 'kerolox', fuel: 20 });
  }));
  const totals = el('div', 'rk-totals');
  const formulas = el('div', 'rk-formulas');
  const actions = el('div', 'rk-actions');
  const launchBtn = el('button', 'rk-launch primary', 'Пуск');
  launchBtn.addEventListener('click', () => {
    if (S.flight && !S.flight.done) return;
    state.events.push({ type: 'ui_click' });
    launch(state);
  });
  const menu = el('button', 'rk-menu', 'В меню');
  menu.addEventListener('click', () => {
    state.events.push({ type: 'ui_click' });
    setScene(state, 'menu');
  });
  actions.append(launchBtn, menu);
  const result = el('div', 'rk-result');
  result.setAttribute('role', 'status');
  panel.append(head, stages, add, totals, formulas, actions, result);
  r.append(panel);
  S.els = { panel, stages, add, totals, formulas, launch: launchBtn, result };
  render(state);
}

/** Перерисовать панель по текущей конфигурации. */
function render(state) {
  const E = S.els;
  if (!E) return;
  const plan = flightPlan(S.stages);
  const flying = !!(S.flight && !S.flight.done);
  E.panel.classList.toggle('rk-locked', flying);

  // ступени: сверху — верхняя, как на ракете
  E.stages.innerHTML = '';
  for (let i = S.stages.length - 1; i >= 0; i--) {
    const st = S.stages[i];
    const calc = plan.stages[i];
    const card = el('div', `rk-stage rk-${st.engine}`);
    const top = el('div', 'rk-stage-head');
    const nm = el('span', 'rk-stage-name', String(i + 1));
    nm.dataset.tip = i === 0 ? 'Нижняя ступень, работает первой.' : i === S.stages.length - 1 ? 'Верхняя ступень, работает последней.' : `Ступень ${i + 1}.`;
    top.append(nm);
    if (S.stages.length > 1) {
      const rm = el('button', 'rk-remove');
      rm.innerHTML = uiIcon('x', 14);
      rm.dataset.tip = 'Убрать ступень';
      rm.disabled = flying;
      rm.addEventListener('click', click(state, () => S.stages.splice(i, 1)));
      top.append(rm);
    }
    card.append(top);
    const seg = el('div', 'rk-seg');
    for (const id of ENGINE_IDS) {
      const e = C.ROCKET.ENGINES[id];
      const b = el('button', `rk-eng${st.engine === id ? ' on' : ''}`);
      b.append(el('span', 'rk-eng-name', e.name), el('span', 'rk-eng-meta', `vₑ ${int(e.ve)}`));
      b.dataset.tip = `${e.name}: газ вылетает со скоростью ${int(e.ve)} м/с, баки весят ${pct(e.s)} от топлива.`;
      b.disabled = flying;
      b.setAttribute('aria-pressed', String(st.engine === id));
      b.addEventListener('click', click(state, () => { st.engine = id; }));
      seg.append(b);
    }
    card.append(seg);
    const fuelRow = el('label', 'rk-fuel');
    const fl = el('span', 'rk-fuel-label');
    fl.innerHTML = uiIcon('droplet', 16);
    fl.dataset.tip = 'Топливо';
    fuelRow.append(fl);
    const range = el('input', 'rk-range');
    range.type = 'range';
    range.min = '1';
    range.max = '200';
    range.step = '1';
    range.value = String(st.fuel);
    range.disabled = flying;
    const val = el('span', 'rk-fuel-val', `${st.fuel} т`);
    range.addEventListener('input', () => {
      if (S.flight && !S.flight.done) return;
      st.fuel = Math.min(200, Math.max(1, Math.round(+range.value)));
      val.textContent = `${st.fuel} т`;
      renderNumbers(state);
    });
    range.addEventListener('change', () => state.events.push({ type: 'ui_click' }));
    fuelRow.append(range, val);
    card.append(fuelRow);
    const line = el('div', 'rk-line');
    line.dataset.stage = String(i);
    card.append(line);
    E.stages.append(card);
  }
  E.add.disabled = flying || S.stages.length >= MAX_STAGES;
  E.add.style.display = S.stages.length >= MAX_STAGES ? 'none' : '';
  renderNumbers(state);
}

/** Числа: строки ступеней, итоги, формулы, кнопка пуска — без пересборки карточек (ползунок не теряет фокус). */
function renderNumbers(state) {
  const E = S.els;
  if (!E) return;
  const plan = flightPlan(S.stages);
  const flying = !!(S.flight && !S.flight.done);
  for (const line of E.stages.querySelectorAll('.rk-line')) {
    const s = plan.stages[+line.dataset.stage];
    line.textContent = `m₀ = ${t1(s.m0)} т, m₁ = ${t1(s.m1)} т, m₀/m₁ = ${ratio(s.m0 / s.m1)}, Δv = ${int(s.dv)} м/с`;
  }

  // итоги: полоса Δv с меткой цели, стартовая масса
  const SCALE = 14000;
  E.totals.innerHTML = '';
  const dvRow = el('div', 'rk-dv');
  const dvl = el('div', 'rk-dv-label');
  dvl.innerHTML = `<i class="sym">Δv</i> <b>${int(plan.dv)}</b> / ${int(C.ROCKET.DV_TARGET)} м/с`;
  dvRow.append(dvl);
  const track = el('div', 'rk-track');
  const fill = el('div', `rk-fill${plan.dv >= C.ROCKET.DV_TARGET ? ' ok' : ''}`);
  fill.style.width = `${Math.min(100, (plan.dv / SCALE) * 100)}%`;
  const mark = el('div', 'rk-mark');
  mark.style.left = `${(C.ROCKET.DV_TARGET / SCALE) * 100}%`;
  track.append(fill, mark);
  dvRow.append(track);
  const heavy = plan.launchMass > C.ROCKET.LAUNCH_LIMIT_T;
  const mass = el('div', `rk-mass${heavy ? ' bad' : ''}`);
  mass.innerHTML = `${uiIcon('weight', 15)} <b>${t1(plan.launchMass)}</b> / ${C.ROCKET.LAUNCH_LIMIT_T} т`;
  mass.dataset.tip = heavy ? 'Ракета тяжелее, чем выдерживает стартовый стол.' : 'Стартовая масса ракеты.';
  E.totals.append(dvRow, mass);

  // формулы: Циолковский с подстановкой по ступеням; «Ступени» — если открыта
  E.formulas.innerHTML = '';
  const f = formulaById('tsiolkovsky');
  const card = el('div', 'formula-card rk-formula');
  card.append(el('div', 'formula-title', f ? f.title : 'Уравнение Циолковского'));
  const html = el('div', 'formula-html');
  html.innerHTML = f ? f.html : 'Δ<i>v</i> = <i>v</i><sub>e</sub>·ln(<i>m</i><sub>0</sub>/<i>m</i><sub>1</sub>)';
  card.append(html);
  plan.stages.forEach((s, i) => {
    const ve = C.ROCKET.ENGINES[s.engine].ve;
    card.append(el('div', 'formula-values', `Δv${'₁₂₃'[i]} = ${int(ve)}·ln(${t1(s.m0)}/${t1(s.m1)}) = ${int(s.dv)} м/с`));
  });
  E.formulas.append(card);
  if (state.unlockedFormulas && state.unlockedFormulas.has('staging')) {
    const g = formulaById('staging');
    const c2 = el('div', 'formula-card rk-formula');
    c2.append(el('div', 'formula-title', g.title));
    const h2 = el('div', 'formula-html');
    h2.innerHTML = g.html;
    c2.append(h2, el('div', 'formula-values', `${plan.stages.map((s) => int(s.dv)).join(' + ')} = ${int(plan.dv)} м/с`));
    c2.append(el('div', 'formula-why', g.explain));
    E.formulas.append(c2);
  }

  E.launch.disabled = flying || plan.reason === 'mass';
  E.launch.title = plan.reason === 'mass' ? 'Слишком тяжёлая для стартового стола' : '';
}

// ───────────────────────── полёт ─────────────────────────

export function launch(state) {
  const plan = flightPlan(S.stages);
  if (plan.reason === 'mass') return;
  S.flight = { plan, stages: S.stages.map((s) => ({ ...s })), t: 0, debris: [], parts: [], sep: 0, done: false, endT: 0, ended: false };
  if (S.els) S.els.result.textContent = '';
  state.events.push({ type: 'rocket_launch', dv: plan.dv });
  render(state);
}

function finishFlight(state) {
  const F = S.flight;
  F.done = true;
  const { plan } = F;
  if (plan.ok) {
    state.events.push({ type: 'orbit' });
    if (!S.demo) markCompleted(state, 'rocket');
    if (S.els) S.els.result.textContent = `Орбита! Запас Δv ${int(plan.dv - C.ROCKET.DV_TARGET)} м/с.`;
  } else {
    state.events.push({ type: 'crash' });
    const msg = [`Не хватило Δv: ${int(plan.dv)} м/с из ${int(C.ROCKET.DV_TARGET)}.`];
    if (F.stages.length === 1) {
      msg.push('С доступными двигателями и баками одной ступени не хватает Δv. Сбрось отработавшие баки по пути: добавь верхнюю ступень.');
      unlock(state, 'staging');
    }
    if (S.els) {
      S.els.result.innerHTML = '';
      for (const m of msg) S.els.result.append(el('p', null, m));
      const again = el('button', 'rk-again', 'Ещё раз');
      again.addEventListener('click', () => {
        state.events.push({ type: 'ui_click' });
        S.flight = null;
        S.els.result.innerHTML = '';
        render(state);
      });
      S.els.result.append(again);
    }
  }
  render(state);
}

export function update(state, dt) {
  S.time += dt;
  const F = S.flight;
  if (F) {
    const prevStage = rocketState(F.plan, F.t).stage;
    F.t += dt;
    const cur = rocketState(F.plan, F.t);
    // отделение ступеней
    for (let s = prevStage; s < cur.stage; s++) {
      state.events.push({ type: 'stage_sep', stage: s });
      F.debris.push({ stage: s, engine: F.stages[s].engine, fuel: F.stages[s].fuel, t: 0, alt: cur.alt, down: cur.down });
    }
    for (const d of F.debris) d.t += dt;
    F.debris = F.debris.filter((d) => d.t < 3);
    // пламя: искры (случайность допустима только здесь)
    if (cur.phase === 'burn') {
      for (let i = 0; i < 3; i++) F.parts.push({ x: (Math.random() - 0.5) * 6, y: 0, vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 80, life: 0.5 + Math.random() * 0.4, t: 0 });
    }
    for (const p of F.parts) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    F.parts = F.parts.filter((p) => p.t < p.life);
    if (F.parts.length > 240) F.parts.splice(0, F.parts.length - 240);
    if (!F.done && F.t >= FLIGHT_TIME) finishFlight(state);
    if (F.done && F.plan.ok && !F.ended) {
      F.endT += dt;
      if (F.endT >= 3) {
        F.ended = true;
        showEnding(() => setScene(state, 'menu'), { demo: S.demo });
      }
    }
  }
  audio.update(state, dt);
}

// ───────────────────────── рисование ─────────────────────────

function starField(W, H) {
  if (S.stars && S.stars.W === W && S.stars.H === H) return S.stars.list;
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const list = [];
  for (let i = 0; i < 140; i++) list.push({ x: rnd() * W, y: rnd() * H * 3, r: rnd() < 0.1 ? 1.6 : 0.9, k: 0.3 + rnd() * 0.7 });
  S.stars = { W, H, list };
  return list;
}

// Вид сцены (TZ-A12): язык постера PHASE, как в меню — лавандовые волосяные линии на чёрном,
// коралловый акцент, переливчатые ступени (коралл → лаванда → мята), линейки с рисками.
const LAV = '#a99bff';
const LAV_DIM = 'rgba(169,155,255,0.45)';
const CORAL = '#ff7a86';
const IRIS = ['#ff7a90', '#b28bff', '#6ee7d8'];
const INK = '#050407';
const ENGINE_IRIS = { solid: 0, kerolox: 1, hydrolox: 2 }; // выше vₑ — холоднее цвет полосы
const FONT = '-apple-system, "SF Pro Text", "Segoe UI", system-ui, sans-serif';

/** Ступени снизу вверх; (x, y) — низ ракеты. Чертёж: тёмный корпус, лавандовый контур, полоса двигателя. */
function drawStack(ctx, th, stages, x, y, from = 0) {
  let top = y;
  ctx.lineWidth = 1;
  for (let i = from; i < stages.length; i++) {
    const s = stages[i];
    const h = 22 + 0.55 * s.fuel;
    const w = 26 - (i - from) * 3;
    top -= h;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, top, w, h, 6);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.strokeStyle = LAV;
    ctx.stroke();
    // полоса двигателя: три ступени цвета топлива (жёсткие края)
    const c = ENGINE_IRIS[s.engine] ?? 1;
    const bands = [IRIS[c], IRIS[(c + 1) % 3], IRIS[(c + 2) % 3]];
    bands.forEach((col, k) => {
      ctx.fillStyle = col;
      ctx.fillRect(x - w / 2 + 3, top + h - 9 + k * 2, w - 6, 2);
    });
    // штриховка баков: доля топлива — сколько полос
    ctx.strokeStyle = LAV_DIM;
    ctx.beginPath();
    const n = Math.max(2, Math.round(h / 7));
    for (let k = 1; k < n; k++) {
      const yy = Math.round(top + 4 + ((h - 14) * k) / n) + 0.5;
      ctx.moveTo(x - w / 2 + 5, yy);
      ctx.lineTo(x + w / 2 - 5, yy);
    }
    ctx.stroke();
    // сопло
    ctx.beginPath();
    ctx.moveTo(x - w * 0.22, top + h);
    ctx.lineTo(x - w * 0.3, top + h + 5);
    ctx.lineTo(x + w * 0.3, top + h + 5);
    ctx.lineTo(x + w * 0.22, top + h);
    ctx.strokeStyle = LAV;
    ctx.stroke();
    top -= 3;
  }
  // обтекатель нагрузки — коралловый
  const w = 26 - (stages.length - from) * 3 + 3;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, top);
  ctx.quadraticCurveTo(x - w / 2, top - 16, x, top - 26);
  ctx.quadraticCurveTo(x + w / 2, top - 16, x + w / 2, top);
  ctx.closePath();
  ctx.fillStyle = CORAL;
  ctx.fill();
  return top - 26;
}

/** Каркасная сфера: контур, параллели, вращающиеся меридианы. */
function wireSphere(ctx, x, y, r, t, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = LAV;
  ctx.lineWidth = 1;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha *= 0.5;
  for (let k = -3; k <= 3; k++) {
    const yy = (r * k) / 4;
    const hw = Math.sqrt(r * r - yy * yy);
    ctx.beginPath();
    ctx.ellipse(x, y + yy, hw, hw * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let k = 0; k < 6; k++) {
    const q = ((k / 6) * Math.PI + t * 0.12) % Math.PI;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(Math.cos(q)) * r + 0.01, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function draw(ctx, state) {
  syncTheme(state);
  const th = getTheme();
  const scale = (ctx.getTransform && ctx.getTransform().a) || 1;
  const W = ctx.canvas.width / scale;
  const H = ctx.canvas.height / scale;
  const panelW = W > 760 ? 360 : 0;
  const cx = panelW + (W - panelW) / 2;
  const F = S.flight;
  const st = F ? rocketState(F.plan, F.t) : { alt: 0, down: 0, v: 0, stage: 0, phase: 'pad' };
  const stages = F ? F.stages : S.stages;
  const ok = F && F.plan.ok;
  // отъезд камеры к орбите после горения
  const zoom = ok && st.phase === 'orbit' ? clamp01((F.t - BURN_SHARE * FLIGHT_TIME) / (FLIGHT_TIME - BURN_SHARE * FLIGHT_TIME) + (F.endT || 0)) : 0;
  const zk = smooth(zoom);

  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);

  // мир: высота alt ∈ 0…1 → 2,4·H; камера держит ракету на 45 % высоты экрана
  const padY = H * 0.82;
  const worldUp = H * 2.4;
  const ry = padY - st.alt * worldUp;
  const camY = Math.min(0, ry - H * 0.45); // ≤ 0: сдвиг вверх
  const rx = cx + st.down * (W - panelW) * 0.25;
  const camX = Math.max(0, rx - cx);

  ctx.save();
  ctx.globalAlpha = 1 - zk;
  // звёзды (параллакс ×0,3)
  for (const s of starField(W, H)) {
    const y = ((s.y - camY * 0.3) % (H * 3)) - H * 2;
    if (y < 0 || y > H) continue;
    ctx.globalAlpha = (1 - zk) * s.k * 0.8;
    ctx.fillStyle = s.r > 1 ? '#ffffff' : LAV;
    ctx.fillRect(s.x, y, s.r, s.r);
  }
  ctx.globalAlpha = 1 - zk;
  ctx.translate(-camX, -camY);
  // планета: огромная каркасная дуга, слои атмосферы — пунктиром
  const R = W * 2.2;
  const py = padY + R - 6;
  ctx.beginPath();
  ctx.arc(cx, py, R, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.strokeStyle = LAV;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([2, 5]);
  for (let k = 1; k <= 3; k++) {
    ctx.beginPath();
    ctx.arc(cx, py, R + k * 26, Math.PI * 1.15, Math.PI * 1.85);
    ctx.globalAlpha = (1 - zk) * (0.5 - k * 0.12);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // параллели планеты под горизонтом
  ctx.globalAlpha = (1 - zk) * 0.28;
  for (let k = 1; k <= 5; k++) {
    ctx.beginPath();
    ctx.ellipse(cx, padY + k * k * 9, W * 1.2, 30 + k * 18, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1 - zk;
  // стартовая башня — ферма из волосяных линий
  ctx.strokeStyle = LAV;
  ctx.lineWidth = 1;
  const tx = cx + 48;
  ctx.beginPath();
  const TH = 300;
  ctx.moveTo(tx, padY);
  ctx.lineTo(tx, padY - TH);
  ctx.moveTo(tx + 14, padY);
  ctx.lineTo(tx + 14, padY - TH);
  for (let y = padY; y > padY - TH; y -= 16) {
    ctx.moveTo(tx, y);
    ctx.lineTo(tx + 14, y - 16);
  }
  ctx.moveTo(tx, padY - 110);
  ctx.lineTo(cx + 22, padY - 110);
  ctx.moveTo(tx, padY - 200);
  ctx.lineTo(cx + 20, padY - 200);
  ctx.stroke();
  ctx.fillStyle = CORAL;
  ctx.fillRect(tx + 5, padY - TH - 6, 4, 4);
  ctx.strokeStyle = LAV;
  ctx.beginPath();
  ctx.moveTo(cx - 48, padY + 0.5);
  ctx.lineTo(cx + 60, padY + 0.5);
  ctx.stroke();

  // отработавшие ступени: падают и кувыркаются
  if (F) {
    for (const d of F.debris) {
      const y0 = padY - d.alt * worldUp;
      const x0 = cx + d.down * (W - panelW) * 0.25 - 18 * d.t;
      ctx.save();
      ctx.globalAlpha = (1 - zk) * clamp01(1 - d.t / 3);
      ctx.translate(x0, y0 + 40 * d.t * d.t);
      ctx.rotate(-1.2 * d.t);
      drawStack(ctx, th, [{ engine: d.engine, fuel: d.fuel }], 0, 0);
      ctx.restore();
    }
  }

  // ракета
  const from = F ? (st.phase === 'orbit' ? stages.length - 1 : st.stage) : 0;
  const prev = F ? rocketState(F.plan, Math.max(0, F.t - 0.05)) : st;
  const tilt = F && st.phase !== 'orbit' ? Math.atan2((st.down - prev.down) * (W - panelW) * 0.25, Math.max(1e-6, (st.alt - prev.alt) * worldUp)) : 0;
  const crashed = F && F.done && !ok;
  if (!crashed) {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(st.phase === 'fall' ? Math.PI * 0.85 : Math.min(1.2, Math.max(-1.2, tilt)));
    if (F && st.phase === 'burn') {
      // пламя: три ступени — белое ядро, мята, коралл (жёсткие края)
      const fl = 1 + 0.15 * Math.sin(S.time * 40);
      // факел: три ступени (лаванда → коралл → белое ядро) и ударные «ромбы» по оси
      const glow = [[IRIS[1], 0.3, 15, 120], [IRIS[0], 0.75, 9, 74], ['#ffffff', 1, 4.5, 34]];
      for (const [c, a, w, h] of glow) {
        ctx.globalAlpha = a;
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(-w * 0.75, 4);
        ctx.quadraticCurveTo(-w * 1.05, 4 + h * fl * 0.35, 0, 4 + h * fl);
        ctx.quadraticCurveTo(w * 1.05, 4 + h * fl * 0.35, w * 0.75, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 3; k++) {
        const yy = 22 + k * 17 * fl;
        const r = 3.2 - k * 0.8;
        ctx.beginPath();
        ctx.moveTo(0, yy - r * 1.8);
        ctx.lineTo(r, yy);
        ctx.lineTo(0, yy + r * 1.8);
        ctx.lineTo(-r, yy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const p of F.parts) {
        ctx.globalAlpha = clamp01(1 - p.t / p.life);
        ctx.fillStyle = p.t < 0.2 ? '#ffffff' : CORAL;
        ctx.fillRect(p.x - 1, p.y, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    // TZ-A12: 3D-ракета (лак с переливом, полосы двигателей); пока three.js не загружен — чертёж
    const img = renderRocket(stages, from, S.time);
    if (img) ctx.drawImage(img.canvas, -img.ax, -img.ay, img.w, img.h);
    else drawStack(ctx, th, stages, 0, 0, from);
    ctx.restore();
  } else {
    // вспышка падения: три кольца — коралл, лаванда, мята
    const k = clamp01(F.t - FLIGHT_TIME);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(rx, padY, (20 + 50 * k) * (1 + i * 0.6), 0, Math.PI * 2);
      ctx.strokeStyle = IRIS[i];
      ctx.globalAlpha = clamp01(1 - k) * (1 - i * 0.25);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // орбита: каркасная планета, пунктир орбиты, коралловая нагрузка
  if (zk > 0) {
    ctx.save();
    ctx.globalAlpha = zk;
    const ox = cx;
    const oy = H * 0.5;
    const pr = Math.min(W - panelW, H) * 0.22;
    wireSphere(ctx, ox, oy, pr, S.time, 1);
    ctx.beginPath();
    ctx.ellipse(ox, oy, pr * 1.6, pr * 0.5, -0.25, 0, Math.PI * 2);
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = LAV;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
    const a = (S.time * 0.6) % (Math.PI * 2);
    const ex = Math.cos(a) * pr * 1.6;
    const ey = Math.sin(a) * pr * 0.5;
    ctx.beginPath();
    ctx.arc(ox + ex * Math.cos(-0.25) - ey * Math.sin(-0.25), oy + ex * Math.sin(-0.25) + ey * Math.cos(-0.25), 5, 0, Math.PI * 2);
    ctx.fillStyle = CORAL;
    ctx.fill();
    ctx.restore();
  }

  // линейка высоты справа (PHASE): риски каждые 10 км, коралловый ромб — ракета, крупные числа
  const altKm = F ? (st.phase === 'orbit' ? 200 : st.alt * 200) : 0;
  const rxL = W - 40;
  const y0 = H * 0.84;
  const y1 = H * 0.2;
  ctx.save();
  ctx.strokeStyle = LAV;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rxL + 0.5, y0);
  ctx.lineTo(rxL + 0.5, y1);
  for (let k = 0; k <= 20; k++) {
    const y = Math.round(y0 + ((y1 - y0) * k) / 20) + 0.5;
    const len = k % 5 === 0 ? 10 : 5;
    ctx.moveTo(rxL - len, y);
    ctx.lineTo(rxL, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.font = `500 10.5px ${FONT}`;
  ctx.fillStyle = 'rgba(169,155,255,0.8)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let k = 0; k <= 20; k += 5) ctx.fillText(`${k * 10}`, rxL - 14, y0 + ((y1 - y0) * k) / 20);
  const my = y0 + (y1 - y0) * clamp01(altKm / 200);
  ctx.translate(rxL, my);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = CORAL;
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();

  if (F) {
    ctx.save();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    const label = { burn: `Ступень ${st.stage + 1}`, coast: 'По инерции', fall: 'Падает', orbit: 'Орбита' }[st.phase];
    const big = `700 30px Unbounded, ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.font = big;
    ctx.fillText(`${int(altKm)}`, W - 72, 58);
    ctx.fillText(`${int(st.v)}`, W - 72, 112);
    ctx.font = `500 12px ${FONT}`;
    ctx.fillStyle = 'rgba(235,235,245,0.6)';
    ctx.fillText('км', W - 72, 76);
    ctx.fillText('м/с', W - 72, 130);
    ctx.fillStyle = st.phase === 'fall' ? CORAL : LAV;
    ctx.fillText(label, W - 72, 154);
    ctx.restore();
  }
  // шейдер света: свечение пламени и звёзд, виньетка
  post.apply(ctx, { strength: 0.55, threshold: 0.72, vignette: 0.3, ca: 0.004 });
}

/** Для тестов и отладки: текущее состояние сцены. */
export function _sceneState() {
  return S;
}
