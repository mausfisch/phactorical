// Кассандра объясняет деталь (13.12, просьба человека): что она даёт, как считается мощность — с живыми числами
// из завода, и как поднять КПД. В главах — при первом открытии инспектора этой детали; всегда — кнопкой «i».
// Каждая строка — { say, en }: числа подставляются по текущему языку (fmt сам знает язык).
import { fmt, fmtPct } from '../fmt.js';
import { C } from '../physics.js';

const g = (v, u) => (Number.isFinite(v) ? fmt(v, u) : '—');
const pct = (v) => (Number.isFinite(v) ? fmtPct(v) : '—');
const perMin = (kgs) => (Number.isFinite(kgs) ? fmt(kgs * 60, 'кг/мин') : '—');
const L = (say, en) => ({ say, en });

/** Строки про деталь. ctx = { tile, res, state }. Нет записи — null. */
export function partTalk(type, ctx) {
  const f = TALK[type.startsWith('tpp_') ? 'tpp' : type];
  if (!f) return null;
  const res = ctx.res || {};
  const I = res.info || {};
  const p = ctx.tile.params || {};
  const v = { w: g(res.omega, 'рад/с'), M: g(Math.abs(res.torque || 0), 'Н·м'), P: g(Math.abs(res.power || 0), 'Вт'), I, p, res, state: ctx.state };
  return f(v);
}

const TALK = {
  crank: (v) => [
    L(`Ворот — это ты. Сила ${g(v.I.F, 'Н')} на рукояти ${g(v.p.R, 'м')} даёт момент M = F·R·sin α, сейчас ${g(v.I.M0, 'Н·м')} в покое.`,
      `The crank is you. A force of ${g(v.I.F, 'Н')} on a ${g(v.p.R, 'м')} handle gives torque M = F·R·sin α, ${g(v.I.M0, 'Н·м')} at rest.`),
    L(`Под нагрузкой вал крутится с ω = ${v.w} и несёт ${v.M}. Мощность — их произведение: P = M·ω = ${v.P}.`,
      `Under load the shaft turns at ω = ${v.w} carrying ${v.M}. Power is their product: P = M·ω = ${v.P}.`),
    L('Длинное плечо даёт момент, но рука не бежит быстрее 1,5 м/с, и ω падает. Больше всего мощности, когда угол 90°: sin α = 1.',
      'A long handle gives torque, but a hand can\'t move faster than 1.5 m/s, so ω drops. Power peaks at a 90° angle: sin α = 1.'),
  ],
  hoist: (v) => [
    L('Подъёмник тянет бадью с рудой из шахты. Чтобы она пошла вверх, нужен момент M = m·g·r: масса на радиус барабана.',
      'The hoist pulls a bucket of ore out of the mine. To lift it, it needs torque M = m·g·r: mass times drum radius.'),
    L(`Сейчас ω = ${v.w}, бадья идёт со скоростью v = ω·r, добыча ${perMin(v.res.rate)}.`,
      `Now ω = ${v.w}, the bucket rises at v = ω·r, output ${perMin(v.res.rate)}.`),
    L('Не тянет — нужен больший момент: длиннее плечо ворота или редуктор. Тонкий барабан тянет легче, но медленнее.',
      'If it can\'t lift, give it more torque: a longer crank handle or a gearbox. A thinner drum pulls easier but slower.'),
  ],
  shaft: (v) => [
    L('Вал передаёт вращение. Каждая клетка теряет 1 %, поэтому длинный вал — это много маленьких потерь.',
      'A shaft carries rotation. Each cell loses 1 %, so a long shaft is many small losses.'),
    L(`Через этот вал идёт ${v.P} при ω = ${v.w}. Момент ${v.M} закручивает его, и предел стали ≈ 144 МПа.`,
      `This shaft carries ${v.P} at ω = ${v.w}. The ${v.M} torque twists it, and steel gives up at ≈ 144 MPa.`),
    L('Короче путь от источника — выше КПД. Подшипники в мастерской снижают трение, сплав 40Х держит в три раза больший момент.',
      'A shorter path from the source means higher efficiency. Bearings in the workshop cut friction, 40Kh alloy holds three times the torque.'),
  ],
  gearbox: (v) => [
    L('Редуктор меняет скорость на момент: ω₂ = ω₁·z₁/z₂, а момент меняется обратно.',
      'A gearbox trades speed for torque: ω₂ = ω₁·z₁/z₂, and torque changes the other way.'),
    L(`Сейчас z₁/z₂ = ${v.p.z1 || 20}/${v.p.z2 || 20}. Мощность почти не меняется, трение зубьев съедает около 5 %.`,
      `Now z₁/z₂ = ${v.p.z1 || 20}/${v.p.z2 || 20}. Power barely changes, tooth friction eats about 5 %.`),
    L('Больше зубьев на ведомой — медленнее и сильнее. Маленькая шестерня под большим моментом ломает зубья первой.',
      'More teeth on the driven gear means slower and stronger. A small gear under a big torque breaks its teeth first.'),
  ],
  bevel: () => [
    L('Угловой редуктор поворачивает вращение на 90°. Внутри коническая передача, она теряет около 2 %.',
      'A bevel gearbox turns rotation by 90°. It\'s a conical gear pair that loses about 2 %.'),
  ],
  tee: () => [
    L('Тройник делит вращение на две ветки. Источник чувствует обе нагрузки сразу, каждую — через свои передачи.',
      'A tee splits rotation into two branches. The source feels both loads at once, each through its own gears.'),
  ],
  waterwheel: (v) => [
    L(`Колесо берёт мощность у течения реки. Оно медленное и очень сильное: пусковой момент ${g(v.I.M0, 'Н·м')}.`,
      `The wheel takes power from the river current. It's slow and very strong: stall torque ${g(v.I.M0, 'Н·м')}.`),
    L(`Сейчас ω = ${v.w}, P = M·ω = ${v.P}. Без нагрузки оно разогналось бы до ${g(v.I.w0, 'рад/с')}.`,
      `Now ω = ${v.w}, P = M·ω = ${v.P}. With no load it would spin up to ${g(v.I.w0, 'рад/с')}.`),
    L('Больше всего мощности на половине холостого хода, ω ≈ ω₀/2. Быстрым машинам после него нужен повышающий редуктор.',
      'Power peaks at half the idle speed, ω ≈ ω₀/2. Fast machines after it need a step-up gearbox.'),
  ],
  windmill: (v) => [
    L('Ветряк берёт мощность ветра: P = Cp·½·ρ·π·R²·v³. Лопасти вдвое длиннее дают вчетверо больше.',
      'A windmill takes power from the wind: P = Cp·½·ρ·π·R²·v³. Blades twice as long give four times the power.'),
    L(`Сейчас он отдаёт ${v.P}, предел для этих лопастей ${g(v.I.Pmax, 'Вт')}.`,
      `Now it gives ${v.P}, the limit for these blades is ${g(v.I.Pmax, 'Вт')}.`),
    L('Больше 16/27 мощности ветра не взять — предел Беца: воздух должен продолжать течь.',
      'You can\'t take more than 16/27 of the wind\'s power — the Betz limit: the air has to keep flowing.'),
  ],
  drill: (v) => [
    L('Бур режет породу каждым оборотом: чем быстрее крутится, тем больше руды. Момента ему нужно немного.',
      'The drill cuts rock every turn: the faster it spins, the more ore. It needs little torque.'),
    L(`Сейчас ω = ${v.w}, добыча ${perMin(v.res.rate)}.`, `Now ω = ${v.w}, output ${perMin(v.res.rate)}.`),
    L('Колесо медленное, поэтому между ними нужен повышающий редуктор: меньше зубьев на ведомой.',
      'The wheel is slow, so put a step-up gearbox between them: fewer teeth on the driven gear.'),
  ],
  belt: () => [
    L('Лента везёт предметы туда, куда смотрит её стрелка. Принимает сзади и с боков, отдаёт вперёд.',
      'A belt carries items the way its arrow points. It takes them from behind and the sides and gives them forward.'),
    L('Ставь её протяжкой: зажми мышь и веди. Сама лента не едет — где-то на линии нужен привод от вала.',
      'Lay it by dragging: hold the mouse and draw. A belt doesn\'t move by itself — it needs a drive from a shaft somewhere on the line.'),
    L('Метр ленты держит не больше λ кг. Если груз не успевает, раскрути привод быстрее.',
      'A metre of belt holds at most λ kg. If cargo piles up, spin the drive faster.'),
  ],
  beltdrive: () => [
    L('Привод крутит всю ленту целиком. Вал подключается к нему сбоку, лента идёт насквозь.',
      'The drive moves the whole belt. A shaft connects at its side, the belt runs straight through.'),
    L('Скорость ленты v = ω·r. Длинная лента сопротивляется сильнее, и приводу нужен больший момент.',
      'Belt speed is v = ω·r. A long belt resists more, and the drive needs more torque.'),
  ],
  press: (v) => [
    L('Молот куёт детали из руды. Руда приходит сбоку, вал сзади, детали выходят вперёд. Выход можно развернуть в инспекторе.',
      'The hammer forges parts out of ore. Ore comes from the side, the shaft from behind, parts go forward. You can turn the output in the inspector.'),
    L(`Сейчас приходит ${perMin(v.I.oreIn)} руды, нужен момент ${v.M} при ω = ${v.w}.`,
      `Now ${perMin(v.I.oreIn)} of ore comes in; it needs ${v.M} at ω = ${v.w}.`),
    L('Каждая деталь — это удар. Больше оборотов — больше ударов в минуту, но и мощности нужно больше: P = M·ω.',
      'Each part is a blow. More turns mean more blows a minute, but also more power: P = M·ω.'),
  ],
  storage: () => [
    L('Склад принимает всё, что привезли, с любой стороны. Требование главы считается здесь.',
      'Storage takes everything delivered, from any side. The chapter requirement is counted here.'),
  ],
  steam: (v) => [
    L('Паровая машина жжёт уголь. Отсечка c — доля хода поршня, пока пар впускают; дальше он расширяется сам и толкает бесплатно.',
      'A steam engine burns coal. Cutoff c is the part of the stroke while steam is admitted; after that it expands and pushes for free.'),
    L(`Сейчас отсечка ${pct(v.p.cutoff)}, КПД цикла ${pct(v.I.eta)}, угля приходит ${g(v.I.coalIn, 'кг/с')}.`,
      `Now the cutoff is ${pct(v.p.cutoff)}, cycle efficiency ${pct(v.I.eta)}, coal coming in ${g(v.I.coalIn, 'кг/с')}.`),
    L('Ранняя отсечка — меньше угля на ту же работу, но и мощность ниже. Работа цикла — площадь петли на pV-диаграмме.',
      'An early cutoff burns less coal for the same work, but gives less power. Cycle work is the loop area on the pV diagram.'),
  ],
  tpp: (v) => {
    const T = v.I.tpp || {};
    return [
      L('ТЭЦ собирается из четырёх блоков: котёл сзади турбины, турбогенератор спереди, градирня сбоку.',
        'The power plant is four blocks: boiler behind the turbine, turbo-generator in front, cooling tower at the side.'),
      L(`Сейчас угля ${g(T.coal, 'кг/с')}, в сеть ${g(T.Pe, 'Вт')}. Каждый килограмм угля даёт 29 МДж тепла.`,
        `Now coal ${g(T.coal, 'кг/с')}, to the grid ${g(T.Pe, 'Вт')}. Every kilogram of coal gives 29 MJ of heat.`),
      L('Предел — цикл Карно: η ≤ 1 − T_х/T_г. Без градирни холодной стороны нет, и электричества тоже.',
        'The limit is the Carnot cycle: η ≤ 1 − T_c/T_h. Without the cooling tower there\'s no cold side, and no electricity either.'),
    ];
  },
  pole: (v) => [
    L('Опора ЛЭП передаёт ток соседям и другим опорам до пяти клеток. Вся связанная сеть делит мощность поровну.',
      'A power pole passes current to neighbours and to poles up to five cells away. The whole connected grid shares the power.'),
    L(v.I.grid ? `В этой сети есть ${g(v.I.grid.supply, 'Вт')}, нужно ${g(v.I.grid.demand, 'Вт')}. Каждый станок получает долю k = ${pct(Math.min(1, v.I.grid.k ?? 0))}.` : 'Эта опора пока ни к чему не подключена.',
      v.I.grid ? `This grid has ${g(v.I.grid.supply, 'Вт')} and needs ${g(v.I.grid.demand, 'Вт')}. Every machine gets a share k = ${pct(Math.min(1, v.I.grid.k ?? 0))}.` : 'This pole isn\'t connected to anything yet.'),
  ],
  lamp: () => [
    L('Фонарь берёт 100 Вт из сети. Нет тока — нет света.', 'A lamp takes 100 W from the grid. No current, no light.'),
  ],
  electrolyzer: (v) => [
    L('Электролизёр осаждает металл током: m = M·I·t/(z·F). Сколько заряда прошло, столько металла на катоде.',
      'The electrolyzer deposits metal with current: m = M·I·t/(z·F). As much charge as passed, that much metal on the cathode.'),
    L(v.I.grid ? `Сеть даёт долю k = ${pct(Math.min(1, v.I.grid.k ?? 0))} нужной мощности. Алюминию нужно 48 МДж на килограмм, меди — меньше одного.` : 'Электролизёр не подключён к сети: поставь опору ЛЭП рядом.',
      v.I.grid ? `The grid gives a share k = ${pct(Math.min(1, v.I.grid.k ?? 0))} of the needed power. Aluminium takes 48 MJ per kilogram, copper less than one.` : 'The electrolyzer isn\'t on the grid: put a power pole next to it.'),
    L('Мало мощности — больше угля в ТЭЦ или вторая станция. Рецепт переключается значком предмета в инспекторе.',
      'Short on power? More coal for the plant or a second station. Switch the recipe with the item icon in the inspector.'),
  ],
  generator: (v) => [
    L('Генератор — тормоз, который отдаёт энергию током: P = η·M·ω уходит в сеть.',
      'A generator is a brake that gives its energy away as current: P = η·M·ω goes to the grid.'),
    L(`Сейчас на валу ${v.P}, в сеть ${g(v.I.Pe, 'Вт')}.`, `Now ${v.P} on the shaft, ${g(v.I.Pe, 'Вт')} to the grid.`),
  ],
};

/** Есть ли у детали рассказ. */
export function hasTalk(type) {
  return !!TALK[type.startsWith('tpp_') ? 'tpp' : type];
}

export { C };
