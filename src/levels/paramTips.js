import { DICT as KK } from '../lang/kk.js';

// Подсказки к ползункам (13.12, просьба Skav: «непонятно, что делают ползунки»). Одна целая фраза:
// что меняет ползунок и чем за это платишь. Подробный рассказ с числами — у Кассандры по кнопке «i».
export const PARAM_TIPS = {
  'crank.R': 'Чем длиннее плечо, тем больше момент, но вал крутится медленнее.',
  'crank.alphaDeg': 'Угол, под которым давишь на ручку. При 90° вся сила идёт в момент.',
  'hoist.m': 'Сколько руды за подъём. Тяжёлой бадье нужен больший момент.',
  'hoist.r': 'На тонкий барабан тянуть легче, но бадья идёт медленнее.',
  'gearbox.z1': 'Зубья на входе. Если их больше, чем на выходе, выход крутится быстрее.',
  'gearbox.z2': 'Зубья на выходе. Если их больше, чем на входе, выход крутится медленнее и сильнее.',
  'steam.pBar': 'При большем давлении момент выше, но и угля уходит больше.',
  'steam.cutoff': 'Доля хода, пока впускают пар. Чем меньше, тем экономнее и слабее.',
  'windmill.R': 'Длинные лопасти ловят больше ветра, мощность растёт как R². Крутятся они медленнее.',
  'generator.M': 'Насколько сильно генератор тормозит вал. Чем сильнее, тем больше тока, пока источник тянет.',
  'brake.M': 'Сила колодок. Ищи момент, при котором источник даёт больше всего мощности.',
  'clutch.Mslip': 'С какого момента муфта проскальзывает и спасает детали за ней.',
  'flywheel.m': 'С тяжёлым ободом ход ровнее, но разгон дольше.',
  'flywheel.r': 'Радиус важнее массы, инерция растёт как r².',
  'crankslider.r': 'Ход ползуна равен двум радиусам. Длинному ходу нужен больший момент.',
  'cam.h': 'Чем выше подъём, тем сильнее удар и тем больше нужен момент.',
  'screw.p': 'Мелкий шаг давит сильнее и медленнее, но больше теряет на трении.',
  'lever2.a': 'Плечо, к которому приложена сила. Чем оно длиннее, тем больше сила на грузе.',
  'lever2.b': 'Плечо груза. Чем оно короче, тем больше сила, но путь меньше.',
  'hammerhead.m': 'Тяжёлый боёк бьёт сильнее, но поднимать его дороже.',
  'bit.op': 'Нарезать зубья или проточить заготовку.',
  'smelter.recipe': 'Какой металл плавить. Для каждого нужна своя руда.',
  'electrolyzer.recipe': 'Какой металл осаждать током. Алюминию нужно в 50 раз больше энергии, чем меди.',
  'assembler.recipe': 'Что собирать из готовых деталей.',
};

export const PARAM_TIPS_EN = {
  'crank.R': 'A longer handle gives more torque, but the shaft turns slower.',
  'crank.alphaDeg': 'The angle you push the handle at. At 90° all the force becomes torque.',
  'hoist.m': 'How much ore per lift. A heavier bucket needs more torque.',
  'hoist.r': 'A thin drum pulls easier but slower; a thick one is faster but heavier.',
  'gearbox.z1': 'Teeth on the input. More than on the output — the output turns faster and weaker.',
  'gearbox.z2': 'Teeth on the output. More than on the input — the output turns slower and stronger.',
  'steam.pBar': 'Higher pressure gives more torque, but burns more coal.',
  'steam.cutoff': 'How much of the stroke gets steam. Less is thriftier but weaker.',
  'windmill.R': 'Long blades catch more wind (power grows as R²), but turn slower.',
  'generator.M': 'How hard the generator brakes the shaft. More means more current, as long as the source keeps up.',
  'brake.M': 'Pad force. Find the torque where the source gives the most power.',
  'clutch.Mslip': 'The torque at which the clutch slips and saves the parts after it.',
  'flywheel.m': 'A heavier rim runs smoother, but takes longer to spin up.',
  'flywheel.r': 'Radius matters more than mass: inertia grows as r².',
  'crankslider.r': 'Slider stroke is two radii. A long stroke needs more torque.',
  'cam.h': 'A higher lift gives a harder blow, but needs more torque.',
  'screw.p': 'A fine pitch presses harder and slower, but loses more to friction.',
  'lever2.a': 'The arm the force is applied to. Longer means more force on the load.',
  'lever2.b': 'The load arm. Shorter means more force on the load, but a shorter travel.',
  'hammerhead.m': 'A heavier head strikes harder, but costs more to lift.',
  'bit.op': 'What the cutter does: cut gear teeth or turn a blank.',
  'smelter.recipe': 'Which metal to smelt. Each needs its own ore.',
  'electrolyzer.recipe': 'Which metal to deposit with current. Aluminium takes 50 times more energy than copper.',
  'assembler.recipe': 'What to build from finished parts.',
};

export const PARAM_TIPS_KK = Object.fromEntries(Object.entries(PARAM_TIPS).map(([key, tip]) => [key, KK[tip]]));
