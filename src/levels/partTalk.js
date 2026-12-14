// Кассандра рассказывает о детали (13.12, просьбы Skav): что деталь делает, откуда её цифры и что делает каждый
// ползунок. Говорит просто, как наставник в новелле. Правила текста — в начале dialogues.js.
// В главах — при первом открытии инспектора этой детали; всегда — кнопкой «i».
// Каждая строка — { say, en, kk }: числа подставляются по текущему языку (fmt сам знает язык).
import { fmt, fmtPct } from '../fmt.js';
import { C } from '../physics.js';
import { defaultParams } from '../components.js';

const g = (v, u) => (Number.isFinite(v) ? fmt(v, u) : '—');
const pct = (v) => (Number.isFinite(v) ? fmtPct(v) : '—');
const perMin = (kgs) => (Number.isFinite(kgs) ? fmt(kgs * 60, 'кг/мин') : '—');
const L = (say, en, kk) => ({ say, en, kk });

/** Строки про деталь. ctx = { tile, res, state }. Нет записи — null. */
export function partTalk(type, ctx) {
  const key = TALK[type] ? type : type.startsWith('tpp_') ? 'tpp' : type;
  const f = TALK[key];
  if (!f) return null;
  const res = ctx.res || {};
  const I = res.info || {};
  let p = ctx.tile.params || {};
  try { p = { ...defaultParams(type), ...p }; } catch { /* у детали нет параметров */ }
  const v = { w: g(res.omega, 'рад/с'), M: g(Math.abs(res.torque || 0), 'Н·м'), P: g(Math.abs(res.power || 0), 'Вт'), I, p, res, state: ctx.state };
  const lines = f(v);
  // 14.12 (просьба Skav): что происходит внутри детали — вставляем второй-третьей репликой
  const inside = INSIDE[type];
  if (inside) lines.splice(1, 0, ...inside(v));
  return lines;
}

/** Что происходит внутри детали: процесс, а не только формула. */
const INSIDE = {
  crank: () => [L('Внутри ничего хитрого. Ручка на рычаге поворачивает вал, и всё, что ты прикладываешь рукой, уходит в вал за вычетом трения в опоре.',
    'Nothing clever inside. The handle on its arm turns the shaft, and everything your hand puts in goes into the shaft minus friction in the bearing.',
      "Иінтіректегі тұтқа білікті бұрады. Қолың жұмсаған энергияның біразы тіректегі үйкеліске кетеді, қалғаны білікке беріледі.")],
  hoist: () => [L('Вал вращает барабан, трос наматывается, и бадья идёт вверх по стволу шахты. Наверху её опрокидывают, руда высыпается на выход, а пустая бадья опускается обратно.',
    'The shaft turns the drum, the rope winds up, and the bucket climbs the mine shaft. At the top it tips over, the ore drops onto the output, and the empty bucket goes back down.',
      "Білік барабанды айналдырады. Арқан барабанға оралған сайын шелек шахта бойымен көтеріледі. Жоғарыда шелекті аударып, кенді төгеді. Бос шелек қайта түседі.")],
  gearbox: () => [L('Внутри две шестерни. Зубья одной давят на зубья другой, и сила в точке касания у обеих одинаковая. У большой шестерни эта сила приложена дальше от оси, поэтому момент на ней больше, а оборотов меньше.',
    'Inside are two gears. The teeth of one push on the teeth of the other, and the force at the contact point is the same for both. On the big gear that force acts farther from the axle, so it has more torque and fewer turns.',
      "Ішінде екі тісті дөңгелек бар. Бірінің тісі екіншісіне тіреледі, түйіскен жердегі күш екеуіне де бірдей түседі. Үлкен дөңгелекте күш осьтен алысырақ түседі, сондықтан оның моменті көбірек, ал айналымы баяуырақ.")],
  waterwheel: () => [L('Вода бьёт в лопатки и отдаёт им часть своей скорости. Чем медленнее крутится колесо, тем сильнее разница скоростей воды и лопатки, и тем сильнее толчок.',
    'Water hits the paddles and gives them part of its speed. The slower the wheel turns, the bigger the difference between water and paddle speed, and the harder the push.',
      "Су қалақшаларды итеріп, оларға қозғалыс береді. Дөңгелек баяу айналса, су мен қалақшаның жылдамдық айырмасы үлкейіп, соққысы күшейеді.")],
  windmill: () => [L('Ветер обтекает лопасть, и с одной стороны давление становится меньше, чем с другой. Эта разница поворачивает лопасти. Воздух за ветряком выходит медленнее, чем входил, и разница его энергии уходит в вал.',
    'Wind flows around the blade, and the pressure on one side drops below the other. That difference turns the blades. The air leaves slower than it came, and the energy difference goes into the shaft.',
      "Жел қалақшаны айналып өткенде оның екі жағында қысым айырмасы пайда болады. Сол айырма қалақшаларды бұрады. Жел қондырғысының артындағы ауа баяуырақ қозғалады. Ауаның жоғалтқан энергиясының бір бөлігі білікке беріледі.")],
  drill: () => [L('Коронка с зубьями вращается и прижимается к породе. Каждый зуб скалывает тонкую стружку, порода крошится, и шнек поднимает крошку наверх уже как руду.',
    'The crown with teeth spins and presses into the rock. Each tooth chips off a thin layer, the rock crumbles, and an auger carries the crumbs up as ore.',
      "Тісті ұштық жынысқа басылып айналады. Әр тіс жыныстың кішкене бөлігін сындырады. Бұрандалы тетік үгітілген кенді жоғары шығарады.")],
  press: () => [L('Вал через кривошип поднимает тяжёлый боёк и роняет его на заготовку. При ударе вся энергия бойка уходит в металл, и из куска руды получается деталь.',
    'Through a crank, the shaft lifts a heavy head and drops it onto the workpiece. On impact all the head\'s energy goes into the metal, and a lump of ore becomes a part.',
      "Білік иін арқылы ауыр соққышты көтеріп, дайындамаға түсіреді. Соққының энергиясы металға беріледі де, кен кесегінен бөлшек шығады.")],
  beltdrive: () => [L('Вал крутит шкив, а лента прижата к нему и держится трением. Шкив тянет ленту, и она едет по всей линии вместе с грузом.',
    'The shaft turns a pulley, and the belt is pressed against it and held by friction. The pulley pulls the belt, and it moves along the whole line with its cargo.',
      "Білік шкивті айналдырады. Таспа шкивке үйкеліс арқылы ілеседі. Шкив таспаны тартқанда, жүк онымен бірге жылжиды.")],
  steam: () => [L('В топке горит уголь и кипятит воду в котле. Пар под давлением впускают в цилиндр, он толкает поршень, а шатун превращает движение поршня во вращение вала. Отработанный пар выпускают, и цикл повторяется.',
    'Coal burns in the firebox and boils water in the boiler. Steam under pressure goes into the cylinder and pushes the piston, and a connecting rod turns the piston\'s motion into shaft rotation. The spent steam is let out and the cycle repeats.',
      "Ошақтағы көмір қазандағы суды қайнатады. Қысымдағы бу цилиндрге кіріп, поршеньді итереді. Шатун поршеньнің қозғалысын біліктің айналысына айналдырады. Пайдаланылған бу шыққан соң цикл қайталанады.")],
  tpp_boiler: () => [L('Котёл сжигает уголь и греет воду в трубах до перегретого пара, примерно 540 °C. Около двенадцати процентов тепла уходит с дымом, остальное получает пар.',
    'The boiler burns coal and heats water in its tubes into superheated steam, about 540 °C. Around twelve percent of the heat goes up the chimney, and the steam gets the rest.',
      "Қазандық көмір жағып, құбырдағы судан шамамен 540 °C аса қызған бу алады. Жылудың он екі пайыздайы түтінмен кетеді, қалғаны буға өтеді.")],
  tpp_turbine: () => [L('Пар из котла проходит через ряды лопаток турбины. Он расширяется, остывает, теряет давление и раскручивает ротор. Чем сильнее пар остынет внутри, тем больше работы он отдаст.',
    'Steam from the boiler passes through rows of turbine blades. It expands, cools, loses pressure and spins the rotor. The more the steam cools inside, the more work it gives.',
      "Қазандықтан шыққан бу турбинаның бірнеше қатар қалақшасынан өтеді. Бу ұлғайып, суып, қысымы төмендегенде роторды айналдырады. Бу турбинада көбірек суыса, көбірек жұмыс атқарады.")],
  tpp_gen: () => [L('На валу турбины вращается магнит, а вокруг него неподвижные медные обмотки. Меняющееся магнитное поле наводит в обмотках ток. Так вращение превращается в электричество, с КПД около 92 процентов.',
    'A magnet spins on the turbine shaft, with fixed copper windings around it. The changing magnetic field induces current in the windings. That\'s how rotation becomes electricity, at about 92 percent efficiency.',
      "Турбина білігіндегі магнит қозғалмай тұрған мыс орамдардың ортасында айналады. Өзгеріп тұрған магнит өрісі орамдарда ток тудырады. Айналу электр энергиясына айналады, ПӘК шамамен 92 пайыз.")],
  tpp_tower: () => [L('После турбины пар идёт в конденсатор, где его охлаждает вода из градирни. Пар снова становится водой и возвращается в котёл. Вода из конденсатора нагревается и остывает в градирне, отдавая тепло воздуху. Отсюда облака над ней.',
    'After the turbine, steam goes into a condenser where water from the cooling tower cools it. The steam turns back into water and returns to the boiler. The condenser water warms up and cools down in the tower, giving its heat to the air. That\'s where the clouds above it come from.',
      "Турбинадан шыққан буды конденсаторда салқындату мұнарасынан келген су суытады. Бу суға айналып, қазандыққа қайтады. Конденсаторды суытқан су жылуын мұнарада ауаға береді. Мұнараның үстіндегі бу бұлты осылай пайда болады.")],
  pole: () => [L('Настоящие ЛЭП передают ток под высоким напряжением: при той же мощности ток меньше, и потери в проводах I²R снижаются. В игре провода без потерь, но вся связанная сеть делит одну и ту же мощность.',
    'Real power lines carry current at high voltage: at the same power, current and I²R losses are lower. In the game the wires have no losses, but the whole connected grid shares the same power.',
      "Нақты электр желілерінде бірдей қуатты жоғары кернеумен жеткізгенде ток күші азаяды. Сымдағы I²R шығыны да азаяды. Ойында сымдарда шығын жоқ. Бір желіге қосылған құрылғылар қолда бар қуатты бөліседі.")],
  generator: () => [L('Внутри генератора вал вращает ротор с магнитами. Поле проходит через обмотки и наводит в них ток. Чем больше ток забирает сеть, тем сильнее обмотки тормозят ротор, поэтому генератор и ощущается как нагрузка.',
    'Inside the generator, the shaft spins a rotor with magnets. The field passes through the windings and induces current. The more current the grid draws, the harder the windings brake the rotor, which is why a generator feels like a load.',
      "Генератордың білігі магниттері бар роторды айналдырады. Магнит өрісі орамдарда ток тудырады. Желі көбірек ток алса, орамдар роторды күштірек тежейді. Сондықтан генератор білікке жүк түсіреді.")],
  electrolyzer: () => [L('В ванне расплав руды, в него опущены два электрода. Ток разрывает связи между металлом и кислородом: ионы металла идут к катоду и оседают на нём, кислород уходит к аноду. Для алюминия это делают при 960 °C, отсюда огромный расход энергии.',
    'The bath holds molten ore with two electrodes in it. The current breaks the bonds between metal and oxygen: metal ions go to the cathode and settle there, oxygen goes to the anode. For aluminium this happens at 960 °C, hence the huge energy use.',
      "Ваннадағы кен балқымасына екі электрод батырылады. Ток металл мен оттек арасындағы байланысты үзеді. Металл иондары катодқа барып тұнады, ал оттек анодқа барады. Алюминийді 960 °C шамасында алады, сондықтан көп энергия жұмсалады.")],
  smelter: () => [L('В печи уголь горит и забирает у руды кислород. Вал качает воздух в топку, без него жара не хватит. Из руды остаётся жидкий металл, его разливают в слитки.',
    'In the furnace, burning coal takes oxygen away from the ore. The shaft pumps air into the firebox, and without it there\'s not enough heat. What\'s left is liquid metal, poured into ingots.',
      "Пештегі көмір кеннен оттекті тартып алады. Білік ошаққа ауа айдайды, әйтпесе пеш жеткілікті қызбайды. Кеннен сұйық металл қалады, оны құймаға құяды.")],
  flywheel: () => [L('Маховик устроен просто, это тяжёлый диск на валу. Когда нагрузка падает, он разгоняется и копит энергию. Когда нагрузка резко растёт, он замедляется и отдаёт её обратно.',
    'A flywheel is a heavy disc on the shaft. When the load drops, it speeds up and stores energy. When the load jumps, it slows down and gives the energy back.',
      "Сермер дегеніміз білікке бекітілген ауыр диск. Жүктеме азайғанда диск жылдамдап, энергия жинайды. Жүктеме күрт артқанда диск баяулап, энергиясын қайта береді.")],
  clutch: () => [L('Две половины муфты прижаты друг к другу пружиной. Пока трение передаёт нужный момент, они крутятся вместе. Когда момент превышает предел, они проскальзывают.',
    'The two halves of the clutch are pressed together by a spring. They turn together while friction can transmit the required torque. They start to slip above that limit.',
      "Серіппе муфтаның екі жартысын бір-біріне қысады. Үйкеліс айналдыру моментін жеткізе алғанша, екеуі бірге айналады. Момент шектен асса, олар сырғанайды.")],
};

/** Строка про передаточное число: во сколько раз выход быстрее или медленнее входа. */
function gearRatio(z1, z2) {
  const k = z2 / z1;
  const n = (x) => fmt(x, '');
  const ru = k > 1 ? `выходной вал крутится в ${n(k)} раза медленнее входного и с бо́льшим моментом` : k < 1 ? `выходной вал крутится в ${n(1 / k)} раза быстрее входного, но момент у него меньше` : 'скорость не меняется';
  const en = k > 1 ? `the output shaft turns ${n(k)} times slower than the input, with more torque` : k < 1 ? `the output shaft turns ${n(1 / k)} times faster than the input, but with less torque` : 'the speed stays the same';
  const kk = k > 1 ? `шығыс білігі кіріс білігінен ${n(k)} есе баяу, моменті жоғары` : k < 1 ? `шығыс білігі кіріс білігінен ${n(1 / k)} есе жылдам, моменті төмен` : 'жылдамдық өзгермейді';
  return L(`На входе ${z1} зубьев, на выходе ${z2}, так что ${ru}. Около пяти процентов мощности теряется в зацеплении.`,
    `The input has ${z1} teeth and the output ${z2}, so ${en}. About five percent of the power is lost in the mesh.`,
      `Кірісте ${z1} тіс, шығыста ${z2} тіс бар. Сол себепті ${kk}. Тістердің ілінісінде қуаттың шамамен бес пайызы жоғалады.`);
}

const TALK = {
  crank: (v) => [
    L('Ворот крутит человек. Он давит на ручку примерно с силой двести ньютонов, и вал получает момент M = F·R·sin α.',
      'A person turns the crank. They push the handle with about two hundred newtons, and the shaft gets a torque of M = F·R·sin α.',
      "Шығырды адам айналдырады. Ол тұтқаға екі жүз ньютондай күш түсіреді. Біліктегі момент M = F·R·sin α болады."),
    L(`Вал сейчас вращается со скоростью ${v.w} и несёт ${v.M}. Если перемножить эти два числа, получится мощность, ${v.P}.`,
      `The shaft is turning at ${v.w} and carrying ${v.M}. Multiply those two numbers and you get the power, ${v.P}.`,
      `Біліктің жылдамдығы қазір ${v.w}, ал моменті ${v.M}. Екеуін көбейтсең, ${v.P} қуат шығады.`),
    L(`Ползунок «Плечо рукояти» сейчас стоит на ${g(v.p.R, 'м')}. Чем длиннее ручка, тем больше момент. Только рука быстрее полутора метров в секунду не двигается, поэтому с длинной ручкой вал пойдёт медленнее.`,
      `The "Handle arm" slider is at ${g(v.p.R, 'м')}. The longer the handle, the more torque. A hand can't move faster than about one and a half metres a second, though, so with a long handle the shaft turns slower.`,
      `«Тұтқа иіні» қазір ${g(v.p.R, 'м')}. Иін ұзарса, момент артады. Қол секундына бір жарым метрдей ғана қозғала алады, сондықтан ұзын тұтқамен білік баяу айналады.`),
    L(`«Угол силы» сейчас ${Math.round(v.p.alphaDeg)}°. Лучше всего давить под прямым углом к ручке, при девяноста градусах в момент уходит вся сила.`,
      `"Force angle" is ${Math.round(v.p.alphaDeg)}° now. It's best to push at a right angle to the handle; at ninety degrees all of the force goes into torque.`,
      `«Күш бұрышы» қазір ${Math.round(v.p.alphaDeg)}°. Тұтқаны тік бұрышпен итерген тиімді. Тоқсан градуста бүкіл күш момент тудырады.`),
  ],
  hoist: (v) => [
    L('Подъёмник наматывает трос на барабан и тянет бадью с рудой наверх. Чтобы бадья сдвинулась, валу нужен момент хотя бы m·g·r.',
      'The hoist winds a rope onto a drum and pulls a bucket of ore up. For the bucket to move, the shaft needs a torque of at least m·g·r.',
      "Көтергіш арқанды барабанға орап, кені бар шелекті жоғары тартады. Шелекті қозғау үшін білікке кемі m·g·r момент керек."),
    L(`Вал вращается со скоростью ${v.w}. Бадья поднимается со скоростью ω·r, за минуту выходит ${perMin(v.res.rate)}.`,
      `The shaft turns at ${v.w}. The bucket rises at ω·r, and a minute brings ${perMin(v.res.rate)}.`,
      `Білік ${v.w} жылдамдықпен айналады. Шелек ω·r жылдамдықпен көтеріледі де, минутына ${perMin(v.res.rate)} түседі.`),
    L(`«Масса бадьи» сейчас ${g(v.p.m, 'кг')}. В тяжёлую бадью влезает больше руды, но и тянуть её труднее. Если ворот не справляется, попробуй сначала облегчить бадью.`,
      `"Bucket mass" is ${g(v.p.m, 'кг')} now. A heavy bucket holds more ore but is harder to pull. If the crank can't manage, try a lighter bucket first.`,
      `«Шелек массасы» қазір ${g(v.p.m, 'кг')}. Ауыр шелекке көбірек кен сияды, бірақ оны көтеру қиынырақ. Шығырдың шамасы жетпесе, алдымен шелекті жеңілдетіп көр.`),
    L(`«Радиус барабана» сейчас ${g(v.p.r, 'м')}. На тонкий барабан тянуть легче, но бадья идёт медленнее. На толстом наоборот.`,
      `"Drum radius" is ${g(v.p.r, 'м')} now. A thin drum is easier to pull but the bucket goes slower. A thick one is the other way round.`,
      `«Барабан радиусы» қазір ${g(v.p.r, 'м')}. Жіңішке барабан шелекті жеңіл тартады, бірақ көтеру баяулайды. Жуан барабанда шелек жылдамырақ көтеріледі, оған көбірек момент керек.`),
  ],
  shaft: (v) => [
    L('Вал передаёт вращение от одной детали к другой. На каждой клетке около процента мощности уходит в трение, поэтому длинные валы лучше не тянуть.',
      'A shaft carries rotation from one part to the next. Each cell loses about one percent of the power to friction, so it\'s better to keep shafts short.',
      "Білік бір бөлшектің айналысын екіншісіне береді. Әр торда қуаттың шамамен бір пайызы үйкеліске кетеді. Білікті қысқа ұстаған тиімді."),
    L(`Через этот вал идёт ${v.P} при ${v.w}. Момент ${v.M} скручивает сталь, и примерно на ста сорока мегапаскалях вал сломается.`,
      `This shaft carries ${v.P} at ${v.w}. The ${v.M} torque twists the steel, and at around a hundred and forty megapascals the shaft will break.`,
      `Бұл білік ${v.w} жылдамдықпен ${v.P} қуат береді. ${v.M} момент болатты бұрайды. Кернеу шамамен жүз қырық мегапаскальға жеткенде білік сынады.`),
    L('В мастерской на вал можно поставить подшипники, тогда трения будет меньше. Сталь 40Х выдерживает примерно втрое больший момент.',
      'In the workshop you can fit bearings on a shaft to reduce friction. 40Kh steel takes about three times the torque.',
      "Шеберханада білікке мойынтірек қойып, үйкелісті азайта аласың. 40Х болаты үш еседей көп моментке шыдайды."),
  ],
  gearbox: (v) => [
    L('Редуктор меняет обороты и момент местами. Если маленькая шестерня крутит большую, выходной вал вращается медленнее, зато с большим моментом.',
      'A gearbox swaps speed for torque. If a small gear drives a big one, the output shaft turns slower but with more torque.',
      "Редуктор айналу жиілігі мен моментті өзгертеді. Кіші тісті дөңгелек үлкенін айналдырса, шығыс білігі баяу айналады, есесіне моменті артады."),
    gearRatio(v.p.z1, v.p.z2),
    L('Число зубьев задают ползунки «Зубья ведущей» и «Зубья ведомой». Чтобы медленное колесо раскрутило бур, ведущих зубьев должно быть больше, чем ведомых.',
      'The "Driving teeth" and "Driven teeth" sliders set the tooth counts. To get a slow wheel to spin a drill fast, the driving gear needs more teeth than the driven one.',
      "Тіс санын «Жетекші тістер» және «Жетектегі тістер» жүгірткілері қояды. Баяу су дөңгелегі бұрғыны айналдыру үшін жетекші дөңгелекте тіс көбірек болуы керек."),
    L('Маленькая шестерня под большим моментом ломается первой, так что сильно её не нагружай.',
      'A small gear under heavy torque breaks first, so don\'t load it too hard.',
      "Момент жоғары болса, кіші тісті дөңгелек бірінші сынады. Оған тым ауыр жүктеме берме."),
  ],
  bevel: () => [
    L('Угловой редуктор поворачивает вращение на девяносто градусов. На его конических шестернях теряется около трёх процентов мощности.',
      'A bevel gearbox turns the rotation ninety degrees. Its cone-shaped gears lose about three percent of the power.',
      "Бұрыштық редуктор айналу бағытын тоқсан градусқа бұрады. Конустық тісті дөңгелектерінде қуаттың үш пайыздайы жоғалады."),
  ],
  tee: () => [
    L('Тройник раздаёт вращение на две ветки. Источник тянет обе нагрузки сразу, поэтому тяжёлая ветка замедляет и вторую.',
      'A tee splits rotation into two branches. The source pulls both loads at once, so a heavy branch slows the other one down too.',
      "Үштік айналысты екі тармаққа бөледі. Қозғалтқыш екі жүктемені де тартады. Бір тармақта жүк артса, екіншісі де баяулайды."),
  ],
  bridge: () => [
    L('Мостик проводит вал над лентой или другим валом, и они друг другу не мешают.',
      'A bridge takes a shaft over a belt or another shaft so they don\'t get in each other\'s way.',
      "Көпір білікті таспаның немесе басқа біліктің үстімен өткізеді. Екеуі бір-біріне кедергі жасамайды."),
  ],
  waterwheel: (v) => [
    L(`Колесо крутит течение реки. Оно медленное, но сильное, на месте может выдать ${g(v.I.M0, 'Н·м')}.`,
      `The river current turns the wheel. It's slow but strong, and from a standstill it can give ${g(v.I.M0, 'Н·м')}.`,
      `Дөңгелекті өзен ағысы айналдырады. Ол баяу, бірақ моменті жоғары. Тоқтап тұрғанда ${g(v.I.M0, 'Н·м')} бере алады.`),
    L(`Сейчас ω = ${v.w}, и колесо отдаёт ${v.P}. Без нагрузки оно бы раскрутилось до ${g(v.I.w0, 'рад/с')}.`,
      `Right now ω = ${v.w}, and the wheel gives ${v.P}. With no load it would spin up to ${g(v.I.w0, 'рад/с')}.`,
      `Қазір ω = ${v.w}, дөңгелек ${v.P} қуат береді. Бос жүрісте ${g(v.I.w0, 'рад/с')} жылдамдыққа жетер еді.`),
    L('Больше всего мощности колесо даёт, когда крутится вдвое медленнее, чем без нагрузки. Подбери редуктор так, чтобы оно работало около этой скорости.',
      'The wheel gives the most power when it turns at half its no-load speed. Pick a gearbox that keeps it near that speed.',
      "Дөңгелек бос жүрістегіден екі есе баяу айналғанда ең көп қуат береді. Сол жылдамдыққа жақын келетін редукторды таңда."),
    L('В мастерской можно заменить плоские лопатки ковшами. Ковш разворачивает струю обратно, и момент вырастает почти в два раза.',
      'In the workshop you can swap the flat paddles for buckets. A bucket turns the water jet back, and the torque almost doubles.',
      "Шеберханада жалпақ қалақшаларды шөміштерге ауыстыруға болады. Шөміш су ағынын кері бұрады да, момент екі есеге жуық артады."),
  ],
  windmill: (v) => [
    L('Мощность ветряка считается так: P = Cp·½·ρ·π·R²·v³. Радиус там в квадрате, поэтому лопасти вдвое длиннее дают вчетверо больше.',
      'Windmill power works out as P = Cp·½·ρ·π·R²·v³. The radius is squared, so blades twice as long give four times as much.',
      "Жел қондырғысының қуаты P = Cp·½·ρ·π·R²·v³ формуласымен есептеледі. Радиус квадратпен кіреді. Қалақшалар екі есе ұзарса, қуат төрт есе өседі."),
    L(`Сейчас он отдаёт ${v.P}. С такими лопастями больше ${g(v.I.Pmax, 'Вт')} не получится.`,
      `Right now it gives ${v.P}. With these blades you won't get more than ${g(v.I.Pmax, 'Вт')}.`,
      `Қазір ${v.P} қуат береді. Бұл қалақшалармен ${g(v.I.Pmax, 'Вт')} шамасынан артық ала алмайсың.`),
    L(`«Радиус крыльев» сейчас ${g(v.p.R, 'м')}. Длинные лопасти ловят больше ветра, но вращаются медленнее, и после них может понадобиться редуктор.`,
      `"Blade radius" is ${g(v.p.R, 'м')} now. Long blades catch more wind but turn slower, so you may need a gearbox after them.`,
      `«Қалақша радиусы» қазір ${g(v.p.R, 'м')}. Ұзын қалақшалар желден көбірек қуат алады, бірақ баяу айналады. Олардан кейін редуктор қажет болуы мүмкін.`),
    L('Даже идеальный ветряк забирает у ветра не больше 59 процентов мощности, это называется пределом Беца. Профильные лопасти из мастерской подходят к нему ближе обычных.',
      'Even a perfect windmill takes no more than 59 percent of the wind\'s power; that\'s called the Betz limit. Airfoil blades from the workshop get closer to it than plain ones.',
      "Тіпті мінсіз жел қондырғысы жел қуатының ең көбі 59 пайызын алады. Мұны Бец шегі дейді. Шеберханадағы пішінделген қалақшалар осы шекке жақынырақ."),
  ],
  drill: (v) => [
    L('Бур срезает породу за каждый оборот, так что добыча растёт вместе с оборотами. Момента ему нужно немного.',
      'The drill cuts some rock on every turn, so output grows with speed. It doesn\'t need much torque.',
      "Бұрғы әр айналымда жыныстың бір бөлігін кеседі. Жылдам айналса, кен көбірек шығады. Оған көп момент керек емес."),
    L(`Сейчас он вращается со скоростью ${v.w} и добывает ${perMin(v.res.rate)}.`,
      `Right now it turns at ${v.w} and mines ${perMin(v.res.rate)}.`,
      `Қазір ${v.w} жылдамдықпен айналып, ${perMin(v.res.rate)} кен өндіреді.`),
    L('От медленного источника вроде водяного колеса бур раскручивают через повышающий редуктор. В мастерской есть твёрдосплавные зубья, с ними руды при той же мощности выходит на шестьдесят процентов больше.',
      'With a slow source like a water wheel, spin the drill up through a step-up gearbox. The workshop has carbide teeth, which give sixty percent more ore for the same power.',
      "Су дөңгелегі сияқты баяу жетектен бұрғыға айналысты үдеткіш редуктормен бер. Шеберханадағы қатты қорытпалы тістер бірдей қуатта кенді алпыс пайызға көбірек шығарады."),
  ],
  belt: () => [
    L('Лента везёт предметы по стрелке. Берёт сзади и с боков, отдаёт вперёд.',
      'A belt carries items in the direction of its arrow. It takes them from behind and the sides, and passes them forward.',
      "Таспа заттарды көрсеткі бағытымен тасиды. Жүкті артынан және бүйірлерінен алып, алға өткізеді."),
    L('Ленту удобно тянуть мышью с зажатой кнопкой. Пока она у тебя в руке, у станков подсвечены выходы мятными стрелками и входы лавандовыми.',
      'It\'s easiest to drag a belt out with the mouse button held. While you hold it, machines show their outputs with mint arrows and inputs with lavender ones.',
      "Тышқан батырмасын басып тұрып таспаны соза аласың. Таспаны ұстап тұрғанда станоктардың шығысы жасыл, кірісі күлгін көрсеткілермен көрінеді."),
    L('Без привода лента стоит. На линии должен быть привод, подключённый к валу.',
      'A belt stands still without a drive. The line needs a drive connected to a shaft.',
      "Жетексіз таспа жүрмейді. Таспаның бойына білікке жалғанған жетек қой."),
  ],
  beltdrive: () => [
    L('Привод двигает всю ленту. Вал подключается к нему сбоку, лента проходит сквозь.',
      'The drive moves the whole belt. The shaft connects at the side, and the belt runs through.',
      "Жетек бүкіл таспаны жүргізеді. Білік бүйірден жалғанады, ал таспа тура өтеді."),
    L('Скорость ленты равна скорости вала, умноженной на радиус шкива. Длинной и гружёной ленте нужно больше момента.',
      'Belt speed equals shaft speed times the pulley radius. A long, loaded belt needs more torque.',
      "Таспа жылдамдығы біліктің бұрыштық жылдамдығы мен шкив радиусының көбейтіндісіне тең. Ұзын әрі жүк тиелген таспаға көбірек момент керек."),
  ],
  press: (v) => [
    L('Молот делает из руды детали. Руда заходит сбоку, вал подключается сзади, детали выходят спереди.',
      'The hammer makes parts out of ore. Ore comes in at the side, the shaft connects at the back, and parts come out the front.',
      "Балға кеннен бөлшек жасайды. Кен бүйірден кіреді, білік арттан жалғанады, бөлшектер алдан шығады."),
    L(`Руды приходит ${perMin(v.I.oreIn)}. Молоту для этого нужно ${v.M} при ${v.w}.`,
      `${perMin(v.I.oreIn)} of ore is coming in. For that the hammer needs ${v.M} at ${v.w}.`,
      `${perMin(v.I.oreIn)} кен түседі. Оны өңдеу үшін балғаға ${v.w} жылдамдық пен ${v.M} момент керек.`),
    L('Одна деталь получается за один удар. Чем быстрее крутится вал, тем больше ударов в минуту, но и мощности нужно больше.',
      'Each blow makes one part. The faster the shaft turns, the more blows per minute, but it also takes more power.',
      "Әр соққыдан бір бөлшек шығады. Білік жылдам айналса, минутына көбірек соғады. Оған көбірек қуат керек."),
    L('Если детали упираются в стену, поменяй сторону выхода в инспекторе или нажми O.',
      'If the parts run into a wall, change the output side in the inspector or press O.',
      "Бөлшектер қабырғаға тірелсе, панельде шығатын жағын өзгерт немесе O пернесін бас."),
  ],
  storage: () => [
    L('Склад принимает грузы с любой стороны. Цель главы считается по тому, что приходит сюда.',
      'Storage takes cargo from any side. The chapter goal counts what arrives here.',
      "Қойма жүкті кез келген жағынан қабылдайды. Тараудың мақсаты қоймаға түскен жүк бойынша есептеледі."),
  ],
  coaldock: () => [
    L('Сюда баржа привозит уголь. Его немного, так что топливо лучше расходовать экономно.',
      'The barge brings coal here. There isn\'t much, so it\'s best to use the fuel sparingly.',
      "Баржа көмірді осында әкеледі. Көмір аз келеді, сондықтан отынды үнемде."),
  ],
  steam: (v) => [
    L('Паровая машина сжигает уголь в котле, и пар толкает поршень. Больше всего на расход угля влияет отсечка.',
      'The steam engine burns coal in the boiler, and the steam pushes a piston. The cutoff has the biggest effect on how much coal it uses.',
      "Бу машинасы қазандықта көмір жағады, ал бу поршеньді итереді. Көмір шығынына бу беруді тоқтату сәті ең көп әсер етеді."),
    L(`«Отсечка» сейчас ${pct(v.p.cutoff)}. Это доля хода поршня, пока в цилиндр идёт свежий пар. Дальше клапан закрывается, и пар толкает поршень, расширяясь.`,
      `"Cutoff" is ${pct(v.p.cutoff)} now. It's the part of the piston stroke while fresh steam flows into the cylinder. After that the valve closes and the steam keeps pushing as it expands.`,
      `«Буды тоқтату» қазір ${pct(v.p.cutoff)}. Бұл поршень жүрісінің цилиндрге жаңа бу кіретін бөлігі. Кейін клапан жабылып, бу ұлғайған сайын поршеньді итере береді.`),
    L(`С ранней отсечкой на ту же работу уходит меньше угля, но мощность падает. Сейчас КПД цикла ${pct(v.I.eta)}, угля приходит ${g(v.I.coalIn, 'кг/с')}. На pV-диаграмме работа цикла равна площади петли.`,
      `With an early cutoff the same work takes less coal, but power drops. Right now cycle efficiency is ${pct(v.I.eta)} and coal coming in is ${g(v.I.coalIn, 'кг/с')}. On the pV diagram, the cycle's work equals the loop's area.`,
      `Буды ертерек тоқтатсаң, сол жұмысқа көмір азырақ кетеді, бірақ қуат төмендейді. Қазір циклдің ПӘК-і ${pct(v.I.eta)}, ал көмір ${g(v.I.coalIn, 'кг/с')} мөлшерінде келеді. pV диаграммасында цикл жұмысы тұйық қисықтың ауданына тең.`),
    L(`«Давление котла» сейчас ${g(v.p.pBar, 'бар')}. При большем давлении момент выше, но и угля уходит больше.`,
      `"Boiler pressure" is ${g(v.p.pBar, 'бар')} now. Higher pressure gives more torque, but burns more coal.`,
      `«Қазандық қысымы» қазір ${g(v.p.pBar, 'бар')}. Қысым артса, момент те, көмір шығыны да артады.`),
  ],
  tpp: (v) => {
    const T = v.I.tpp || {};
    return [
      L('Это часть ТЭЦ. Станция работает, только когда все четыре блока стоят вместе: котёл за турбиной, турбогенератор перед ней, градирня сбоку.',
        'This is part of the power plant. It only runs when all four blocks stand together: the boiler behind the turbine, the turbo-generator in front, the cooling tower at the side.',
      "Бұл ЖЭО-ның бір бөлігі. Төрт блок қатар тұрғанда станция жұмыс істейді. Қазандық турбинаның артында, турбогенератор алдында, салқындату мұнарасы бүйірінде тұрады."),
      L(`В котёл сейчас идёт ${g(T.coal, 'кг/с')} угля, в сеть уходит ${g(T.Pe, 'Вт')}. Килограмм угля даёт около двадцати девяти мегаджоулей тепла.`,
        `${g(T.coal, 'кг/с')} of coal is going into the boiler, and ${g(T.Pe, 'Вт')} goes out to the grid. A kilogram of coal gives about twenty-nine megajoules of heat.`,
      `Қазандыққа қазір ${g(T.coal, 'кг/с')} көмір түседі, желіге ${g(T.Pe, 'Вт')} қуат беріледі. Бір килограмм көмір жиырма тоғыз мегаджоульдей жылу береді.`),
      L('Всё тепло в ток превратить нельзя. Максимальный КПД задаёт цикл Карно, η ≤ 1 − T_х/T_г, и для него нужна холодная сторона. Её даёт градирня.',
        'Not all of the heat can become current. The Carnot cycle sets the best possible efficiency, η ≤ 1 − T_c/T_h, and it needs a cold side. The cooling tower provides it.',
      "Жылудың бәрін электрге айналдыру мүмкін емес. Ең жоғары ПӘК-ті Карно циклі анықтайды: η ≤ 1 − T_салқ/T_ыст. Оған салқын жақ қажет, оны салқындату мұнарасы қамтамасыз етеді."),
      L('С горячей стороной 540 °C и холодной 40 °C предел Карно около 61 процента. Настоящий паровой цикл берёт примерно шесть десятых от него, так что от угля до тока доходит около трети энергии.',
        'With a hot side of 540 °C and a cold side of 40 °C, the Carnot limit is about 61 percent. A real steam cycle gets about six tenths of that, so roughly a third of the coal\'s energy ends up as current.',
      "Ыстық жақ 540 °C, салқын жақ 40 °C болса, Карно шегі шамамен 61 пайыз. Нақты бу циклі сол шектің оннан алты бөлігіне жетеді. Көмір энергиясының шамамен үштен бірі электрге айналады."),
    ];
  },
  pole: (v) => [
    L('Опора ЛЭП передаёт ток соседним клеткам и опорам в пределах пяти клеток. Все связанные опоры образуют одну сеть.',
      'A power pole passes current to neighbouring cells and to poles within five cells. All connected poles form one grid.',
      "Электр желісінің тірегі көрші торларға және бес торға дейінгі басқа тіректерге ток жеткізеді. Қосылған тіректердің бәрі бір желі құрайды."),
    L(v.I.grid ? `В этой сети ${g(v.I.grid.supply, 'Вт')}, а потребители просят ${g(v.I.grid.demand, 'Вт')}. Если мощности мало, каждый станок получает одинаковую долю, сейчас ${pct(Math.min(1, v.I.grid.k ?? 0))}.` : 'Эта опора пока ни к чему не подключена. Поставь её рядом с генератором или другой опорой.',
      v.I.grid ? `This grid has ${g(v.I.grid.supply, 'Вт')}, and the machines ask for ${g(v.I.grid.demand, 'Вт')}. When there isn't enough, each machine gets the same share, ${pct(Math.min(1, v.I.grid.k ?? 0))} right now.` : 'This pole isn\'t connected to anything yet. Put it next to a generator or another pole.',
      v.I.grid ? `Бұл желіде ${g(v.I.grid.supply, 'Вт')} қуат бар, ал құрылғыларға ${g(v.I.grid.demand, 'Вт')} қажет. Қуат жетіспесе, әр станок қажет қуатының бірдей үлесін алады. Қазір ол ${pct(Math.min(1, v.I.grid.k ?? 0))}.` : 'Бұл тірек әлі ешқайда қосылмаған. Оны генератордың немесе басқа тіректің жанына қой.'),
  ],
  lamp: () => [
    L('Фонарь потребляет сто ватт. Если фонари погасли, в сети не хватает мощности.',
      'A lamp uses a hundred watts. If the lamps go out, the grid is short on power.',
      "Шам жүз ватт қуат тұтынады. Шамдар сөнсе, желіде қуат жетпейді."),
  ],
  electrolyzer: (v) => [
    L('Электролизёр выделяет металл током. Масса металла считается по закону Фарадея, m = M·I·t/(z·F), то есть зависит от того, сколько заряда прошло через ванну.',
      'The electrolyzer pulls metal out with current. The mass follows Faraday\'s law, m = M·I·t/(z·F), so it depends on how much charge has passed through the bath.',
      "Электролизер токпен металл бөліп алады. Металл массасы Фарадей заңы бойынша m = M·I·t/(z·F) болады. Ол ванна арқылы өткен зарядқа тәуелді."),
    L(v.I.grid ? `Сеть сейчас покрывает ${pct(Math.min(1, v.I.grid.k ?? 0))} того, что ему нужно. Килограмм алюминия требует сорок восемь мегаджоулей, медь меньше одного.` : 'Электролизёр не подключён к сети. Поставь рядом опору ЛЭП.',
      v.I.grid ? `Right now the grid covers ${pct(Math.min(1, v.I.grid.k ?? 0))} of what it needs. A kilogram of aluminium takes forty-eight megajoules, copper less than one.` : 'The electrolyzer isn\'t on the grid. Put a power pole next to it.',
      v.I.grid ? `Желі қазір қажетті қуаттың ${pct(Math.min(1, v.I.grid.k ?? 0))} үлесін беріп тұр. Бір килограмм алюминийге қырық сегіз мегаджоуль, ал мысқа бір мегаджоульден аз қажет.` : 'Электролизер желіге қосылмаған. Жанына электр желісінің тірегін қой.'),
    L('В «Рецепте» выбирается металл. Если алюминия выходит мало, дай станции больше угля или построй вторую.',
      '"Recipe" picks the metal. If too little aluminium comes out, give the plant more coal or build a second one.',
      "Металды «Рецепт» өрісінен таңдайсың. Алюминий аз шықса, станцияға көбірек көмір бер немесе тағы бір станция сал."),
  ],
  generator: (v) => [
    L('Генератор тормозит вал и отдаёт эту энергию в сеть током, P = η·M·ω.',
      'The generator brakes the shaft and sends that energy to the grid as current, P = η·M·ω.',
      "Генератор білікті тежеп, энергияны желіге электр түрінде береді, P = η·M·ω."),
    L(`Сейчас на валу ${v.P}, в сеть уходит ${g(v.I.Pe, 'Вт')}.`, `Right now there's ${v.P} on the shaft, and ${g(v.I.Pe, 'Вт')} goes to the grid.`,
      `Қазір білікте ${v.P} қуат бар, оның ${g(v.I.Pe, 'Вт')} бөлігі желіге беріледі.`),
    L(`«Нагрузка генератора» сейчас ${g(v.p.M, 'Н·м')}. Чем она больше, тем больше тока, пока источник её тянет. Если поставить больше, чем он может дать, вал остановится.`,
      `"Generator load" is ${g(v.p.M, 'Н·м')} now. The higher it is, the more current, as long as the source can pull it. Set it above what the source can give and the shaft stops.`,
      `«Генератор жүктемесі» қазір ${g(v.p.M, 'Н·м')}. Жетектің шамасы жеткенше жүктемені арттырсаң, ток көбейеді. Тым жоғары қойсаң, білік тоқтайды.`),
  ],
  brake: (v) => [
    L('Тормоз-динамометр держит вал постоянным моментом и переводит мощность в тепло. С ним удобно измерять источники.',
      'The brake dynamometer holds the shaft with a constant torque and turns the power into heat. It\'s handy for measuring sources.',
      "Динамометр-тежегіш білікті тұрақты моментпен тежеп, қуатты жылуға айналдырады. Онымен жетектің қуатын өлшей аласың."),
    L(`«Момент тормоза» сейчас ${g(v.p.M, 'Н·м')}. Подвигай его и посмотри, при каком моменте источник даёт больше всего мощности.`,
      `"Brake torque" is ${g(v.p.M, 'Н·м')} now. Move it around and see at which torque the source gives the most power.`,
      `«Тежегіш моменті» қазір ${g(v.p.M, 'Н·м')}. Оны өзгертіп, жетек қай моментте ең көп қуат беретінін байқап көр.`),
  ],
  clutch: (v) => [
    L('Муфта при обычной нагрузке работает как вал. При перегрузке она проскальзывает, и детали за ней не ломаются.',
      'Under normal load a clutch works like a shaft. When overloaded it slips, so the parts after it don\'t break.',
      "Қалыпты жүктемеде муфта білік сияқты айналады. Артық жүктемеде сырғанап, өзінен кейінгі бөлшектерді қорғайды."),
    L(`«Момент сброса» сейчас ${g(v.p.Mslip, 'Н·м')}. Ставь его чуть ниже того, что выдерживает самая слабая деталь после муфты.`,
      `"Slip torque" is ${g(v.p.Mslip, 'Н·м')} now. Set it a bit below what the weakest part after the clutch can take.`,
      `«Сырғу моменті» қазір ${g(v.p.Mslip, 'Н·м')}. Оны муфтадан кейінгі ең әлсіз бөлшек шыдайтын мәннен сәл төмен қой.`),
  ],
  flywheel: (v) => [
    L('Маховик запасает энергию вращения, E = ½·J·ω². Когда молот бьёт, маховик отдаёт часть энергии, и вал меньше дёргается.',
      'A flywheel stores rotational energy, E = ½·J·ω². When the hammer strikes, the flywheel gives some of it back, and the shaft jerks less.',
      "Сермер айналу энергиясын жинайды, E = ½·J·ω². Балға соққанда сермер энергиясының бір бөлігін беріп, біліктің жұлқуынан сақтайды."),
    L(`«Масса обода» сейчас ${g(v.p.m, 'кг')}, «Радиус маховика» ${g(v.p.r, 'м')}. Инерция равна m·r², поэтому радиус влияет сильнее массы.`,
      `"Rim mass" is ${g(v.p.m, 'кг')} now and "Flywheel radius" is ${g(v.p.r, 'м')}. Inertia equals m·r², so radius matters more than mass.`,
      `«Жиек массасы» қазір ${g(v.p.m, 'кг')}, «Сермер радиусы» ${g(v.p.r, 'м')}. Инерция моменті m·r², сондықтан радиустың әсері массадан күштірек.`),
    L('Тяжёлый маховик дольше раскручивается, зато лучше держит скорость, когда нагрузка скачет.',
      'A heavy flywheel takes longer to spin up, but it holds speed better when the load jumps around.',
      "Ауыр сермер баяуырақ екпін алады, бірақ жүктеме өзгергенде жылдамдықты жақсырақ ұстайды."),
  ],
  crankslider: (v) => [
    L('Кривошип-шатун переводит вращение вала в движение ползуна вперёд и назад.',
      'A crank-slider turns shaft rotation into a slider moving back and forth.',
      "Иін мен шатун біліктің айналысын сырғытпаның ілгері-кейінді қозғалысына айналдырады."),
    L(`«Радиус кривошипа» сейчас ${g(v.p.r, 'м')}. Ход ползуна равен двум радиусам. С длинным ходом можно делать тяжёлую работу, но валу нужно больше момента.`,
      `"Crank radius" is ${g(v.p.r, 'м')} now. The slider's stroke is twice the radius. A long stroke can do heavy work, but the shaft needs more torque.`,
      `«Иін радиусы» қазір ${g(v.p.r, 'м')}. Сырғытпаның жүрісі екі радиусқа тең. Ұзын жүріспен ауыр жұмыс істей аласың, бірақ білікке көбірек момент керек.`),
  ],
  cam: (v) => [
    L('Кулачок поднимает толкатель и отпускает его. На этом работают старые молоты, у которых боёк падает под своим весом.',
      'A cam lifts a follower and lets it drop. Old hammers work this way, with the head falling under its own weight.',
      "Жұдырықша итергішті көтеріп, босатады. Соққышы өз салмағымен түсетін ескі балғалар осылай жұмыс істейді."),
    L(`«Подъём кулачка» сейчас ${g(v.p.h, 'м')}. Энергия удара равна m·g·h, так что с большим подъёмом удар сильнее, но валу тяжелее.`,
      `"Cam lift" is ${g(v.p.h, 'м')} now. The blow's energy is m·g·h, so a bigger lift hits harder but is harder on the shaft.`,
      `«Жұдырықшаның көтерімі» қазір ${g(v.p.h, 'м')}. Соққы энергиясы m·g·h-қа тең. Көтерім ұлғайса, соққы күшейеді, ал білікке көбірек жүк түседі.`),
  ],
  screw: (v) => [
    L('Винт превращает вращение в медленное и сильное давление. Так работают прессы и домкраты.',
      'A screw turns rotation into slow, strong pressure. Presses and jacks work this way.',
      "Бұранда айналысты баяу әрі күшті қысымға айналдырады. Престер мен домкраттар осылай жұмыс істейді."),
    L(`«Шаг винта» сейчас ${g(v.p.p, 'м')}, на столько он продвигается за оборот. С мелким шагом винт давит сильнее и медленнее, но больше теряет на трении в резьбе.`,
      `"Screw pitch" is ${g(v.p.p, 'м')} now, which is how far it moves per turn. A fine pitch presses harder and slower, but loses more to thread friction.`,
      `«Бұранда қадамы» қазір ${g(v.p.p, 'м')}. Бір айналымда бұранда сонша жылжиды. Қадам кішірейсе, бұранда күштірек әрі баяуырақ қысады, бірақ орамдағы үйкеліс шығыны артады.`),
  ],
  lever2: (v) => [
    L('Рычаг уравновешивается, когда F₁·a = F₂·b. Короткое плечо получает больше силы, но проходит меньший путь.',
      'A lever balances when F₁·a = F₂·b. The short arm gets more force but travels a shorter distance.',
      "F₁·a = F₂·b болғанда иінтірек тепе-теңдікте тұрады. Қысқа иін көбірек күш алады, бірақ азырақ жол жүреді."),
    L(`«Плечо силы a» сейчас ${g(v.p.a, 'м')}, «Плечо груза b» ${g(v.p.b, 'м')}. Когда a длиннее b, на груз приходится больше силы.`,
      `"Force arm a" is ${g(v.p.a, 'м')} now and "Load arm b" is ${g(v.p.b, 'м')}. When a is longer than b, the load gets more force.`,
      `«Күш иіні a» қазір ${g(v.p.a, 'м')}, «Жүк иіні b» ${g(v.p.b, 'м')}. a иіні b-ден ұзын болса, жүкке көбірек күш түседі.`),
  ],
  hammerhead: (v) => [
    L('Боёк бьёт по заготовке, и его кинетическая энергия уходит в удар.',
      'The hammerhead strikes the workpiece, and its kinetic energy goes into the blow.',
      "Соққыш дайындамаға тиіп, қозғалыс энергиясын соққыға береді."),
    L(`«Масса бойка» сейчас ${g(v.p.m, 'кг')}. Тяжёлый боёк бьёт сильнее при той же скорости, но поднимать его дороже.`,
      `"Hammer mass" is ${g(v.p.m, 'кг')} now. A heavy head hits harder at the same speed, but it costs more to lift.`,
      `«Соққыш массасы» қазір ${g(v.p.m, 'кг')}. Бірдей жылдамдықта ауыр соққыш күштірек соғады. Оны көтеруге көбірек жұмыс жұмсалады.`),
  ],
  bit: () => [
    L('Резец снимает металл прямо на валу. В «Операции» выбирается, что он делает, нарезает зубья или протачивает заготовку.',
      'The cutter removes metal right on the shaft. "Operation" chooses whether it cuts gear teeth or turns a blank.',
      "Кескіш біліктің үстінде металды жонады. «Операция» өрісінен тіс кесуді немесе дайындама жонуды таңдайсың."),
  ],
  smelter: () => [
    L('Плавильная печь получает металл из руды. Ей нужны руда, уголь и вал, который качает воздух в топку.',
      'The smelter makes metal from ore. It needs ore, coal and a shaft that pumps air into the furnace.',
      "Балқыту пеші кеннен металл алады. Оған кен, көмір және ошаққа ауа айдайтын білік керек."),
    L('В «Рецепте» выбирается металл, железо или медь. Каждому нужна своя руда.',
      '"Recipe" picks the metal, iron or copper. Each needs its own ore.',
      "«Рецепт» өрісінен балқытатын металды таңда. Темір мен мысқа өз кені қажет."),
  ],
  rollmill: () => [
    L('Прокатный стан раскатывает железо в листы между двумя валками. Валу для этого нужен большой момент.',
      'The rolling mill presses iron into sheets between two rollers. The shaft needs a lot of torque for it.',
      "Илемдеу орнағы темірді екі білікшенің арасынан өткізіп, табақ жасайды. Оған жоғары айналдыру моменті керек."),
  ],
  wiredraw: () => [
    L('Волочильный стан протягивает медь через узкое отверстие, и из неё получается проволока. Она нужна для генераторов и проводов.',
      'The wire mill draws copper through a narrow hole to make wire. You need it for generators and power lines.',
      "Созу орнағы мысты тар тесіктен өткізіп, сым жасайды. Мыс сым генераторларға және электр өткізгіштерге керек."),
  ],
  assembler: () => [
    L('Сборщик собирает изделия из готовых деталей. В «Рецепте» выбирается, что собирать, мотор, раму или насос.',
      'The assembler builds products from finished parts. "Recipe" picks what to build, a motor, a frame or a pump.',
      "Құрастырушы дайын бөлшектерден бұйым құрайды. «Рецепт» өрісінен қозғалтқыш, жақтау немесе сорғы таңдайсың."),
  ],
};

/** Есть ли у детали рассказ. */
export function hasTalk(type) {
  return !!TALK[type.startsWith('tpp_') ? 'tpp' : type];
}

export { C };
