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
    { id: 'crank', face: 'happy', say: 'Начнём с ворота. Поставь его на землю: сегодня двигатель — это ты.', done: (s) => hasTile(s, 'crank') },
    { id: 'hoist', face: 'neutral', say: 'Подъёмник ставь на руду. Это тёмные клетки с крапинками.', done: (s) => hasTile(s, 'hoist') },
    { id: 'shaft', face: 'think', say: 'Теперь соедини их валом. Пока вала нет, сила до подъёмника не дойдёт.', done: (s) => linked(s, 'crank', 'hoist') },
    { id: 'torque', face: 'think', say: 'Если ворот не тянет, выбери его и поиграй плечом и углом. Момент равен F·r·sin α.', done: goalMet },
    { id: 'hold', face: 'proud', say: 'Пошла руда. Теперь продержи поток десять секунд.', done: goalDone },
  ],
  ch2: [
    { id: 'wheel', face: 'happy', say: 'Тут есть река. Водяное колесо крутится само, поставь его у воды.', done: (s) => hasTile(s, 'waterwheel') },
    { id: 'drill', face: 'neutral', say: 'Бур ставится на руду. Чем быстрее он крутится, тем больше добывает.', done: (s) => hasTile(s, 'drill') },
    { id: 'gearbox', face: 'think', say: 'Колесо медленное, а буру нужна скорость. Редуктор меняет момент на обороты.', done: (s) => hasTile(s, 'gearbox') },
    { id: 'belt', face: 'neutral', say: 'Руду до молота повезёт лента. Ей нужен привод от вала.', done: (s) => hasTile(s, 'beltdrive') },
    { id: 'press', face: 'neutral', say: 'Кузнечный молот делает из руды детали. Нам нужно четыре в минуту.', done: (s) => hasTile(s, 'press') },
    { id: 'hold', face: 'proud', say: 'Держи четыре детали в минуту десять секунд подряд.', done: goalDone },
  ],
  ch3: [
    { id: 'steam', face: 'happy', say: 'Пар. Машину ставь рядом с угольной пристанью, котлу нужен уголь.', done: (s) => hasTile(s, 'steam') },
    { id: 'cutoff', face: 'think', say: 'Открой паровую машину и уменьши отсечку. Пар будет дольше расширяться и отдаст больше работы.', done: (s) => tiles(s, 'steam').some((p) => (p.t.params && p.t.params.cutoff) < 0.6) },
    { id: 'press', face: 'neutral', say: 'Дальше всё как у колеса: бур, лента, молот.', done: (s) => hasTile(s, 'press') },
    { id: 'hold', face: 'proud', say: 'Угля мало, так что каждый джоуль на счету. Продержи цель десять секунд.', done: goalDone },
  ],
  ch4: [
    { id: 'turbine', face: 'think', say: 'На алюминий ветра не хватит. Строим ТЭЦ и начинаем с турбины.', done: (s) => hasTile(s, 'tpp_turbine') },
    { id: 'tpp', face: 'neutral', say: 'Котёл ставится сзади турбины, генератор спереди, градирня сбоку. Без неё цикл не замкнётся.', done: tppBuilt },
    { id: 'coal', face: 'neutral', say: 'Котлу нужен уголь. Подъёмник на угольном пласте рядом с котлом его даст.', done: tppRuns },
    { id: 'grid', face: 'happy', say: 'Ток есть. Протяни опоры ЛЭП к бокситам и поставь там электролизёр.', done: (s) => hasTile(s, 'electrolyzer') },
    { id: 'recipe', face: 'think', say: 'Электролизёр сейчас делает медь. Переключи его на алюминий.', done: (s) => tiles(s, 'electrolyzer').some((p) => p.t.params && p.t.params.recipe === 'алюминий') },
    { id: 'hold', face: 'proud', say: 'Пятьдесят граммов в минуту, и мы летим к ракете.', done: goalDone },
  ],
};
