// TZ-A24: перевод поверх игры — словарь, шаблоны, единицы, числа.
import { test, eq, ok } from './lib.js';
import { tr, setLang, getLang } from '../src/i18n.js';
import { fmt } from '../src/fmt.js';
import { DICT } from '../src/lang/en.js';
import { COMPONENTS } from '../src/components.js';
import { ITEM_NAMES } from '../src/recipes.js';
import { TUTORIAL } from '../src/levels/tutorialSteps.js';
import { INTRO, REACTIONS } from '../src/levels/dialogues.js';

test('A24: на RU ничего не меняется', () => {
  setLang('ru');
  eq(tr('Вал'), 'Вал');
  eq(fmt(1234.5, 'кг'), '1 230 кг');
});

test('A24: EN — словарь, шаблоны, единицы и числа', () => {
  setLang('en');
  try {
    eq(tr('Вал'), 'Shaft');
    eq(tr('  Пауза '), '  Pause ');
    eq(tr('Глава 3'), 'Chapter 3');
    eq(tr('Бур встал: нагрузка больше, чем он может дать.'), 'Drill stalled: the load is more than it can give.');
    eq(tr('10 с'), '10 s');
    eq(fmt(1234.5, 'кг'), '1,230 kg');
    eq(fmt(0.5, 'Н·м'), '0.500 N·m');
  } finally {
    setLang('ru');
  }
  eq(getLang(), 'ru');
});

test('A24: у деталей, предметов и реплик Кассандры есть перевод', () => {
  const miss = [];
  for (const c of Object.values(COMPONENTS)) if (c.name && DICT[c.name] === undefined) miss.push(c.name);
  for (const n of Object.values(ITEM_NAMES)) if (DICT[n] === undefined) miss.push(n);
  for (const l of [...Object.values(TUTORIAL).flat(), ...Object.values(INTRO).flat(), ...REACTIONS]) if (DICT[l.say] === undefined) miss.push(l.say);
  eq(miss, []);
});
