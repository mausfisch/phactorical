// Учебные стенды используют те же тайлы и стационарный решатель, что и кампания.
import { tileParams } from '../components.js';
import { solve } from '../sim/sim.js';
import { getTile, key } from '../state.js';

const mine = {
  id: 'lab-mine',
  index: 1,
  title: 'Спасти шахту',
  oreDepth: 20,
  map: [
    '........',
    '........',
    '....o...',
    '....oS..',
    '....o...',
    '........',
    '........',
  ],
  preplaced: [
    { x: 2, y: 3, type: 'crank', params: { R: 0.4, alphaDeg: 45 } },
    { x: 3, y: 3, type: 'shaft' },
    { x: 4, y: 3, type: 'hoist', params: { m: 40, r: 0.15 } },
  ],
  palette: [],
  lab: {
    number: 1,
    instrument: [2, 3],
    objective: 'Запусти подъёмник, меняя направление силы на рукояти.',
    next: 'lab-gears',
    metrics: [
      ['Момент трогания M₀', 'startTorque', 'Н·м'],
      ['Нагрузка подъёмника', 'loadTorque', 'Н·м'],
      ['Добыча руды', 'output', 'кг/с'],
    ],
    steps: [
      {
        question: 'Ворот стоит. Что произойдёт, если изменить угол силы с 45° на 90°?',
        choices: ['Подъёмник заработает', 'Подъёмник останется на месте'],
        correct: 0,
        instruction: 'Установи угол силы 90°. Плечо и масса бадьи остаются прежними.',
        control: { x: 2, y: 3, param: 'alphaDeg', label: 'Угол силы', unit: '°', min: 45, max: 90, step: 5, target: 90 },
        explanation: 'При 90° вся сила действует поперёк рукояти. M₀ = F·R·sin α вырос, и ворот преодолел сопротивление подъёмника и потери вала.',
      },
      {
        question: 'Угол остаётся 90°. Что будет с добычей, если удвоить массу бадьи с 40 до 80 кг?',
        choices: ['Добыча удвоится', 'Добыча упадёт'],
        correct: 1,
        instruction: 'Установи массу бадьи 80 кг и сравни добычу с предыдущим опытом.',
        control: { x: 4, y: 3, param: 'm', label: 'Масса бадьи', unit: 'кг', min: 40, max: 80, step: 5, target: 80 },
        explanation: 'Бадья тяжелее, но барабан почти останавливается. В формуле добычи Q = m·ω·r/h скорость упала сильнее, чем выросла масса.',
      },
    ],
  },
};

const gears = {
  id: 'lab-gears',
  index: 2,
  title: 'Передача под нагрузкой',
  map: [
    '.........',
    '.........',
    '.........',
    '.~.......',
    '.~.......',
    '.........',
    '.........',
  ],
  preplaced: [
    { x: 1, y: 3, type: 'waterwheel' },
    { x: 2, y: 3, type: 'gearbox', params: { z1: 20, z2: 20 } },
    { x: 3, y: 3, type: 'shaft' },
    { x: 4, y: 3, type: 'brake', params: { M: 1000 } },
  ],
  palette: [],
  lab: {
    number: 2,
    instrument: [2, 3],
    objective: 'Измени число зубьев и измерь, как редуктор меняет скорость и момент.',
    metrics: [
      ['Входная скорость ω₁', 'wIn', 'рад/с'],
      ['Выходная скорость ω₂', 'wOut', 'рад/с'],
      ['Входной момент M₁', 'MIn', 'Н·м'],
      ['Выходной момент M₂', 'MOut', 'Н·м'],
    ],
    steps: [
      {
        question: 'У ведущей шестерни 20 зубьев. Как будет вращаться ведомая с 40 зубьями относительно ведущей?',
        choices: ['Вдвое быстрее', 'Вдвое медленнее'],
        correct: 1,
        instruction: 'Поставь ведомую шестерню с 40 зубьями. Сравни обе скорости и оба момента.',
        control: { x: 2, y: 3, param: 'z2', label: 'Зубья ведомой шестерни', values: [10, 20, 40, 80], target: 40 },
        explanation: 'За оборот ведущей проходят 20 зубьев. Ведомая с 40 зубьями делает пол-оборота. Скорость падает вдвое, а момент растёт почти вдвое с учётом КПД.',
      },
      {
        question: 'Теперь у ведомой будет 10 зубьев. Как её момент будет соотноситься с моментом ведущей?',
        choices: ['Момент на выходе больше', 'Момент на выходе меньше'],
        correct: 1,
        instruction: 'Переключи ведомую на 10 зубьев и проверь прогноз по моментам.',
        control: { x: 2, y: 3, param: 'z2', label: 'Зубья ведомой шестерни', values: [10, 20, 40, 80], target: 10 },
        explanation: 'Ведомая делает два оборота за один оборот ведущей, а её момент равен половине входного, умноженной на КПД. Источник также меняет скорость, когда меняется нагрузка на его валу.',
      },
    ],
  },
};

export const LAB_LEVELS = [mine, gears];

/** Текущая настройка на стенде; угол в градусах, масса в кг, зубья безразмерны. */
export function labValue(state, control) {
  return tileParams(getTile(state, control.x, control.y))[control.param];
}

/** Повернуть регулятор стенда и вернуть false при значении вне шкалы. */
export function changeLabValue(state, control, value) {
  if (!Number.isFinite(value)) return false;
  const allowed = control.values
    ? control.values.includes(value)
    : value >= control.min && value <= control.max && (value - control.min) % control.step === 0;
  if (!allowed) return false;
  const tile = getTile(state, control.x, control.y);
  if (!tile) return false;
  tile.params = { ...tile.params, [control.param]: value };
  return true;
}

/** Снять показания стенда. Мощность выражена в Вт, скорости в рад/с, моменты в Н·м. */
export function labReading(state, result = solve(state)) {
  const instrument = result.tiles[key(...state.level.lab.instrument)];
  const network = result.networks[instrument?.net];
  const info = instrument?.info;
  const input = network?.Psource || 0;
  const useful = network?.Pdelivered || 0;
  const hoist = state.level.preplaced.find((tile) => tile.type === 'hoist');
  return {
    input,
    useful,
    losses: Math.max(0, input - useful),
    startTorque: info?.M0 || 0,
    loadTorque: hoist ? result.tiles[key(hoist.x, hoist.y)]?.torque || 0 : 0,
    output: result.storage.rates.ore || 0,
    wIn: info?.wIn || 0,
    wOut: info?.wOut || 0,
    MIn: info?.MIn || 0,
    MOut: info?.MOut || 0,
  };
}
