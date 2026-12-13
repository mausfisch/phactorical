// Наставница (TZ-A22, правки Skav 13.12): Кассандра — андроид, спокойная, добрая, говорит целыми фразами,
// по-человечески, как наставники в визуальных новеллах: объясняет «почему», а не только «что нажать».
// Сама не выскакивает (кроме начала главы): новые реплики копятся, в верхней панели загорается «!».
// Каждая реплика — { say, en }: английский текст рядом, а не в словаре — так их проще держать в паре.

export const MASCOT = { name: 'Кассандра' };

export const INTRO = {
  ch1: [
    { say: 'Привет! Я Кассандра, наставница этого завода. Буду рядом, пока ты осваиваешься.',
      en: 'Hi! I\'m Cassandra, this factory\'s mentor. I\'ll stay close while you find your feet.' },
    { say: 'Здесь всё устроено честно: валы, шестерни и пар подчиняются тем же законам, что и в настоящем цеху. Если что-то не крутится, значит, физика с тобой не согласна, и мы вместе разберёмся почему.',
      en: 'Everything here is honest: shafts, gears and steam obey the same laws as in a real workshop. If something won\'t turn, physics disagrees with you, and we\'ll figure out why together.' },
    { say: 'Начнём с самого маленького завода на свете. Человек крутит ворот, а ворот поднимает руду из шахты.',
      en: 'Let\'s start with the smallest factory in the world. A person turns a crank, and the crank lifts ore out of a mine.' },
  ],
  ch2: [
    { say: 'С воротом ты справился, но человек быстро устаёт и выдаёт от силы сотню ватт. Хорошо, что рядом течёт река: она будет работать за нас без перерыва.',
      en: 'You handled the crank, but a person tires fast and gives a hundred watts at most. Luckily there\'s a river here: it will work for us without a break.' },
    { say: 'Только вода крутит колесо медленно и тяжело, а буру нужна скорость. Как подружить одно с другим — главный вопрос этой главы.',
      en: 'The trouble is that water turns the wheel slowly and heavily, while the drill wants speed. Making the two get along is what this chapter is about.' },
  ],
  ch3: [
    { say: 'Реки здесь нет, зато баржа привозит уголь. Пора познакомиться с паровой машиной — двигателем, который когда-то изменил весь мир.',
      en: 'There\'s no river here, but a barge brings coal. Time to meet the steam engine, the machine that once changed the whole world.' },
    { say: 'Угля немного, поэтому мало просто его сжечь. Нужно выжать из каждого грамма как можно больше работы, и я покажу, как это делается.',
      en: 'There isn\'t much coal, so just burning it won\'t do. We need to squeeze as much work as we can out of every gram, and I\'ll show you how.' },
  ],
  ch4: [
    { say: 'Для ракеты нужен алюминий. Его не выковать молотом: металл приходится вытягивать из руды электрическим током.',
      en: 'The rocket needs aluminium. You can\'t forge it with a hammer: the metal has to be pulled out of the ore with electric current.' },
    { say: 'На один килограмм уходит около сорока восьми мегаджоулей. Ветряку такое не под силу, так что строим настоящую электростанцию.',
      en: 'One kilogram takes about forty-eight megajoules. A windmill can\'t manage that, so we\'re building a real power plant.' },
  ],
  sandbox: [
    { say: 'Здесь нет заданий, только ты и пустое поле. Все детали открыты, но строить их придётся из того, что сам произведёшь.',
      en: 'No tasks here, just you and an empty field. Every part is unlocked, but you\'ll build them from what you produce yourself.' },
    { say: 'Для начала у тебя есть шестьдесят килограммов руды и тридцать деталей. Этого хватит на шахту и молот, а дальше завод начнёт кормить сам себя.',
      en: 'To start, you have sixty kilograms of ore and thirty parts. That\'s enough for a mine and a hammer, and after that the factory starts feeding itself.' },
    { say: 'Если что-нибудь снесёшь, материалы вернутся на склад. Так что экспериментируй смело.',
      en: 'If you tear something down, the materials go back to storage. So feel free to experiment.' },
  ],
};

/** Реакции: once — один раз за главу. Копятся в очередь не чаще раза в 20 с. */
export const REACTIONS = [
  { on: 'stalled', once: true,
    say: 'Ой, сеть встала. Нагрузке нужен больший момент, чем может дать источник. Попробуй удлинить плечо или поставь редуктор с большей шестернёй на ведомой стороне.',
    en: 'Oh, the network stalled. The load needs more torque than the source can give. Try a longer handle, or a gearbox with the bigger gear on the driven side.' },
  { on: 'formula_unlocked', once: true,
    say: 'Открылась новая формула. Наведи на её название в инспекторе, и я расскажу, откуда она взялась.',
    en: 'A new formula unlocked. Hover over its name in the inspector, and I\'ll tell you where it comes from.' },
  { on: 'break', once: true,
    say: 'Деталь не выдержала и сломалась. Её можно починить, но сначала подумай, как снизить нагрузку, иначе это повторится.',
    en: 'A part couldn\'t take it and broke. You can repair it, but first think about lowering the load, or it will happen again.' },
  { on: 'overheat', once: true,
    say: 'Чувствуешь запах горячего масла? Трение превращает часть мощности в тепло. Подшипники или рёбра охлаждения из мастерской помогут.',
    en: 'Smell the hot oil? Friction turns part of the power into heat. Bearings or cooling fins from the workshop will help.' },
  { on: 'coal_limited', once: true,
    say: 'Котлу не хватает угля. Можно подвезти больше, а можно отсекать пар раньше: тогда та же работа обойдётся дешевле.',
    en: 'The boiler is short on coal. You can bring more, or cut off steam earlier: then the same work costs less.' },
  { on: 'place_denied', once: true,
    say: 'Эта деталь сюда не встанет. Наведи на неё в панели, и будет видно, на какой клетке она должна стоять.',
    en: 'That part won\'t fit here. Hover over it in the panel to see which cell it needs.' },
  { on: 'level_complete', once: true,
    say: 'Получилось! Завод держит поток. Мне нравится, как ты это собрал.',
    en: 'You did it! The factory holds the flow. I like how you put it together.' },
];

/** Если спросили, а сказать нечего. */
export const IDLE_LINE = {
  say: 'Всё работает как надо. Если хочешь, чтобы я рассказала о какой-нибудь детали, выбери её и нажми «i».',
  en: 'Everything is running fine. If you want me to explain a part, select it and press "i".',
};
