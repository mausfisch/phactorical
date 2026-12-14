// Наставница (TZ-A22, правки Skav 13.12): Кассандра — андроид, спокойная, добрая. Говорит просто и по делу,
// как наставники в визуальных новеллах. Правила текста (13.12, после замечания «кричит ИИ»): без «не X, а Y»,
// без тире-связок и двоеточий-разгадок, без троек, без морали в конце реплики и без громких слов.
// Сама не выскакивает (кроме начала главы): новые реплики копятся, в верхней панели загорается «!».
// Каждая реплика — { say, en, kk }.

import { DICT as KK } from '../lang/kk.js';
export const MASCOT = { name: 'Кассандра' };

export const INTRO = {
  ch1: [
    { say: 'Привет. Я Кассандра, буду помогать тебе на заводе.',
      kk: KK['Привет. Я Кассандра, буду помогать тебе на заводе.'],
      en: 'Hi. I\'m Cassandra, I\'ll be helping you at the factory.' },
    { say: 'Машины тут считаются по настоящим формулам механики. Если что-то не крутится, обычно не хватает момента или скорости, и это можно найти в цифрах.',
      kk: KK['Машины тут считаются по настоящим формулам механики. Если что-то не крутится, обычно не хватает момента или скорости, и это можно найти в цифрах.'],
      en: 'The machines here run on real mechanics formulas. If something won\'t turn, it\'s usually short on torque or speed, and you can find it in the numbers.' },
    { say: 'Для начала поднимем немного руды из шахты. Крутить ворот будешь ты сам.',
      kk: KK['Для начала поднимем немного руды из шахты. Крутить ворот будешь ты сам.'],
      en: 'First we\'ll lift some ore out of the mine. You\'ll be turning the crank yourself.' },
  ],
  ch2: [
    { say: 'Человек долго крутить не может, от силы сотня ватт. Здесь течёт река, пусть колесо работает вместо тебя.',
      kk: KK['Человек долго крутить не может, от силы сотня ватт. Здесь течёт река, пусть колесо работает вместо тебя.'],
      en: 'A person can\'t keep turning for long, a hundred watts at most. There\'s a river here, so let a wheel do the work for you.' },
    { say: 'Колесо крутится медленно, а бур любит большие обороты. Придётся ставить между ними редуктор.',
      kk: KK['Колесо крутится медленно, а бур любит большие обороты. Придётся ставить между ними редуктор.'],
      en: 'The wheel turns slowly, and the drill likes high speed. You\'ll need a gearbox between them.' },
  ],
  ch3: [
    { say: 'Реки здесь нет. Уголь привозит баржа, так что будем строить паровую машину.',
      kk: KK['Реки здесь нет. Уголь привозит баржа, так что будем строить паровую машину.'],
      en: 'There\'s no river here. A barge brings coal, so we\'ll build a steam engine.' },
    { say: 'Угля привозят мало, всего пару граммов в секунду. Его придётся расходовать с умом, я подскажу как.',
      kk: KK['Угля привозят мало, всего пару граммов в секунду. Его придётся расходовать с умом, я подскажу как.'],
      en: 'They bring very little coal, just a couple of grams a second. We\'ll have to spend it carefully, and I\'ll show you how.' },
  ],
  ch4: [
    { say: 'Для ракеты нужен алюминий. Молотом его из руды не получить, нужен электролиз.',
      kk: KK['Для ракеты нужен алюминий. Молотом его из руды не получить, нужен электролиз.'],
      en: 'The rocket needs aluminium. A hammer won\'t get it out of the ore, it takes electrolysis.' },
    { say: 'На килограмм алюминия уходит около сорока восьми мегаджоулей. Ветряк столько не даст, поэтому будем строить ТЭЦ.',
      kk: KK['На килограмм алюминия уходит около сорока восьми мегаджоулей. Ветряк столько не даст, поэтому будем строить ТЭЦ.'],
      en: 'A kilogram of aluminium takes about forty-eight megajoules. A windmill won\'t give that much, so we\'ll build a power plant.' },
  ],
  sandbox: [
    { say: 'Здесь заданий нет. Все детали открыты, но строятся они из того, что лежит на складе.',
      kk: KK['Здесь заданий нет. Все детали открыты, но строятся они из того, что лежит на складе.'],
      en: 'There are no tasks here. Every part is unlocked, but they\'re built from what\'s in storage.' },
    { say: 'На старте у тебя шестьдесят килограммов руды и тридцать деталей. Хватит на шахту и молот, а потом склад начнёт пополняться сам.',
      kk: KK['На старте у тебя шестьдесят килограммов руды и тридцать деталей. Хватит на шахту и молот, а потом склад начнёт пополняться сам.'],
      en: 'You start with sixty kilograms of ore and thirty parts. That covers a mine and a hammer, and after that storage fills up on its own.' },
    { say: 'Лишнее можно продать на рынке, он открывается кнопкой с жетонами наверху. На жетоны покупаются соседние участки, исследования улучшений и одна фигурка.',
      kk: KK['Лишнее можно продать на рынке, он открывается кнопкой с жетонами наверху. На жетоны покупаются соседние участки, исследования улучшений и одна фигурка.'],
      en: 'You can sell what you don\'t need at the market; it opens from the token button at the top. Tokens buy neighbouring plots, upgrade research and one figurine.' },
    { say: 'Пока твой только участок со складом. Тёмные участки с ценой можно купить щелчком.',
      kk: KK['Пока твой только участок со складом. Тёмные участки с ценой можно купить щелчком.'],
      en: 'For now only the plot with the storage is yours. Click a dark plot with a price on it to buy it.' },
  ],
};

/** Реакции: once — один раз за главу. Копятся в очередь не чаще раза в 20 с. */
export const REACTIONS = [
  { on: 'stalled', once: true,
    say: 'Сеть остановилась. Нагрузке нужен больший момент, чем даёт источник. Удлини плечо или поставь редуктор, который понижает обороты.',
    kk: KK['Сеть остановилась. Нагрузке нужен больший момент, чем даёт источник. Удлини плечо или поставь редуктор, который понижает обороты.'],
    en: 'The network stopped. The load needs more torque than the source gives. Lengthen the handle or add a gearbox that lowers the speed.' },
  { on: 'formula_unlocked', once: true,
    say: 'Открылась новая формула. Если наведёшь на её название в инспекторе, я расскажу, откуда она.',
    kk: KK['Открылась новая формула. Если наведёшь на её название в инспекторе, я расскажу, откуда она.'],
    en: 'A new formula is open. Hover over its name in the inspector and I\'ll tell you where it comes from.' },
  { on: 'break', once: true,
    say: 'Деталь сломалась от перегрузки. Её можно починить, только сначала уменьши нагрузку, иначе она сломается снова.',
    kk: KK['Деталь сломалась от перегрузки. Её можно починить, только сначала уменьши нагрузку, иначе она сломается снова.'],
    en: 'A part broke from overload. You can repair it, but lower the load first or it will break again.' },
  { on: 'overheat', once: true,
    say: 'Деталь перегревается от трения. В мастерской есть подшипники и рёбра охлаждения, они помогут.',
    kk: KK['Деталь перегревается от трения. В мастерской есть подшипники и рёбра охлаждения, они помогут.'],
    en: 'A part is overheating from friction. The workshop has bearings and cooling fins that will help.' },
  { on: 'coal_limited', once: true,
    say: 'Котлу не хватает угля. Подвези больше или поставь отсечку пониже, тогда пара на ход уйдёт меньше.',
    kk: KK['Котлу не хватает угля. Подвези больше или поставь отсечку пониже, тогда пара на ход уйдёт меньше.'],
    en: 'The boiler is short on coal. Bring more, or set the cutoff lower so each stroke uses less steam.' },
  { on: 'place_denied', once: true,
    say: 'Сюда эта деталь не встанет. Если навести на неё в панели, видно, на какую клетку её можно ставить.',
    kk: KK['Сюда эта деталь не встанет. Если навести на неё в панели, видно, на какую клетку её можно ставить.'],
    en: 'That part won\'t go here. Hover over it in the panel to see which cells it fits on.' },
  { on: 'level_complete', once: true,
    say: 'Глава пройдена, завод держит поток.',
    kk: KK['Глава пройдена, завод держит поток.'],
    en: 'Chapter done, the factory holds the flow.' },
];

/** Если спросили, а сказать нечего. */
export const IDLE_LINE = {
  say: 'Пока всё в порядке. Выбери любую деталь и нажми «i», и я расскажу, как она работает.',
  kk: KK['Пока всё в порядке. Выбери любую деталь и нажми «i», и я расскажу, как она работает.'],
  en: 'All fine for now. Select any part and press "i", and I\'ll tell you how it works.',
};
