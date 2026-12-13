// Шаги обучения по главам (TZ-A22). Говорит наставница; шаг закрывается сам, когда done(state) — true.
// Тексты — её голосом: коротко, целыми предложениями, без восклицаний через слово.

const tiles = (s, type) => {
  const out = [];
  const { w, tiles: g } = s.grid;
  for (let i = 0; i < g.length; i++) if (g[i] && g[i].type === type) out.push({ x: i % w, y: Math.floor(i / w), t: g[i] });
  return out;
};
const res = (s, p) => (s.sim && s.sim.tiles ? s.sim.tiles[`${p.x},${p.y}`] : null);
export const hasTile = (s, type) => tiles(s, type).length > 0;
const goal = (s) => (s.goals && s.goals[0]) || null;
const goalMet = (s) => !!goal(s) && (goal(s).ratio || 0) >= 1;
const goalDone = (s) => !!goal(s) && !!goal(s).done;
/** Деталь type стоит в одной сети валов с деталью other. */
const linked = (s, type, other) => tiles(s, type).some((a) => {
  const ra = res(s, a);
  return ra && ra.net >= 0 && tiles(s, other).some((b) => { const rb = res(s, b); return rb && rb.net === ra.net; });
});
const tppBuilt = (s) => ((s.sim && s.sim.tpp) || []).some((t) => !(t.missing && t.missing.length));
const tppRuns = (s) => ((s.sim && s.sim.tpp) || []).some((t) => (t.Pe || 0) > 0);

export const TUTORIAL = {
  ch1: [
    { id: 'crank', done: (s) => hasTile(s, 'crank'),
      say: 'Сначала поставь ворот на свободную землю. Сегодня двигатель — это ты сам.',
      en: 'First, put a crank on open ground. Today the engine is you.' },
    { id: 'hoist', done: (s) => hasTile(s, 'hoist'),
      say: 'Теперь поставь подъёмник на руду. Это клетки, усыпанные мелкими точками.',
      en: 'Now put a hoist on the ore. Those are the cells covered with little dots.' },
    { id: 'shaft', done: (s) => linked(s, 'crank', 'hoist'),
      say: 'Соедини ворот и подъёмник валом. Пока между ними нет вала, сила до подъёмника не дойдёт.',
      en: 'Connect the crank and the hoist with a shaft. Without a shaft between them, the force never reaches the hoist.' },
    { id: 'torque', done: goalMet,
      say: 'Если бадья не идёт, выбери ворот и подвигай ползунки. Длинное плечо и угол, близкий к девяноста градусам, дают больше момента.',
      en: 'If the bucket won\'t move, select the crank and play with the sliders. A long handle and an angle close to ninety degrees give more torque.' },
    { id: 'hold', done: goalDone,
      say: 'Руда пошла! Осталось продержать поток пять секунд подряд.',
      en: 'The ore is coming! Now just hold the flow for five seconds in a row.' },
  ],
  ch2: [
    { id: 'wheel', done: (s) => hasTile(s, 'waterwheel'),
      say: 'Поставь водяное колесо у реки. Оно будет крутиться само, пока течёт вода.',
      en: 'Put a water wheel by the river. It will turn by itself as long as the water flows.' },
    { id: 'drill', done: (s) => hasTile(s, 'drill'),
      say: 'Бур ставится на руду. Чем быстрее он вращается, тем больше породы снимает за минуту.',
      en: 'The drill goes on ore. The faster it spins, the more rock it cuts per minute.' },
    { id: 'gearbox', done: (s) => hasTile(s, 'gearbox'),
      say: 'Колесо крутится медленно, а буру нужны обороты. Поставь между ними редуктор: он обменяет лишний момент на скорость.',
      en: 'The wheel turns slowly, but the drill needs speed. Put a gearbox between them: it trades spare torque for speed.' },
    { id: 'belt', done: (s) => hasTile(s, 'beltdrive'),
      say: 'Руду до молота довезёт лента. Ей нужен привод, подключённый к валу, иначе лента будет стоять.',
      en: 'A belt will carry the ore to the hammer. It needs a drive connected to a shaft, or the belt won\'t move.' },
    { id: 'press', done: (s) => hasTile(s, 'press'),
      say: 'Кузнечный молот превращает руду в детали. Наша цель — четыре детали в минуту.',
      en: 'The forge hammer turns ore into parts. Our goal is four parts a minute.' },
    { id: 'hold', done: goalDone,
      say: 'Отлично, детали идут. Продержи четыре штуки в минуту пять секунд подряд.',
      en: 'Great, the parts are coming. Hold four a minute for five seconds in a row.' },
  ],
  ch3: [
    { id: 'steam', done: (s) => hasTile(s, 'steam'),
      say: 'Поставь паровую машину рядом с угольной пристанью: котлу нужен уголь.',
      en: 'Put the steam engine next to the coal dock: the boiler needs coal.' },
    { id: 'cutoff', done: (s) => tiles(s, 'steam').some((p) => (p.t.params && p.t.params.cutoff) < 0.6),
      say: 'Теперь выбери машину и сдвинь отсечку пониже. Пар будет дольше расширяться в цилиндре и отдаст больше работы с той же порции угля.',
      en: 'Now select the engine and slide the cutoff lower. The steam will expand longer in the cylinder and give more work from the same coal.' },
    { id: 'press', done: (s) => hasTile(s, 'press'),
      say: 'Дальше всё знакомо: бур, лента и молот, как в прошлой главе.',
      en: 'The rest you know: drill, belt and hammer, just like last chapter.' },
    { id: 'hold', done: goalDone,
      say: 'Угля мало, поэтому цель нужно держать двадцать секунд. Так видно, что котёл правда справляется, а не дожигает последние запасы.',
      en: 'Coal is scarce, so the goal has to hold for twenty seconds. That shows the boiler really keeps up and isn\'t just burning its last reserves.' },
  ],
  ch4: [
    { id: 'turbine', done: (s) => hasTile(s, 'tpp_turbine'),
      say: 'Строим электростанцию. Начни с турбины: вокруг неё соберутся остальные блоки.',
      en: 'Let\'s build the power plant. Start with the turbine: the other blocks gather around it.' },
    { id: 'tpp', done: tppBuilt,
      say: 'Котёл ставится позади турбины, генератор — перед ней, а градирня — сбоку. Без градирни цикл не замкнётся, и тока не будет.',
      en: 'The boiler goes behind the turbine, the generator in front, and the cooling tower at the side. Without the tower the cycle won\'t close, and there\'ll be no current.' },
    { id: 'coal', done: tppRuns,
      say: 'Котлу нужен уголь. Поставь подъёмник на угольный пласт рядом с котлом.',
      en: 'The boiler needs coal. Put a hoist on the coal seam next to it.' },
    { id: 'grid', done: (s) => hasTile(s, 'electrolyzer'),
      say: 'Ток пошёл! Протяни опоры ЛЭП к бокситам и поставь там электролизёр.',
      en: 'We have current! Run power poles over to the bauxite and put an electrolyzer there.' },
    { id: 'recipe', done: (s) => tiles(s, 'electrolyzer').some((p) => p.t.params && p.t.params.recipe === 'алюминий'),
      say: 'Электролизёр пока выплавляет медь. Выбери его и переключи рецепт на алюминий.',
      en: 'The electrolyzer is making copper for now. Select it and switch the recipe to aluminium.' },
    { id: 'hold', done: goalDone,
      say: 'Пятьдесят граммов алюминия в минуту, и можно отправляться к ракете.',
      en: 'Fifty grams of aluminium a minute, and we can head for the rocket.' },
  ],
};
