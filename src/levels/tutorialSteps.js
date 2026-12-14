// Шаги обучения по главам (TZ-A22). Говорит наставница; шаг закрывается сам, когда done(state) — true.
// Тексты — её голосом: коротко, целыми предложениями, без восклицаний через слово.

import { DICT as KK } from '../lang/kk.js';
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
      say: 'Поставь ворот на любую свободную клетку.',
      kk: KK['Поставь ворот на любую свободную клетку.'],
      en: 'Put a crank on any free cell.' },
    { id: 'hoist', done: (s) => hasTile(s, 'hoist'),
      say: 'Теперь подъёмник. Его ставят на руду, это клетки с мелкими точками.',
      kk: KK['Теперь подъёмник. Его ставят на руду, это клетки с мелкими точками.'],
      en: 'Now the hoist. It goes on ore, the cells with small dots.' },
    { id: 'shaft', done: (s) => linked(s, 'crank', 'hoist'),
      say: 'Протяни вал от ворота до подъёмника. Без вала вращение до него не дойдёт.',
      kk: KK['Протяни вал от ворота до подъёмника. Без вала вращение до него не дойдёт.'],
      en: 'Run a shaft from the crank to the hoist. Without it the rotation won\'t reach the hoist.' },
    { id: 'torque', done: goalMet,
      say: 'Если бадья не поднимается, выбери ворот и подвигай ползунки. Чем длиннее плечо и чем ближе угол к девяноста градусам, тем больше момент.',
      kk: KK['Если бадья не поднимается, выбери ворот и подвигай ползунки. Чем длиннее плечо и чем ближе угол к девяноста градусам, тем больше момент.'],
      en: 'If the bucket doesn\'t rise, select the crank and move the sliders. The longer the handle and the closer the angle to ninety degrees, the more torque.' },
    { id: 'hold', done: goalDone,
      say: 'Руда пошла. Теперь подожди пять секунд, чтобы поток устоялся.',
      kk: KK['Руда пошла. Теперь подожди пять секунд, чтобы поток устоялся.'],
      en: 'The ore is coming. Now wait five seconds for the flow to settle.' },
  ],
  ch2: [
    { id: 'wheel', done: (s) => hasTile(s, 'waterwheel'),
      say: 'Поставь водяное колесо на реку.',
      kk: KK['Поставь водяное колесо на реку.'],
      en: 'Put a water wheel on the river.' },
    { id: 'drill', done: (s) => hasTile(s, 'drill'),
      say: 'Бур ставь на руду. Он добывает тем больше, чем быстрее крутится.',
      kk: KK['Бур ставь на руду. Он добывает тем больше, чем быстрее крутится.'],
      en: 'Put the drill on ore. The faster it turns, the more it mines.' },
    { id: 'gearbox', done: (s) => hasTile(s, 'gearbox'),
      say: 'Колесо даёт много момента и мало оборотов. Поставь между ним и буром редуктор, который повышает обороты.',
      kk: KK['Колесо даёт много момента и мало оборотов. Поставь между ним и буром редуктор, который повышает обороты.'],
      en: 'The wheel gives lots of torque and little speed. Put a gearbox that raises the speed between it and the drill.' },
    { id: 'belt', done: (s) => hasTile(s, 'beltdrive'),
      say: 'Руду к молоту повезёт лента. Ей нужен привод, подключённый к валу.',
      kk: KK['Руду к молоту повезёт лента. Ей нужен привод, подключённый к валу.'],
      en: 'A belt will take the ore to the hammer. It needs a drive connected to a shaft.' },
    { id: 'press', done: (s) => hasTile(s, 'press'),
      say: 'Кузнечный молот делает из руды детали. Нам нужно четыре детали в минуту.',
      kk: KK['Кузнечный молот делает из руды детали. Нам нужно четыре детали в минуту.'],
      en: 'The forge hammer makes parts out of ore. We need four parts a minute.' },
    { id: 'hold', done: goalDone,
      say: 'Детали пошли. Если поток продержится пять секунд, глава засчитается.',
      kk: KK['Детали пошли. Если поток продержится пять секунд, глава засчитается.'],
      en: 'Parts are coming. If the flow holds for five seconds, the chapter counts.' },
  ],
  ch3: [
    { id: 'steam', done: (s) => hasTile(s, 'steam'),
      say: 'Поставь паровую машину рядом с угольной пристанью, чтобы уголь доходил до котла.',
      kk: KK['Поставь паровую машину рядом с угольной пристанью, чтобы уголь доходил до котла.'],
      en: 'Put the steam engine next to the coal dock so the coal reaches the boiler.' },
    { id: 'cutoff', done: (s) => tiles(s, 'steam').some((p) => (p.t.params && p.t.params.cutoff) < 0.6),
      say: 'Выбери машину и уменьши отсечку. Пар будет дольше расширяться в цилиндре, и с того же угля получится больше работы.',
      kk: KK['Выбери машину и уменьши отсечку. Пар будет дольше расширяться в цилиндре, и с того же угля получится больше работы.'],
      en: 'Select the engine and lower the cutoff. The steam will expand longer in the cylinder, and the same coal will give more work.' },
    { id: 'press', done: (s) => hasTile(s, 'press'),
      say: 'Дальше бур, лента и молот, как в прошлой главе.',
      kk: KK['Дальше бур, лента и молот, как в прошлой главе.'],
      en: 'Next come the drill, belt and hammer, same as last chapter.' },
    { id: 'hold', done: goalDone,
      say: 'Здесь поток нужно держать двадцать секунд. За это время станет видно, хватает ли котлу угля.',
      kk: KK['Здесь поток нужно держать двадцать секунд. За это время станет видно, хватает ли котлу угля.'],
      en: 'Here the flow has to hold for twenty seconds. That\'s long enough to see whether the boiler has enough coal.' },
  ],
  ch4: [
    { id: 'turbine', done: (s) => hasTile(s, 'tpp_turbine'),
      say: 'Начнём станцию с турбины, остальные блоки ставятся вокруг неё.',
      kk: KK['Начнём станцию с турбины, остальные блоки ставятся вокруг неё.'],
      en: 'Let\'s start the plant with the turbine, the other blocks go around it.' },
    { id: 'tpp', done: tppBuilt,
      say: 'Котёл ставь за турбиной, генератор перед ней, градирню сбоку. Без градирни пар негде охлаждать, и станция работать не будет.',
      kk: KK['Котёл ставь за турбиной, генератор перед ней, градирню сбоку. Без градирни пар негде охлаждать, и станция работать не будет.'],
      en: 'Put the boiler behind the turbine, the generator in front and the cooling tower at the side. Without the tower there\'s nowhere to cool the steam, and the plant won\'t run.' },
    { id: 'coal', done: tppRuns,
      say: 'Уголь для котла даст подъёмник на угольном пласте рядом.',
      kk: KK['Уголь для котла даст подъёмник на угольном пласте рядом.'],
      en: 'A hoist on the coal seam nearby will feed the boiler.' },
    { id: 'grid', done: (s) => hasTile(s, 'electrolyzer'),
      say: 'Станция даёт ток. Протяни опоры ЛЭП до бокситов и поставь там электролизёр.',
      kk: KK['Станция даёт ток. Протяни опоры ЛЭП до бокситов и поставь там электролизёр.'],
      en: 'The plant is making current. Run power poles to the bauxite and put an electrolyzer there.' },
    { id: 'recipe', done: (s) => tiles(s, 'electrolyzer').some((p) => p.t.params && p.t.params.recipe === 'алюминий'),
      say: 'Сейчас электролизёр делает медь. Переключи у него рецепт на алюминий.',
      kk: KK['Сейчас электролизёр делает медь. Переключи у него рецепт на алюминий.'],
      en: 'The electrolyzer is making copper right now. Switch its recipe to aluminium.' },
    { id: 'hold', done: goalDone,
      say: 'Нужно пятьдесят граммов алюминия в минуту. Потом отправимся к ракете.',
      kk: KK['Нужно пятьдесят граммов алюминия в минуту. Потом отправимся к ракете.'],
      en: 'We need fifty grams of aluminium a minute. Then we\'ll head to the rocket.' },
  ],
};
