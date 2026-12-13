// Кассандра рассказывает о детали (13.12, просьбы Skav): что деталь делает, как считается её мощность — с живыми
// числами из завода, и что делает каждый ползунок. Говорит целыми фразами, по-человечески, как наставник в новелле.
// В главах — при первом открытии инспектора этой детали; всегда — кнопкой «i».
// Каждая строка — { say, en }: числа подставляются по текущему языку (fmt сам знает язык).
import { fmt, fmtPct } from '../fmt.js';
import { C } from '../physics.js';
import { defaultParams } from '../components.js';

const g = (v, u) => (Number.isFinite(v) ? fmt(v, u) : '—');
const pct = (v) => (Number.isFinite(v) ? fmtPct(v) : '—');
const perMin = (kgs) => (Number.isFinite(kgs) ? fmt(kgs * 60, 'кг/мин') : '—');
const L = (say, en) => ({ say, en });

/** Строки про деталь. ctx = { tile, res, state }. Нет записи — null. */
export function partTalk(type, ctx) {
  const key = type.startsWith('tpp_') ? 'tpp' : type;
  const f = TALK[key];
  if (!f) return null;
  const res = ctx.res || {};
  const I = res.info || {};
  let p = ctx.tile.params || {};
  try { p = { ...defaultParams(type), ...p }; } catch { /* у детали нет параметров */ }
  const v = { w: g(res.omega, 'рад/с'), M: g(Math.abs(res.torque || 0), 'Н·м'), P: g(Math.abs(res.power || 0), 'Вт'), I, p, res, state: ctx.state };
  return f(v);
}

const TALK = {
  crank: (v) => [
    L('Это просто ворот, и крутишь его ты. Рука давит на рукоять примерно на двести ньютонов, но валу важна не сама сила, а момент: M = F·R·sin α.',
      'It\'s just a crank, and you\'re the one turning it. A hand pushes the handle with about two hundred newtons, but the shaft cares about torque, not force: M = F·R·sin α.'),
    L(`Смотри: вал сейчас делает ${v.w} и несёт ${v.M}. Перемножь одно на другое, и получится мощность: ${v.P}.`,
      `Look: the shaft is doing ${v.w} and carrying ${v.M}. Multiply the two and you get the power: ${v.P}.`),
    L(`Ползунок «Плечо рукояти» (сейчас ${g(v.p.R, 'м')}) — длина рычага. Длинное плечо даёт больше момента, но рука не бегает быстрее полутора метров в секунду, поэтому вал крутится медленнее.`,
      `The "Handle arm" slider (now ${g(v.p.R, 'м')}) is the lever length. A longer handle gives more torque, but a hand can't move faster than one and a half metres a second, so the shaft turns slower.`),
    L(`«Угол силы» (сейчас ${Math.round(v.p.alphaDeg)}°) — под каким углом ты давишь на рукоять. Лучше всего девяносто градусов: тогда sin α = 1 и вся сила идёт в момент, а не впустую в ось.`,
      `"Force angle" (now ${Math.round(v.p.alphaDeg)}°) is the angle you push the handle at. Ninety degrees is best: then sin α = 1 and all the force becomes torque instead of pressing into the axle.`),
  ],
  hoist: (v) => [
    L('Подъёмник вытягивает бадью с рудой из шахты. Чтобы бадья пошла вверх, вал должен дать момент не меньше M = m·g·r: вес бадьи на радиус барабана.',
      'The hoist pulls a bucket of ore up the shaft. To lift it, the shaft must give at least M = m·g·r: the bucket\'s weight times the drum radius.'),
    L(`Вал крутится со скоростью ${v.w}, бадья ползёт вверх со скоростью v = ω·r, и за минуту выходит ${perMin(v.res.rate)}.`,
      `The shaft turns at ${v.w}, the bucket creeps up at v = ω·r, and a minute brings ${perMin(v.res.rate)}.`),
    L(`«Масса бадьи» (сейчас ${g(v.p.m, 'кг')}) — сколько руды за один подъём. Тяжёлая бадья везёт больше, но и момента ей нужно больше. Если ворот не тянет, начни с того, что облегчишь бадью.`,
      `"Bucket mass" (now ${g(v.p.m, 'кг')}) is how much ore one lift carries. A heavy bucket carries more but needs more torque. If the crank can't pull, start by making the bucket lighter.`),
    L(`«Радиус барабана» (сейчас ${g(v.p.r, 'м')}) работает как передача. Тонкий барабан тянет легче, но бадья ползёт медленнее; толстый поднимает быстро, но требует сильного вала.`,
      `"Drum radius" (now ${g(v.p.r, 'м')}) works like a gear. A thin drum pulls easier but the bucket crawls; a thick one lifts fast but needs a strong shaft.`),
  ],
  shaft: (v) => [
    L('Сам по себе вал ничего не делает, он только передаёт вращение дальше. Зато на каждой клетке теряется примерно процент на трение, и на длинном валу эти проценты набегают.',
      'A shaft does nothing by itself, it just passes rotation along. But each cell loses about a percent to friction, and on a long shaft those percents add up.'),
    L(`Через этот вал идёт ${v.P} при скорости ${v.w}. Момент ${v.M} закручивает сталь, и если напряжение дойдёт до ста сорока мегапаскалей, вал сломается.`,
      `This shaft carries ${v.P} at ${v.w}. The ${v.M} torque twists the steel, and if the stress reaches a hundred and forty megapascals, it breaks.`),
    L('Чем короче путь от источника до станка, тем выше КПД. В мастерской можно поставить подшипники, они снижают трение, или сталь 40Х, она держит втрое больший момент.',
      'The shorter the path from source to machine, the higher the efficiency. In the workshop you can add bearings to cut friction, or 40Kh steel, which holds three times the torque.'),
  ],
  gearbox: (v) => [
    L('Редуктор меняет скорость на силу и обратно. Маленькая шестерня крутит большую, и выходной вал идёт медленнее, но тянет сильнее.',
      'A gearbox trades speed for strength and back. A small gear turns a big one, and the output shaft goes slower but pulls harder.'),
    L(`Сейчас зубья ${v.p.z1} к ${v.p.z2}, значит ω₂ = ω₁·${v.p.z1}/${v.p.z2}. Мощность почти не меняется, только около пяти процентов съедает трение зубьев.`,
      `Right now the teeth are ${v.p.z1} to ${v.p.z2}, so ω₂ = ω₁·${v.p.z1}/${v.p.z2}. Power barely changes; tooth friction eats only about five percent.`),
    L('Ползунки «Зубья ведущей» и «Зубья ведомой» задают это отношение. Медленному колесу и быстрому буру нужен повышающий редуктор: больше зубьев на ведущей, меньше на ведомой.',
      'The "Driving teeth" and "Driven teeth" sliders set that ratio. A slow wheel and a fast drill need a step-up: more teeth on the driving gear, fewer on the driven one.'),
    L('И будь осторожнее с маленькой шестернёй под большим моментом: её зубья ломаются первыми.',
      'And be careful with a small gear under a big torque: its teeth break first.'),
  ],
  bevel: () => [
    L('Угловой редуктор поворачивает вращение на девяносто градусов. Внутри две конические шестерни, и на них теряется около трёх процентов мощности.',
      'A bevel gearbox turns rotation by ninety degrees. Inside are two cone-shaped gears, and they lose about three percent of the power.'),
  ],
  tee: () => [
    L('Тройник делит вращение на две ветки. Источник чувствует обе нагрузки сразу, поэтому, если одна ветка тяжёлая, медленнее закрутится и другая.',
      'A tee splits rotation into two branches. The source feels both loads at once, so if one branch is heavy, the other slows down too.'),
  ],
  bridge: () => [
    L('Мостик пропускает вал над лентой или другим валом. Вращение идёт насквозь, а предметы под ним едут дальше.',
      'A bridge carries a shaft over a belt or another shaft. Rotation passes straight through, and items keep moving underneath.'),
  ],
  waterwheel: (v) => [
    L(`Колесо берёт силу у реки. Оно неторопливое, зато упрямое: даже стоя на месте, может дать ${g(v.I.M0, 'Н·м')}.`,
      `The wheel borrows its strength from the river. It's unhurried but stubborn: even standing still it can give ${g(v.I.M0, 'Н·м')}.`),
    L(`Сейчас оно крутится со скоростью ${v.w} и отдаёт ${v.P}. Без нагрузки разогналось бы до ${g(v.I.w0, 'рад/с')}.`,
      `Right now ω is ${v.w} and it gives ${v.P}. With no load it would spin up to ${g(v.I.w0, 'рад/с')}.`),
    L('Больше всего мощности колесо даёт на половине холостой скорости. Если нагрузить сильнее, оно почти встанет; если слабее, будет крутиться вхолостую. Подбирай редуктор так, чтобы попасть в середину.',
      'The wheel gives the most power at half its idle speed. Load it harder and it almost stops; load it less and it spins for nothing. Pick the gearbox to land in the middle.'),
    L('В мастерской есть ковши вместо плоских лопаток. Ковш разворачивает струю назад, и момент колеса растёт почти вдвое.',
      'The workshop has buckets instead of flat paddles. A bucket turns the water jet back, and the wheel\'s torque nearly doubles.'),
  ],
  windmill: (v) => [
    L('Ветряк берёт мощность у ветра по формуле P = Cp·½·ρ·π·R²·v³. Мне в ней больше всего нравится квадрат радиуса: сделай лопасти вдвое длиннее, и ветра поймаешь вчетверо больше.',
      'A windmill takes power from the wind by P = Cp·½·ρ·π·R²·v³. My favourite part is the squared radius: make the blades twice as long and you catch four times the wind.'),
    L(`Сейчас он отдаёт ${v.P}, а предел для этих лопастей — ${g(v.I.Pmax, 'Вт')}.`,
      `Right now it gives ${v.P}, and the limit for these blades is ${g(v.I.Pmax, 'Вт')}.`),
    L(`«Радиус крыльев» (сейчас ${g(v.p.R, 'м')}) — длина лопасти. Длинные лопасти дают больше мощности, но крутятся медленнее, так что дальше может понадобиться редуктор.`,
      `"Blade radius" (now ${g(v.p.R, 'м')}) is the blade length. Long blades give more power but turn slower, so you may need a gearbox after them.`),
    L('Больше шестнадцати двадцать седьмых мощности ветра взять нельзя, это предел Беца: воздух должен продолжать течь сквозь лопасти. Профильные лопасти из мастерской подбираются к нему ближе.',
      'You can\'t take more than sixteen twenty-sevenths of the wind\'s power, the Betz limit: the air has to keep flowing through. Airfoil blades from the workshop get closer to it.'),
  ],
  drill: (v) => [
    L('Бур грызёт породу с каждым оборотом, так что чем быстрее он крутится, тем больше руды. Сила ему почти не нужна, а вот обороты очень.',
      'The drill chews rock with every turn, so the faster it spins, the more ore you get. It barely needs force, but it really wants speed.'),
    L(`Прямо сейчас он делает ${v.w} и даёт ${perMin(v.res.rate)}.`,
      `Right now it's doing ${v.w} and giving ${perMin(v.res.rate)}.`),
    L('Если источник медленный, как водяное колесо, поставь между ними повышающий редуктор. А в мастерской есть твёрдосплавные зубья: с ними бур снимает на шестьдесят процентов больше при той же мощности.',
      'If the source is slow, like a water wheel, put a step-up gearbox between them. And the workshop has carbide teeth: with them the drill cuts sixty percent more for the same power.'),
  ],
  belt: () => [
    L('Лента везёт предметы туда, куда смотрит её стрелка. Принимает сзади и с боков, а отдаёт только вперёд.',
      'A belt carries items the way its arrow points. It takes them from behind and from the sides, and gives them only forward.'),
    L('Удобнее всего прокладывать её протяжкой: зажми кнопку мыши и веди. Пока лента в руке, у станков видны мятные стрелки выходов и лавандовые стрелки входов.',
      'It\'s easiest to lay it by dragging: hold the mouse button and draw. While you hold a belt, machines show mint arrows for outputs and lavender arrows for inputs.'),
    L('Сама лента не едет. Где-то на линии нужен привод, подключённый к валу, иначе груз будет стоять на месте.',
      'A belt doesn\'t move by itself. Somewhere on the line it needs a drive connected to a shaft, or the cargo just sits there.'),
  ],
  beltdrive: () => [
    L('Привод крутит всю ленту целиком. Вал подключается к нему сбоку, а лента проходит насквозь.',
      'The drive moves the whole belt. A shaft connects at its side, and the belt runs straight through.'),
    L('Скорость ленты — это скорость вала на радиус шкива. Чем длиннее лента и чем больше на ней груза, тем больший момент нужен приводу.',
      'Belt speed is shaft speed times pulley radius. The longer the belt and the more cargo on it, the more torque the drive needs.'),
  ],
  press: (v) => [
    L('Кузнечный молот куёт детали из руды. Руда приходит сбоку, вал подключается сзади, а готовые детали выходят вперёд.',
      'The forge hammer turns ore into parts. Ore comes in from the side, the shaft connects at the back, and finished parts come out the front.'),
    L(`К молоту приходит ${perMin(v.I.oreIn)} руды, и чтобы всё это перековать, ему нужно ${v.M} при ${v.w}.`,
      `${perMin(v.I.oreIn)} of ore reaches the hammer, and to forge all of it, it needs ${v.M} at ${v.w}.`),
    L('Каждая деталь — это один удар. Чем быстрее вал, тем больше ударов в минуту, но и мощности нужно больше: P = M·ω.',
      'Every part is one blow. The faster the shaft, the more blows a minute, but it also needs more power: P = M·ω.'),
    L('Если детали упираются в стену, выбери молот и поменяй сторону выхода в инспекторе. Это же делает клавиша O.',
      'If the parts run into a wall, select the hammer and change the output side in the inspector. The O key does the same.'),
  ],
  storage: () => [
    L('Склад принимает всё, что к нему привезут, с любой стороны. Требование главы считается именно здесь, так что все ленты в итоге должны вести сюда.',
      'Storage takes everything delivered to it, from any side. The chapter requirement is counted right here, so in the end every belt should lead here.'),
  ],
  coaldock: () => [
    L('К угольной пристани баржа привозит уголь. Его немного, поэтому машины, которые его жгут, стоит настраивать бережно.',
      'A barge brings coal to the dock. There isn\'t much of it, so tune the machines that burn it with care.'),
  ],
  steam: (v) => [
    L('Паровая машина жжёт уголь, кипятит воду, и пар толкает поршень. Но самое интересное тут даже не огонь, а отсечка.',
      'The steam engine burns coal, boils water, and the steam pushes a piston. But the most interesting part isn\'t the fire, it\'s the cutoff.'),
    L(`«Отсечка» (сейчас ${pct(v.p.cutoff)}) — какую часть хода поршня в цилиндр впускают свежий пар. Потом клапан закрывается, а пар дальше расширяется сам и толкает поршень бесплатно.`,
      `"Cutoff" (now ${pct(v.p.cutoff)}) is how much of the piston stroke gets fresh steam. Then the valve closes, and the steam keeps expanding and pushing the piston for free.`),
    L(`Ранняя отсечка тратит меньше угля на ту же работу, но и мощности даёт меньше. Сейчас КПД цикла ${pct(v.I.eta)}, а угля приходит ${g(v.I.coalIn, 'кг/с')}. Работа цикла — это площадь петли на pV-диаграмме.`,
      `An early cutoff burns less coal for the same work, but gives less power. Right now cycle efficiency is ${pct(v.I.eta)} and coal coming in is ${g(v.I.coalIn, 'кг/с')}. The cycle's work is the loop area on the pV diagram.`),
    L(`«Давление котла» (сейчас ${g(v.p.pBar, 'бар')}) — насколько сильно пар давит на поршень. Выше давление — больше момента, но и угля котёл съест больше.`,
      `"Boiler pressure" (now ${g(v.p.pBar, 'бар')}) is how hard the steam pushes the piston. Higher pressure means more torque, but the boiler eats more coal.`),
  ],
  tpp: (v) => {
    const T = v.I.tpp || {};
    return [
      L('Электростанция собирается из четырёх блоков: котёл стоит позади турбины, турбогенератор — перед ней, а градирня — сбоку.',
        'The power plant is four blocks: the boiler behind the turbine, the turbo-generator in front, and the cooling tower at the side.'),
      L(`Сейчас в котёл идёт ${g(T.coal, 'кг/с')} угля, а в сеть уходит ${g(T.Pe, 'Вт')}. Каждый килограмм угля даёт около двадцати девяти мегаджоулей тепла.`,
        `Right now ${g(T.coal, 'кг/с')} of coal goes into the boiler, and ${g(T.Pe, 'Вт')} goes to the grid. Every kilogram of coal gives about twenty-nine megajoules of heat.`),
      L('Только всё тепло в ток не превратить, как ни старайся. Предел ставит цикл Карно: η ≤ 1 − T_х/T_г. Поэтому градирня так важна: без холодной стороны электричества просто не будет.',
        'But you can\'t turn all the heat into current, however hard you try. The Carnot cycle sets the limit: η ≤ 1 − T_c/T_h. That\'s why the cooling tower matters: without a cold side there simply is no electricity.'),
    ];
  },
  pole: (v) => [
    L('Опора ЛЭП передаёт ток соседним клеткам и другим опорам на расстоянии до пяти клеток. Вся связанная сеть делит мощность на всех.',
      'A power pole passes current to neighbouring cells and to other poles up to five cells away. The whole connected grid shares the power.'),
    L(v.I.grid ? `В этой сети есть ${g(v.I.grid.supply, 'Вт')}, а нужно ${g(v.I.grid.demand, 'Вт')}. Если не хватает, каждый станок получает только долю, сейчас ${pct(Math.min(1, v.I.grid.k ?? 0))}.` : 'Эта опора пока ни к чему не подключена. Поставь её рядом с генератором или другой опорой.',
      v.I.grid ? `This grid has ${g(v.I.grid.supply, 'Вт')} and needs ${g(v.I.grid.demand, 'Вт')}. If it's short, every machine gets only a share, now ${pct(Math.min(1, v.I.grid.k ?? 0))}.` : 'This pole isn\'t connected to anything yet. Put it next to a generator or another pole.'),
  ],
  lamp: () => [
    L('Фонарь берёт из сети сто ватт и светит. Если фонари гаснут, значит, сети не хватает мощности.',
      'A lamp takes a hundred watts from the grid and glows. If lamps go dark, the grid is short on power.'),
  ],
  electrolyzer: (v) => [
    L('Электролизёр осаждает металл током: m = M·I·t/(z·F). Сколько заряда прошло через ванну, столько металла и осело на катоде.',
      'The electrolyzer deposits metal with current: m = M·I·t/(z·F). However much charge passes through the bath, that much metal settles on the cathode.'),
    L(v.I.grid ? `Сеть сейчас даёт ${pct(Math.min(1, v.I.grid.k ?? 0))} нужной мощности. Алюминию нужно сорок восемь мегаджоулей на килограмм, меди — меньше одного.` : 'Электролизёр не подключён к сети. Поставь рядом опору ЛЭП.',
      v.I.grid ? `The grid now gives ${pct(Math.min(1, v.I.grid.k ?? 0))} of the needed power. Aluminium takes forty-eight megajoules per kilogram, copper less than one.` : 'The electrolyzer isn\'t on the grid. Put a power pole next to it.'),
    L('«Рецепт» выбирает, какой металл выплавлять. Если алюминий идёт слишком медленно, дай станции больше угля или построй вторую.',
      '"Recipe" picks which metal to make. If aluminium comes too slowly, give the plant more coal or build a second one.'),
  ],
  generator: (v) => [
    L('Генератор похож на тормоз, только энергию он не греет впустую, а отправляет в сеть: P = η·M·ω.',
      'A generator is like a brake, except it doesn\'t waste the energy as heat; it sends it to the grid: P = η·M·ω.'),
    L(`Сейчас на валу ${v.P}, в сеть уходит ${g(v.I.Pe, 'Вт')}.`, `Right now there's ${v.P} on the shaft, and ${g(v.I.Pe, 'Вт')} goes to the grid.`),
    L(`«Нагрузка генератора» (сейчас ${g(v.p.M, 'Н·м')}) — с какой силой он тормозит вал. Больше нагрузка — больше тока, но если она превысит то, что даёт источник, вал встанет.`,
      `"Generator load" (now ${g(v.p.M, 'Н·м')}) is how hard it brakes the shaft. More load means more current, but if it exceeds what the source gives, the shaft stops.`),
  ],
  brake: (v) => [
    L('Тормоз-динамометр нужен, чтобы измерить источник. Он держит вал постоянным моментом, а всю мощность превращает в тепло.',
      'The brake dynamometer measures a source. It holds the shaft with a constant torque and turns all the power into heat.'),
    L(`«Момент тормоза» (сейчас ${g(v.p.M, 'Н·м')}) — с какой силой колодки сжимают вал. Подвигай его и посмотри, при каком моменте мощность источника максимальна.`,
      `"Brake torque" (now ${g(v.p.M, 'Н·м')}) is how hard the pads grip the shaft. Move it and see at what torque the source gives the most power.`),
  ],
  clutch: (v) => [
    L('Муфта защищает передачу. Пока момент небольшой, она крутится как обычный вал, а при перегрузке проскальзывает и спасает детали от поломки.',
      'A clutch protects the drive. While torque is small it turns like a normal shaft, and when overloaded it slips and saves the parts from breaking.'),
    L(`«Момент сброса» (сейчас ${g(v.p.Mslip, 'Н·м')}) — с какого момента она начинает проскальзывать. Ставь его чуть ниже того, что выдерживает самая слабая деталь за ней.`,
      `"Slip torque" (now ${g(v.p.Mslip, 'Н·м')}) is where it starts to slip. Set it a little below what the weakest part after it can take.`),
  ],
  flywheel: (v) => [
    L('Маховик запасает энергию вращения, E = ½·J·ω². Он сглаживает рывки: когда молот бьёт, маховик отдаёт энергию, а между ударами снова раскручивается.',
      'A flywheel stores rotational energy, E = ½·J·ω². It smooths out jerks: when the hammer strikes, the flywheel gives energy back, and between strikes it spins up again.'),
    L(`«Масса обода» (сейчас ${g(v.p.m, 'кг')}) и «Радиус маховика» (сейчас ${g(v.p.r, 'м')}) задают его инерцию J = m·r². Радиус важнее массы: он входит в квадрате.`,
      `"Rim mass" (now ${g(v.p.m, 'кг')}) and "Flywheel radius" (now ${g(v.p.r, 'м')}) set its inertia J = m·r². Radius matters more than mass: it's squared.`),
    L('Тяжёлый маховик дольше раскручивается, зато держит скорость, даже когда нагрузка скачет.',
      'A heavy flywheel takes longer to spin up, but it keeps its speed even when the load jumps around.'),
  ],
  crankslider: (v) => [
    L('Кривошип-шатун превращает вращение в движение туда-обратно, как в двигателе машины, только наоборот.',
      'A crank-slider turns rotation into back-and-forth motion, like a car engine running in reverse.'),
    L(`«Радиус кривошипа» (сейчас ${g(v.p.r, 'м')}) задаёт ход ползуна: он равен двум радиусам. Длинный ход нужен для тяжёлой работы, но требует большего момента на валу.`,
      `"Crank radius" (now ${g(v.p.r, 'м')}) sets the slider stroke: it's twice the radius. A long stroke is good for heavy work but needs more torque on the shaft.`),
  ],
  cam: (v) => [
    L('Кулачок поднимает толкатель и отпускает его. Так работают старые молоты: боёк поднимается и падает под собственным весом.',
      'A cam lifts a follower and drops it. That\'s how old hammers work: the head rises and falls under its own weight.'),
    L(`«Подъём кулачка» (сейчас ${g(v.p.h, 'м')}) — на какую высоту он поднимает. Чем выше подъём, тем сильнее удар, E = m·g·h, но тем больше момента нужно валу.`,
      `"Cam lift" (now ${g(v.p.h, 'м')}) is how high it raises things. The higher the lift, the harder the blow, E = m·g·h, but the more torque the shaft needs.`),
  ],
  screw: (v) => [
    L('Винт превращает вращение в медленное, но очень сильное давление. Так устроены прессы и домкраты.',
      'A screw turns rotation into slow but very strong pressure. That\'s how presses and jacks work.'),
    L(`«Шаг винта» (сейчас ${g(v.p.p, 'м')}) — на сколько он продвигается за оборот. Мелкий шаг давит сильнее, но медленнее, и больше энергии теряет на трении в резьбе.`,
      `"Screw pitch" (now ${g(v.p.p, 'м')}) is how far it advances per turn. A fine pitch presses harder but slower, and loses more energy to thread friction.`),
  ],
  lever2: (v) => [
    L('Рычагу несколько тысяч лет, и он до сих пор работает. Он меняет силу на расстояние: F₁·a = F₂·b.',
      'The lever is thousands of years old, and it still works. It trades force for distance: F₁·a = F₂·b.'),
    L(`«Плечо силы a» (сейчас ${g(v.p.a, 'м')}) и «Плечо груза b» (сейчас ${g(v.p.b, 'м')}): если a длиннее b, груз получает больше силы, но проходит меньший путь.`,
      `"Force arm a" (now ${g(v.p.a, 'м')}) and "Load arm b" (now ${g(v.p.b, 'м')}): if a is longer than b, the load gets more force but moves a shorter distance.`),
  ],
  hammerhead: (v) => [
    L('Боёк — рабочая часть молота. Он бьёт по заготовке, и вся его кинетическая энергия уходит в удар.',
      'The hammerhead is the working part of a hammer. It strikes the workpiece, and all its kinetic energy goes into the blow.'),
    L(`«Масса бойка» (сейчас ${g(v.p.m, 'кг')}) — чем он тяжелее, тем сильнее удар при той же скорости. Но поднимать или разгонять тяжёлый боёк тоже дороже.`,
      `"Hammer mass" (now ${g(v.p.m, 'кг')}): the heavier it is, the harder the blow at the same speed. But lifting or swinging a heavy head costs more too.`),
  ],
  bit: () => [
    L('Резец снимает металл прямо на валу. «Операция» выбирает, что он делает: нарезает зубья шестерёнок или протачивает заготовку.',
      'The cutter removes metal right on the shaft. "Operation" picks what it does: cut gear teeth or turn a blank.'),
  ],
  smelter: () => [
    L('Плавильная печь превращает руду в металл. Ей нужны руда, уголь для жара и вал, который качает воздух в топку.',
      'The smelter turns ore into metal. It needs ore, coal for heat, and a shaft that pumps air into the furnace.'),
    L('«Рецепт» выбирает, какой металл плавить: железо или медь. Для каждого нужна своя руда.',
      '"Recipe" picks which metal to smelt: iron or copper. Each needs its own ore.'),
  ],
  rollmill: () => [
    L('Прокатный стан раскатывает железо в листы между двумя вращающимися валками. Работа тяжёлая, поэтому вал ему нужен сильный.',
      'The rolling mill presses iron into sheets between two spinning rollers. It\'s heavy work, so it needs a strong shaft.'),
  ],
  wiredraw: () => [
    L('Волочильный стан протягивает медь сквозь узкое отверстие, и получается проволока. Без проволоки не собрать ни генератор, ни провода.',
      'The wire mill pulls copper through a narrow hole, and out comes wire. Without wire you can\'t build generators or power lines.'),
  ],
  assembler: () => [
    L('Сборщик собирает сложные изделия из того, что ты произвёл раньше. «Рецепт» выбирает, что собирать: мотор, раму или насос.',
      'The assembler builds complex products from what you made earlier. "Recipe" picks what to build: a motor, a frame or a pump.'),
  ],
};

/** Есть ли у детали рассказ. */
export function hasTalk(type) {
  return !!TALK[type.startsWith('tpp_') ? 'tpp' : type];
}

export { C };
