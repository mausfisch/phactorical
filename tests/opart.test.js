// Тема «Оп-арт» (TZ-A7): палитра постера 2, яркость = энергия.
import { test, eq, ok } from './lib.js';
import { THEMES, getTheme, setTheme, energyStep } from '../src/render/theme.js';
import { toOklch } from '../src/render/color.js';
import { createState } from '../src/state.js';

const T = THEMES.opart;

test('opart: тема есть и включена по умолчанию', () => {
  ok(T, 'нет темы opart');
  eq(T.modelSet, 'opart');
  eq(createState().settings.theme, 'opart');
  const prev = getTheme().id;
  eq(setTheme('nope').id, 'opart');
  setTheme(prev);
});

test('opart: шкала энергии — 7 ступеней, светлота растёт, тон поворачивает от фиолетового к мяте', () => {
  eq(T.energy.length, 7);
  const o = T.energy.map(toOklch);
  for (let i = 1; i < 7; i++) ok(o[i].L > o[i - 1].L, `L[${i}] ${o[i].L.toFixed(3)} ≤ L[${i - 1}]`);
  ok(o[0].H > 280 && o[0].H < 315, `H0 ${o[0].H.toFixed(0)}`);
  ok(o[6].H > 175 && o[6].H < 205, `H6 ${o[6].H.toFixed(0)}`);
});

test('opart: акцент насыщеннее всех ступеней шкалы', () => {
  const ca = toOklch(T.accent).C;
  for (const c of T.energy) ok(ca > toOklch(c).C, `${T.accent} vs ${c}`);
});

test('opart: категории различаются формой', () => {
  const shapes = Object.values(T.shape);
  eq(Object.keys(T.shape).sort(), ['logistics', 'consumer', 'source', 'storage', 'transmission'].sort());
  eq(new Set(shapes).size, shapes.length);
});

test('opart: energyStep — 0 без потока, 6 на 5 кВт, монотонно', () => {
  eq(energyStep(0), 0);
  const s5 = energyStep(5);
  ok(s5 >= 1 && s5 <= 2, `5 Вт → ${s5}`);
  eq(energyStep(5000), 6);
  eq(energyStep(1e6), 6);
  eq(energyStep(-5000), 6);
  let prev = 0;
  for (let p = 0; p <= 6000; p += 25) {
    const s = energyStep(p);
    ok(s >= prev, `немонотонно при ${p}`);
    prev = s;
  }
});
