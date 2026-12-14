import { eq, ok, test } from './lib.js';
import { DICT as EN, TEMPLATES as EN_TEMPLATES } from '../src/lang/en.js';
import { DICT as KK, TEMPLATES as KK_TEMPLATES } from '../src/lang/kk.js';
import { fmt } from '../src/fmt.js';
import { setLang, tr } from '../src/i18n.js';
import { groupTools } from '../src/ui/palette.js';
import { finderMatches } from '../src/ui/finder.js';
import { cleanSettings, loadProgress, saveProgress } from '../src/save.js';
import { KEYS } from '../src/ui/keysHelp.js';

import { INTRO, REACTIONS, IDLE_LINE } from '../src/levels/dialogues.js';
import { TUTORIAL } from '../src/levels/tutorialSteps.js';
import { partTalk, hasTalk } from '../src/levels/partTalk.js';
import { PARAM_TIPS, PARAM_TIPS_KK } from '../src/levels/paramTips.js';
import { COMPONENTS, makeTile } from '../src/components.js';
import { openDialog, pickReaction, syncSteps } from '../src/ui/tutorial.js';

test('KK: русские ключи, шаблоны и подстановки доступны в казахском словаре наравне с английским', () => {
  for (const key of Object.keys(EN)) ok(Object.hasOwn(KK, key), key);
  const placeholders = (s) => [...s.matchAll(/\{(\d+)\}/g)].map((m) => m[1]).sort();
  const kkTemplates = new Map(KK_TEMPLATES);
  for (const [key] of EN_TEMPLATES) {
    ok(kkTemplates.has(key), key);
    eq(placeholders(key), placeholders(kkTemplates.get(key)), key);
  }
  setLang('kk');
  try {
    eq(tr('Настройки'), 'Баптаулар');
    eq(tr('Глава 2'), '2-тарау');
    eq(tr('Не хватает: Руда'), 'Жетпейді: Кен');
    eq(fmt(2, 'шт'), '2,00 дана');
    eq(tr('Бур', 'en'), 'Drill');
    eq(tr('Бур'), 'Бұрғы');
  } finally {
    setLang('ru');
  }
});

test('KK: выбор языка переживает сохранение и следующий запуск', () => {
  let data;
  const storage = { setItem: (_, value) => { data = value; }, getItem: () => data };
  saveProgress({ completed: ['ch1'], settings: { lang: 'kk' } }, storage);
  eq(loadProgress(storage).settings.lang, 'kk');
  eq(cleanSettings({ lang: 'invalid' }), {});
});

test('Поиск палитры и карты принимает RU, EN и KK, Ctrl+F есть в шпаргалке', () => {
  for (const query of ['Drill', '  Бур  ', 'БҰРҒЫ']) {
    eq(groupTools(['drill', 'shaft'], 'source', query), ['drill']);
    eq(finderMatches({ grid: { w: 2, tiles: [{ type: 'drill' }, { type: 'shaft' }] } }, query).map((g) => g.type), ['drill']);
  }
  ok(KEYS.some((row) => row[1] === 'Ctrl+F'));
});


test('KK: вступления, шаги, реакции, практика и ползунки переведены', () => {
  const lines = [...Object.values(INTRO).flat(), ...Object.values(TUTORIAL).flat(), ...REACTIONS, IDLE_LINE];
  for (const type of Object.keys(COMPONENTS)) {
    if (!hasTalk(type)) continue;
    for (const info of [{}, { grid: { supply: 6, demand: 12, k: 0.5 } }]) {
      lines.push(...partTalk(type, { tile: makeTile(type), res: { omega: 2, torque: 3, power: 6, info }, state: {} }));
    }
  }
  for (const { say, kk } of lines) {
    ok(typeof kk === 'string' && kk.length && kk !== say && !/\{\d+\}|undefined/.test(kk), say);
  }
  for (const key of Object.keys(PARAM_TIPS)) ok(PARAM_TIPS_KK[key], key);

  const state = { ui: {}, level: { id: 'ch1' } };
  syncSteps(state);
  pickReaction(state, [{ type: 'stalled' }], 0);
  openDialog(state);
  ok(state.ui.dialog.lines.some((line) => line.kind === 'step' && line.kk));
  ok(state.ui.dialog.lines.some((line) => line.kind === 'react' && line.kk));
});
