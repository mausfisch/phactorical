// Формулы-учебник (docs/ARCHITECTURE.md §12). Владелец — TZ-B3.
// values(ctx) подставляет живые числа; ctx = { tile, res, C, state }. Любая ошибка → '—'.
import { fmt, fmtPerMin } from './fmt.js';
import { defaultParams } from './components.js';

/** Проверка чисел: если какое-то не конечное — подстановки нет. */
function need(...xs) {
  for (const x of xs) if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('нет данных');
}

const p = (ctx) => ({ ...defaultParams(ctx.tile.type), ...(ctx.tile.params || {}) });
const info = (ctx) => (ctx.res && ctx.res.info) || {};
const om = (ctx) => (ctx.res ? ctx.res.omega : undefined);

function def(f) {
  const raw = f.values || (() => '');
  return {
    ...f,
    values(ctx) {
      try {
        return raw(ctx);
      } catch {
        return '—';
      }
    },
  };
}

const i = (s) => `<i>${s}</i>`;
const sub = (s) => `<sub>${s}</sub>`;

export const FORMULAS = [
  // ── глава 1 ──
  def({
    id: 'lever', chapter: 1, title: 'Момент силы',
    html: `${i('M')} = ${i('F')}·${i('R')}·sin ${i('α')}`,
    explain: 'Вращает не сила, а момент: сила × плечо × синус угла. Толкай перпендикулярно рукояти — sin 90° = 1.',
    appliesTo: ['crank'], unlock: 'start',
    values: (ctx) => {
      const { R, alphaDeg } = p(ctx);
      const F = ctx.C.F_WORKER;
      need(F, R, alphaDeg);
      const M = F * R * Math.sin((alphaDeg * Math.PI) / 180);
      return `${fmt(F, 'Н')} · ${fmt(R, 'м')} · sin ${alphaDeg}° = ${fmt(M, 'Н·м')}`;
    },
  }),
  def({
    id: 'hoist_load', chapter: 1, title: 'Нагрузка подъёмника',
    html: `${i('M')} = ${i('m')}·${i('g')}·${i('r')}`,
    explain: 'Бадью держит трос, намотанный на барабан радиуса r. Чем тяжелее бадья и толще барабан, тем больший момент нужен.',
    appliesTo: ['hoist'], unlock: 'start',
    values: (ctx) => {
      const { m, r } = p(ctx);
      const g = ctx.C.G;
      need(m, r, g);
      return `${fmt(m, 'кг')} · ${fmt(g, 'м/с²')} · ${fmt(r, 'м')} = ${fmt(m * g * r, 'Н·м')}`;
    },
  }),
  def({
    id: 'source_line', chapter: 1, title: 'Характеристика источника',
    html: `${i('M')} = ${i('M')}${sub('0')}·(1 − ${i('ω')}/${i('ω')}${sub('0')})`,
    explain: 'В игре момент этих источников линейно падает с оборотами. Если момент сопротивления выше M₀, источник не запускается. Реальные двигатели могут иметь другие характеристики.',
    appliesTo: ['crank', 'waterwheel', 'steam', 'windmill'], unlock: { event: 'stalled' },
    values: (ctx) => {
      const { M0, w0 } = info(ctx);
      const w = om(ctx);
      need(M0, w0, w);
      return `${fmt(M0, 'Н·м')} · (1 − ${fmt(w)}/${fmt(w0)}) = ${fmt(Math.max(0, M0 * (1 - w / w0)), 'Н·м')}`;
    },
  }),
  def({
    id: 'crank_speed', chapter: 1, title: 'Скорость ворота',
    html: `${i('ω')}${sub('0')} = ${i('v')}${sub('max')}/${i('R')}`,
    explain: 'Длинная рукоять даёт момент, но рукоять не может двигаться быстрее v_max: чем больше R, тем медленнее ворот.',
    appliesTo: ['crank'], unlock: { event: 'started' },
    values: (ctx) => {
      const { R } = p(ctx);
      const v = ctx.C.V_HAND;
      need(R, v);
      return `${fmt(v, 'м/с')} / ${fmt(R, 'м')} = ${fmt(v / R, 'рад/с')}`;
    },
  }),
  def({
    id: 'hoist_rate', chapter: 1, title: 'Добыча подъёмника',
    html: `${i('Q')} = ${i('m')}·${i('ω')}·${i('r')}/${i('h')}`,
    explain: 'Бадья поднимается со скоростью ω·r; за подъём на глубину h выносит m кг.',
    appliesTo: ['hoist'], unlock: { event: 'placed', tileType: 'hoist' },
    values: (ctx) => {
      const { m, r } = p(ctx);
      const w = om(ctx);
      const h = info(ctx).h;
      need(m, r, w, h);
      return `${fmt(m, 'кг')} · ${fmt(w, 'рад/с')} · ${fmt(r, 'м')} / ${fmt(h, 'м')} = ${fmt((m * w * r) / h, 'кг/с')}`;
    },
  }),
  def({
    id: 'power', chapter: 1, title: 'Мощность',
    html: `${i('P')} = ${i('M')}·${i('ω')}`,
    explain: 'Момент без скорости бесполезен, скорость без момента — тоже. Работу делает их произведение.',
    appliesTo: ['crank', 'waterwheel', 'steam', 'windmill', 'hoist', 'drill', 'press', 'brake'], unlock: { event: 'goal_progress', ratio: 0.5 },
    values: (ctx) => {
      const M = ctx.res && ctx.res.torque;
      const w = om(ctx);
      need(M, w);
      return `${fmt(M, 'Н·м')} · ${fmt(w, 'рад/с')} = ${fmt(M * w, 'Вт')}`;
    },
  }),
  def({
    id: 'max_power', chapter: 1, title: 'Максимум мощности',
    html: `${i('P')}${sub('max')} = ${i('M')}${sub('0')}·${i('ω')}${sub('0')}/4 при ${i('ω')} = ${i('ω')}${sub('0')}/2`,
    explain: 'Самая выгодная нагрузка — та, при которой источник крутится вдвое медленнее холостого хода.',
    appliesTo: ['crank', 'waterwheel', 'steam', 'windmill'], unlock: { event: 'goal_progress', ratio: 0.75 },
    values: (ctx) => {
      const { M0, w0 } = info(ctx);
      need(M0, w0);
      return `${fmt(M0, 'Н·м')} · ${fmt(w0, 'рад/с')} / 4 = ${fmt((M0 * w0) / 4, 'Вт')}`;
    },
  }),

  // ── глава 2 ──
  def({
    id: 'gear_ratio', chapter: 2, title: 'Передаточное отношение',
    html: `${i('ω')}${sub('2')} = ${i('ω')}${sub('1')}·${i('z')}${sub('1')}/${i('z')}${sub('2')}`,
    explain: 'Зубья не проскальзывают: маленькая шестерня крутится быстрее большой во столько раз, во сколько у неё меньше зубьев.',
    appliesTo: ['gearbox'], unlock: 'start',
    values: (ctx) => {
      const { z1, z2 } = p(ctx);
      const w1 = info(ctx).wIn;
      need(w1, z1, z2);
      return `${fmt(w1, 'рад/с')} · ${z1}/${z2} = ${fmt((w1 * z1) / z2, 'рад/с')}`;
    },
  }),
  def({
    id: 'gear_torque', chapter: 2, title: 'Момент через редуктор',
    html: `${i('M')}${sub('2')} = ${i('M')}${sub('1')}·(${i('z')}${sub('2')}/${i('z')}${sub('1')})·${i('η')}`,
    explain: 'Мощность почти не меняется: выиграл в скорости — проиграл в моменте. η съедает 5 %.',
    appliesTo: ['gearbox'], unlock: 'start',
    values: (ctx) => {
      const { z1, z2 } = p(ctx);
      const M1 = info(ctx).MIn;
      const eta = ctx.C.ETA_GEAR;
      need(M1, z1, z2, eta);
      return `${fmt(M1, 'Н·м')} · ${z2}/${z1} · ${fmt(eta)} = ${fmt(M1 * (z2 / z1) * eta, 'Н·м')}`;
    },
  }),
  def({
    id: 'efficiency_chain', chapter: 2, title: 'КПД цепочки',
    html: `${i('η')} = ${i('η')}${sub('1')}·${i('η')}${sub('2')}·…·${i('η')}${sub('n')}`,
    explain: 'Каждый вал и редуктор теряет немного. Длинная передача — это много маленьких потерь.',
    appliesTo: ['shaft', 'bevel', 'tee'], unlock: 'start',
    values: (ctx) => {
      const name = { shaft: 'ETA_SHAFT', bevel: 'ETA_BEVEL', tee: 'ETA_TEE' }[ctx.tile.type];
      const eta = ctx.C[name];
      need(eta);
      return `у этой детали η = ${fmt(eta)}, у десяти подряд ${fmt(eta ** 10)}`;
    },
  }),
  def({
    id: 'reflected', chapter: 2, title: 'Нагрузка на источник',
    html: `${i('M')}${sub('ист')} = Σ ${i('M')}${sub('i')}·${i('k')}${sub('i')}/${i('η')}${sub('i')}`,
    explain: 'Источник чувствует все станки сразу, каждый — пересчитанный через передачи. Повышающий редуктор делает нагрузку тяжелее.',
    appliesTo: ['waterwheel', 'gearbox'], unlock: { event: 'stalled' },
    values: (ctx) => {
      const net = ctx.res && ctx.state && ctx.state.sim.networks[ctx.res.net];
      need(net && net.Mref, net && net.M0);
      return `${fmt(net.Mref, 'Н·м')} при M₀ = ${fmt(net.M0, 'Н·м')}`;
    },
  }),
  def({
    id: 'drill_rate', chapter: 2, title: 'Добыча бура',
    html: `${i('Q')} = ${i('c')}·${i('ω')}`,
    explain: 'Бур снимает породу за каждый оборот: быстрее крутится — больше руды. Момент ему нужен небольшой.',
    appliesTo: ['drill'], unlock: { event: 'placed', tileType: 'drill' },
    values: (ctx) => {
      const c = ctx.C.C_DRILL;
      const w = om(ctx);
      need(c, w);
      return `${fmt(c, 'кг/рад')} · ${fmt(w, 'рад/с')} = ${fmt(c * w, 'кг/с')}`;
    },
  }),
  def({
    id: 'belt_friction', chapter: 2, title: 'Трение ленты',
    html: `${i('M')} = ${i('μ')}·${i('g')}·${i('m′')}·${i('L')}·${i('r')}`,
    explain: 'Лента катится на роликах; сопротивление растёт с длиной. Длинная лента требует сильного привода.',
    appliesTo: ['belt', 'beltdrive'], unlock: { event: 'placed', tileType: 'beltdrive' },
    values: (ctx) => {
      const { MU_BELT: mu, G: g, M_LIN_BELT: ml, R_ROLLER: r } = ctx.C;
      const L = info(ctx).L;
      need(mu, g, ml, L, r);
      return `${fmt(mu)} · ${fmt(g)} · ${fmt(ml)} · ${fmt(L, 'м')} · ${fmt(r, 'м')} = ${fmt(mu * g * ml * L * r, 'Н·м')}`;
    },
  }),
  def({
    id: 'belt_capacity', chapter: 2, title: 'Пропускная способность',
    html: `${i('Q')}${sub('max')} = ${i('λ')}·${i('v')},  ${i('v')} = ${i('ω')}·${i('r')}`,
    explain: 'На метр ленты помещается не больше λ кг. Чтобы везти больше — крути быстрее.',
    appliesTo: ['belt', 'beltdrive'], unlock: { event: 'overloaded' },
    values: (ctx) => {
      const lam = ctx.C.LAMBDA_MAX;
      const { v, cap } = info(ctx);
      need(lam, v, cap);
      return `${fmt(lam, 'кг/м')} · ${fmt(v, 'м/с')} = ${fmt(cap, 'кг/с')}`;
    },
  }),
  def({
    id: 'press_rate', chapter: 2, title: 'Темп молота',
    html: `${i('n')} = ${i('ω')}/(2π·${i('k')})`,
    explain: 'Один оборот — один удар, на деталь нужно k ударов.',
    appliesTo: ['press'], unlock: { event: 'placed', tileType: 'press' },
    values: (ctx) => {
      const k = ctx.C.STRIKES_PER_PART;
      const w = om(ctx);
      need(k, w);
      return `${fmt(w, 'рад/с')} / (2π·${k}) = ${fmtPerMin(w / (2 * Math.PI * k), 'дет/мин')}`;
    },
  }),

  // ── глава 3 ──
  def({
    id: 'pv_work', chapter: 3, title: 'Работа цикла',
    html: `${i('W')} = ∮ ${i('p')} ${i('dV')}`,
    explain: 'Работа пара за цикл — это площадь петли на pV-диаграмме.',
    appliesTo: ['steam'], unlock: 'start',
    values: (ctx) => {
      const W = info(ctx).W;
      need(W);
      return `W = ${fmt(W / 1000, 'кДж')} за цикл`;
    },
  }),
  def({
    id: 'cutoff_work', chapter: 3, title: 'Работа с отсечкой',
    html: `${i('W')} = ${i('p')}${sub('к')}·${i('V')}·${i('c')}·(1 + ln(1/${i('c')})) − ${i('p')}${sub('в')}·${i('V')}`,
    explain: 'Впускаем пар только на часть хода c, дальше он расширяется сам и толкает поршень бесплатно.',
    appliesTo: ['steam'], unlock: 'start',
    values: (ctx) => {
      const { pBar, cutoff } = p(ctx);
      const V = ctx.C.V_S;
      const pe = ctx.C.P_EXHAUST;
      need(pBar, cutoff, V, pe);
      const c = Math.min(1, Math.max(0.1, cutoff));
      const W = pBar * 1e5 * V * c * (1 + Math.log(1 / c)) - pe * V;
      return `${fmt(pBar, 'бар')}, c = ${fmt(c)} → ${fmt(W / 1000, 'кДж')}`;
    },
  }),
  def({
    id: 'thermal_eff', chapter: 3, title: 'Тепловой КПД',
    html: `${i('η')} = ${i('W')}/${i('Q')}`,
    explain: 'Какая доля тепла пара стала работой. Остальное улетает в трубу вместе с выхлопом.',
    appliesTo: ['steam'], unlock: 'start',
    values: (ctx) => {
      const { W, Q, eta } = info(ctx);
      need(W, Q, eta);
      return `${fmt(W / 1000, 'кДж')} / ${fmt(Q / 1000, 'кДж')} = ${fmt(eta * 100, '%')}`;
    },
  }),
  def({
    id: 'carnot', chapter: 3, title: 'Предел Карно',
    html: `${i('η')}${sub('К')} = 1 − ${i('T')}${sub('х')}/${i('T')}${sub('г')}`,
    explain: 'Никакая машина не превзойдёт этот предел. Горячее котёл — выше потолок.',
    appliesTo: ['steam'], unlock: { event: 'goal_progress', ratio: 0.5 },
    values: (ctx) => {
      const Tc = ctx.C.T_COLD;
      const Th = info(ctx).Tsat;
      need(Tc, Th);
      return `1 − ${fmt(Tc, 'К')}/${fmt(Th, 'К')} = ${fmt((1 - Tc / Th) * 100, '%')}`;
    },
  }),
  def({
    id: 'coal_cap', chapter: 3, title: 'Уголь ограничивает скорость',
    html: `${i('ω')} ≤ π·${i('ṁ')}${sub('п')}/(${i('ρ')}·${i('c')}·${i('V')})`,
    explain: 'Котёл даёт столько пара, сколько угля сгорело. Полный впуск ест пар быстрее всего.',
    appliesTo: ['steam', 'coaldock'], unlock: { event: 'coal_limited' },
    values: (ctx) => {
      const { wCap, coalIn } = info(ctx);
      need(wCap, coalIn);
      return `уголь ${fmt(coalIn, 'кг/с')} → ω ≤ ${fmt(wCap, 'рад/с')}`;
    },
  }),
  def({
    id: 'optimal_cutoff', chapter: 3, title: 'Лучшая отсечка',
    html: `${i('c')}* = ${i('p')}${sub('в')}/${i('p')}${sub('к')}`,
    explain: 'Выгоднее всего расширять пар до давления выхлопа — тогда в трубу не уходит лишнее.',
    appliesTo: ['steam'], unlock: { event: 'goal_progress', ratio: 0.75 },
    values: (ctx) => {
      const { pBar } = p(ctx);
      const pe = ctx.C.P_EXHAUST;
      need(pBar, pe);
      return `${fmt(pe / 1e5, 'бар')} / ${fmt(pBar, 'бар')} = ${fmt(Math.min(1, Math.max(0.1, pe / (pBar * 1e5))))}`;
    },
  }),

  // ── финал ──
  def({
    id: 'tsiolkovsky', chapter: 4, title: 'Уравнение Циолковского',
    html: `Δ${i('v')} = ${i('v')}${sub('e')}·ln(${i('m')}${sub('0')}/${i('m')}${sub('1')})`,
    explain: 'Ракета разгоняется, выбрасывая массу. Скорость растёт лишь как логарифм отношения масс.',
    appliesTo: ['rocket'], unlock: 'start',
  }),
  def({
    id: 'staging', chapter: 4, title: 'Ступени',
    html: `Δ${i('v')} = Δ${i('v')}${sub('1')} + Δ${i('v')}${sub('2')} + …`,
    explain: 'Пустые баки — мёртвый груз. Сбросил ступень — и следующая начинает с лёгкой ракеты.',
    appliesTo: ['rocket'], unlock: { event: 'crash' },
  }),
  // ── модульные станки (TZ-B7): открываются при первой установке модуля ──
  def({
    id: 'crank_slider', chapter: 4, title: 'Кривошип-шатун',
    html: `${i('F')} = ${i('M')} / (${i('r')}·sin ${i('φ')})`,
    explain: 'У мёртвой точки sin φ → 0, и та же сила момента превращается в огромное усилие на ползуне. Поэтому прессы давят в конце хода.',
    appliesTo: ['crankslider', 'ram'], unlock: { event: 'placed', tileType: 'crankslider' },
    values: (ctx) => {
      const { r } = p(ctx);
      const M = ctx.res && ctx.res.torque;
      need(r, M);
      return `при φ = 90°: ${fmt(M, 'Н·м')} / ${fmt(r, 'м')} = ${fmt(M / r, 'Н')}`;
    },
  }),
  def({
    id: 'cam_lift', chapter: 4, title: 'Кулачок и падающий боёк',
    html: `${i('F')} = ${i('M')}·π / ${i('h')},  ${i('E')} = ${i('m')}·${i('g')}·${i('h')}`,
    explain: 'Кулачок медленно поднимает боёк на высоту h и отпускает. Падая, боёк отдаёт всю запасённую потенциальную энергию за миг удара.',
    appliesTo: ['cam', 'hammerhead'], unlock: { event: 'placed', tileType: 'cam' },
    values: (ctx) => {
      const { h } = p(ctx);
      need(h);
      return `подъём ${fmt(h, 'м')}: боёк 50 кг ударит с ${fmt(50 * ctx.C.G * h, 'Дж')}`;
    },
  }),
  def({
    id: 'screw_force', chapter: 4, title: 'Винт',
    html: `${i('F')} = 2π·${i('M')}·${i('η')} / ${i('p')}`,
    explain: 'За оборот винт проходит всего шаг p, поэтому сила огромна. Если угол подъёма резьбы меньше угла трения, η < ½ и винт держит груз сам — самоторможение.',
    appliesTo: ['screw', 'ram'], unlock: { event: 'placed', tileType: 'screw' },
    values: (ctx) => {
      const { p: pitch } = p(ctx);
      const M = ctx.res && ctx.res.torque;
      need(pitch, M);
      return `шаг ${fmt(pitch, 'м')}, момент ${fmt(M, 'Н·м')}`;
    },
  }),
  def({
    id: 'lever_rule', chapter: 4, title: 'Золотое правило механики',
    html: `${i('F')}${sub('2')} = ${i('F')}${sub('1')}·${i('a')}/${i('b')},  ${i('F')}${sub('1')}${i('s')}${sub('1')} = ${i('F')}${sub('2')}${i('s')}${sub('2')}`,
    explain: 'Выигрываешь в силе — проигрываешь в пути. Работа на входе и выходе одна и та же (без трения).',
    appliesTo: ['lever2'], unlock: { event: 'placed', tileType: 'lever2' },
    values: (ctx) => {
      const { a, b } = p(ctx);
      need(a, b);
      return `выигрыш в силе ×${fmt(a / b, '')}, ход ×${fmt(b / a, '')}`;
    },
  }),
  def({
    id: 'flywheel_energy', chapter: 4, title: 'Энергия маховика',
    html: `${i('E')} = ½·${i('J')}·${i('ω')}²`,
    explain: 'Маховик — аккумулятор: слабый источник долго раскручивает его, а он отдаёт энергию за один удар. Отдав ¾ энергии, он теряет половину скорости.',
    appliesTo: ['flywheel'], unlock: { event: 'placed', tileType: 'flywheel' },
    values: (ctx) => {
      const J = ctx.res && ctx.res.inertia;
      const w = om(ctx);
      need(J, w);
      return `½ · ${fmt(J, 'кг·м²')} · (${fmt(w, 'рад/с')})² = ${fmt(0.5 * J * w * w, 'Дж')}`;
    },
  }),
  def({
    id: 'work_stroke', chapter: 4, title: 'Энергия на рабочий ход',
    html: `${i('W')} = (${i('M')}${sub('0')} − ${i('M̄')})·${i('φ')} + ¾·½·${i('J')}·${i('ω')}²`,
    explain: 'За рабочий угол источник даёт не больше момента трогания сверх средней нагрузки, а маховик добавляет свою энергию. Головке хватает — операция идёт.',
    appliesTo: ['ram', 'hammerhead'], unlock: { event: 'placed', tileType: 'ram' },
  }),
  // ── TZ-A13: ветер и испытательный стенд ──
  def({
    id: 'wind_power', chapter: 4, title: 'Мощность ветра',
    html: `${i('P')} = ${i('C')}${sub('p')}·½·${i('ρ')}·π${i('R')}²·${i('v')}³`,
    explain: 'Ветер несёт энергию ½·ρ·v² в каждом кубометре, а через круг крыльев за секунду проходит π·R²·v кубометров. Забрать можно не больше 16/27 (предел Беца): воздух должен улететь дальше.',
    appliesTo: ['windmill'], unlock: { event: 'placed', tileType: 'windmill' },
    values: (ctx) => {
      const { Pmax, R, v } = info(ctx);
      need(Pmax, R);
      return `0,35 · ½ · 1,2 · π·(${fmt(R, 'м')})² · (${fmt(v, 'м/с')})³ = ${fmt(Pmax, 'Вт')}`;
    },
  }),
  def({
    id: 'prony', chapter: 4, title: 'Тормоз Прони',
    html: `${i('P')} = ${i('M')}${sub('т')}·${i('ω')}`,
    explain: 'Колодки держат известный момент; если вал всё равно крутится со скоростью ω, машина отдаёт ровно M·ω — всё уходит в тепло колодок. Так в XIX веке мерили мощность паровых машин.',
    appliesTo: ['brake'], unlock: { event: 'placed', tileType: 'brake' },
    values: (ctx) => {
      const { M } = p(ctx);
      const w = om(ctx);
      need(M, w);
      return `${fmt(M, 'Н·м')} · ${fmt(w, 'рад/с')} = ${fmt(M * w, 'Вт')}`;
    },
  }),
  // ── TZ-B9: завод ──
  def({
    id: 'faraday', chapter: 4, title: 'Закон Фарадея',
    html: `${i('m')} = ${i('M')}·${i('I')}·${i('t')} / (${i('z')}·${i('F')}),  ${i('E')} = ${i('U')}·${i('z')}·${i('F')} / ${i('M')}`,
    explain: 'Каждый атом металла забирает z электронов. Сколько заряда прошло — столько и металла на катоде. Энергия на килограмм — заряд на килограмм, умноженный на напряжение ванны: у алюминия 48 МДж/кг, у меди меньше 1.',
    appliesTo: ['electrolyzer'], unlock: { event: 'placed', tileType: 'electrolyzer' },
    values: (ctx) => {
      const I = (ctx.res && ctx.res.info) || {};
      need(I.ops);
      return `${fmt(I.ops * 60, '')} операций в минуту, сеть ${fmt(I.grid ? I.grid.supply : 0, 'Вт')}`;
    },
  }),
  def({
    id: 'rankine', chapter: 4, title: 'КПД ТЭЦ',
    html: `${i('P')}${sub('эл')} = ${i('ṁ')}·${i('q')}·${i('η')}${sub('к')}·0,6·(1 − ${i('T')}${sub('х')}/${i('T')}${sub('г')})·${i('η')}${sub('г')}`,
    explain: 'Игра оценивает КПД парового цикла как 60 % от предела Карно между 813 К и 313 К. Это параметр модели. Реальный КПД цикла Ренкина зависит от свойств пара и оборудования.',
    appliesTo: ['tpp_boiler', 'tpp_turbine', 'tpp_gen', 'tpp_tower'], unlock: { event: 'placed', tileType: 'tpp_turbine' },
    values: (ctx) => {
      const T = ctx.res && ctx.res.info && ctx.res.info.tpp;
      need(T && T.coal);
      return `${fmt(T.coal, 'кг/с')} · 29 МДж/кг · 0,88 · ${fmt(T.eta, '')} · 0,97 = ${fmt(T.Pe / 1e6, 'МВт')}`;
    },
  }),
  def({
    id: 'generator_power', chapter: 4, title: 'Генератор',
    html: `${i('P')}${sub('эл')} = ${i('η')}·${i('M')}·${i('ω')}`,
    explain: 'Генератор — это тормоз, который отдаёт энергию током. Чем сильнее нагрузка M, тем больше тока, но тем тяжелее валу.',
    appliesTo: ['generator'], unlock: { event: 'placed', tileType: 'generator' },
    values: (ctx) => {
      const { M } = p(ctx);
      const w = om(ctx);
      need(M, w);
      return `0,92 · ${fmt(M, 'Н·м')} · ${fmt(w, 'рад/с')} = ${fmt(0.92 * M * w, 'Вт')}`;
    },
  }),
  def({
    id: 'deform_work', chapter: 4, title: 'Работа деформации',
    html: `${i('W')} = ${i('σ')}·${i('V')}·ln(${i('A')}${sub('0')}/${i('A')}${sub('1')}) / ${i('η')}`,
    explain: 'Чтобы металл потёк, напряжение должно дойти до предела текучести σ во всём объёме. Логарифм — потому что каждое следующее обжатие идёт по уже вытянутому металлу.',
    appliesTo: ['rollmill', 'wiredraw'], unlock: { event: 'placed', tileType: 'rollmill' },
  }),
  def({
    id: 'smelt_heat', chapter: 4, title: 'Теплота плавки',
    html: `${i('m')}${sub('угля')} = ${i('m')}${sub('Fe')}·${i('Q')}${sub('Fe')} / (${i('q')}·${i('η')}${sub('печи')})`,
    explain: 'Восстановить и расплавить килограмм железа — около 8,5 МДж. Уголь даёт 29 МДж/кг, печь удерживает половину: на 0,6 кг железа уходит 0,35 кг угля.',
    appliesTo: ['smelter'], unlock: { event: 'placed', tileType: 'smelter' },
  }),
  // ── прочность и нагрев (TZ-B8): открываются, когда деталь впервые нагружена (overload) ──
  def({
    id: 'shaft_torsion', chapter: 2, title: 'Кручение вала',
    html: `${i('τ')} = 16·${i('M')} / (π·${i('d')}³)`,
    explain: 'Вал передаёт момент, и его волокна сдвигаются друг относительно друга. Предел стали ≈ 144 МПа. Медленный вал после понижающего редуктора несёт большой момент — его и рвёт.',
    appliesTo: ['shaft', 'bridge', 'tee', 'flywheel'], unlock: { event: 'overload', tileType: 'shaft' },
    values: (ctx) => {
      const L = ctx.res && ctx.res.load;
      need(L && L.tau, L && L.tauY);
      return `${fmt(L.tau / 1e6, 'МПа')} из ${fmt(L.tauY / 1e6, 'МПа')} — ${Math.round((L.tau / L.tauY) * 100)} %`;
    },
  }),
  def({
    id: 'shaft_twist', chapter: 2, title: 'Угол закручивания',
    html: `${i('φ')} = ${i('M')}·${i('L')} / (${i('G')}·${i('J')}${sub('p')}),  ${i('J')}${sub('p')} = π${i('d')}⁴/32`,
    explain: 'Длинный вал закручивается как пружина. На экране закрутка показана в 40 раз сильнее, но пропорционально моменту.',
    appliesTo: ['shaft', 'bridge'], unlock: { event: 'overload', tileType: 'shaft' },
  }),
  def({
    id: 'lewis', chapter: 2, title: 'Изгиб зуба (Льюис)',
    html: `${i('σ')} = ${i('F')}${sub('t')} / (${i('b')}·${i('m')}·${i('Y')}),  ${i('F')}${sub('t')} = 2${i('M')}/${i('d')}`,
    explain: 'Зуб шестерни — маленькая консоль. Малая шестерня на большом моменте ломает зубья первой: делайте ведущую шестерню крупнее.',
    appliesTo: ['gearbox', 'bevel', 'tee'], unlock: { event: 'overload', tileType: 'gearbox' },
    values: (ctx) => {
      const L = ctx.res && ctx.res.load;
      need(L && L.sigma, L && L.sigmaY);
      return `${fmt(L.sigma / 1e6, 'МПа')} из ${fmt(L.sigmaY / 1e6, 'МПа')}`;
    },
  }),
  def({
    id: 'hoop', chapter: 4, title: 'Разрыв обода',
    html: `${i('σ')} = ${i('ρ')}·${i('ω')}²·${i('r')}²`,
    explain: 'Центробежная сила растягивает обод маховика. Напряжение растёт с квадратом скорости — разгон в 2 раза даёт нагрузку в 4 раза.',
    appliesTo: ['flywheel'], unlock: { event: 'overload', tileType: 'flywheel' },
  }),
  def({
    id: 'heat_balance', chapter: 4, title: 'Нагрев от трения',
    html: `${i('C')}·d${i('T')}/d${i('t')} = ${i('P')}${sub('пот')} − ${i('h')}${i('A')}·(${i('T')} − ${i('T')}${sub('0')})`,
    explain: 'Потери превращаются в тепло. Деталь греется, пока теплоотдача не сравняется с потерями: T = T₀ + P/(hA). Выше 90 °C смазка сдаёт, выше 200 °C — заклинивание.',
    appliesTo: ['gearbox', 'bevel', 'tee', 'shaft', 'flywheel'], unlock: { event: 'overheat' },
    values: (ctx) => {
      const L = ctx.res && ctx.res.load;
      need(L && L.T);
      return `T = ${fmt(L.T - 273.15, '°C')}`;
    },
  }),
  def({
    id: 'critical_speed', chapter: 4, title: 'Критическая скорость',
    html: `${i('ω')}${sub('c')} = √(48·${i('E')}·${i('I')} / (${i('L')}³·${i('m')}))`,
    explain: 'У вала есть собственная частота. Если крутить его с ней, небольшой дисбаланс раскачивает вал до сильной вибрации. Проходите эту скорость быстро или меняйте передачу.',
    appliesTo: ['shaft', 'flywheel'], unlock: { event: 'overload', tileType: 'flywheel' },
    values: (ctx) => {
      const L = ctx.res && ctx.res.load;
      need(L && L.wc);
      return `ω_c = ${fmt(L.wc, 'рад/с')}, сейчас ${fmt(ctx.res.omega, 'рад/с')}`;
    },
  }),
  def({
    id: 'miner', chapter: 4, title: 'Усталость (Майнер)',
    html: `${i('D')} = Σ ${i('n')}${sub('i')} / ${i('N')}(${i('σ')}${sub('i')})`,
    explain: 'Каждый цикл выше предела выносливости откусывает долю ресурса. Когда сумма доходит до 1, деталь ломается даже без перегрузки. Ниже предела сталь живёт вечно.',
    appliesTo: ['shaft', 'flywheel'], unlock: { event: 'critical' },
  }),
  def({
    id: 'clutch_slip', chapter: 2, title: 'Фрикционная муфта',
    html: `${i('M')}${sub('сброс')} = ${i('μ')}·${i('F')}·${i('r')}${sub('ср')}·${i('n')}`,
    explain: 'Диски прижаты пружиной с силой F. Пока момент меньше μ·F·r·n (n — число пар трения), они держат. Больше — проскальзывают и размыкаются: дешёвая муфта вместо дорогого вала.',
    appliesTo: ['clutch'], unlock: { event: 'placed', tileType: 'clutch' },
    values: (ctx) => {
      const L = ctx.res && ctx.res.load;
      need(L && L.M, L && L.Ms);
      return `сейчас ${fmt(L.M, 'Н·м')} из ${fmt(L.Ms, 'Н·м')}${L.open > 0 ? ' — разомкнута' : ''}`;
    },
  }),
  def({
    id: 'boiler_hoop', chapter: 3, title: 'Котёл: давление рвёт обечайку',
    html: `${i('σ')} = ${i('p')}·${i('r')} / (${i('t')}·${i('φ')})`,
    explain: 'Пар давит на стенку котла изнутри, и лист тянется по окружности. Шов на заклёпках слабее листа (φ = 0,7). Котёл рассчитан на 6 бар с запасом 1,5 — около 9 бар он лопается. Клапан выше паспорта ставят только безумцы.',
    appliesTo: ['steam'], unlock: { event: 'placed', tileType: 'steam' },
    values: (ctx) => {
      const L = ctx.res && ctx.res.load;
      need(L && L.sigma, L && L.sigmaY);
      return `${fmt(L.p / 1e5, 'бар')} → σ = ${fmt(L.sigma / 1e6, 'МПа')} из ${fmt(L.sigmaY / 1e6, 'МПа')}`;
    },
  }),
];

const BY_ID = new Map(FORMULAS.map((f) => [f.id, f]));

/** @param {string} id */
export function formulaById(id) {
  return BY_ID.get(id);
}

/**
 * Формулы для типа компонента: открытые — по порядку учебника, закрытые — после.
 * @param {string} type @param {Set<string>} unlockedSet
 */
export function formulasFor(type, unlockedSet) {
  const all = FORMULAS.filter((f) => f.appliesTo.includes(type));
  return {
    unlocked: all.filter((f) => unlockedSet && unlockedSet.has(f.id)),
    locked: all.filter((f) => !unlockedSet || !unlockedSet.has(f.id)),
  };
}
