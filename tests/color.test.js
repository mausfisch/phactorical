import { test, eq, ok, close } from './lib.js';
import { oklch, toOklch, contrast, over, deltaE, parseColor } from '../src/render/color.js';

test('color: oklch даёт белый, чёрный и красный sRGB', () => {
  eq(oklch(1, 0, 0), '#ffffff');
  eq(oklch(0, 0, 0), '#000000');
  eq(oklch(0.628, 0.2577, 29.23), '#ff0000');
});

test('color: oklch с alpha даёт rgba', () => {
  eq(oklch(1, 0, 0, 0.5), 'rgba(255,255,255,0.5)');
});

test('color: вне sRGB уменьшается хрома, тон и светлота сохраняются', () => {
  const c = oklch(0.8, 0.4, 150); // очень насыщенный зелёный — вне sRGB
  ok(/^#[0-9a-f]{6}$/.test(c), c);
  const back = toOklch(c);
  close(back.L, 0.8, 0.01, 'L');
  close(back.H, 150, 3, 'H');
  ok(back.C < 0.4 && back.C > 0.1, `C=${back.C}`);
});

test('color: toOklch обращает oklch', () => {
  const back = toOklch(oklch(0.7, 0.1, 240));
  close(back.L, 0.7, 0.005);
  close(back.C, 0.1, 0.005);
  close(back.H, 240, 2);
});

test('color: parseColor понимает hex, rgb и rgba', () => {
  eq(parseColor('#ff8000'), [255, 128, 0, 1]);
  eq(parseColor('rgb(1,2,3)'), [1, 2, 3, 1]);
  eq(parseColor('rgba(10,20,30,0.5)'), [10, 20, 30, 0.5]);
});

test('color: контраст по WCAG', () => {
  close(contrast('#000000', '#ffffff'), 21, 1e-6);
  close(contrast('#777777', '#777777'), 1, 1e-6);
  close(contrast('#767676', '#ffffff'), 4.54, 0.01);
});

test('color: over накладывает полупрозрачный цвет на фон', () => {
  eq(over('rgba(255,255,255,0.5)', '#000000'), '#808080');
  eq(over('#123456', '#ffffff'), '#123456');
});

test('color: deltaE — 0 для одинаковых, больше для разных', () => {
  close(deltaE('#336699', '#336699'), 0, 1e-9);
  ok(deltaE('#ff0000', '#00ff00') > 0.4);
});
