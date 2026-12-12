import { test, eq, ok } from './lib.js';
import { THEMES, getTheme, setTheme, themeVersion, listThemes, faceColors } from '../src/render/theme.js';

const KEYS = ['bg', 'ground', 'terrain', 'materials', 'categories', 'items', 'status', 'stroke', 'anim', 'light', 'faceShade'];
const MATS = ['body', 'body2', 'dark', 'belt', 'metal', 'hole', 'coal', 'glass', 'off'];

test('theme: у каждой темы полная схема', () => {
  for (const [id, t] of Object.entries(THEMES)) {
    eq(t.id, id);
    for (const k of KEYS) ok(k in t, `${id}: нет ${k}`);
    for (const m of MATS) ok(t.materials[m] && t.materials[m].base, `${id}: нет материала ${m}`);
    for (const c of ['source', 'transmission', 'consumer', 'logistics', 'storage']) ok(t.categories[c], `${id}: нет категории ${c}`);
    for (const a of ['omegaTau', 'maxSpin', 'popDur', 'popOvershoot', 'removeDur', 'rotDur', 'shakeDur', 'shakeAmp', 'hoverLift', 'beltVisual', 'pulseHz']) ok(typeof t.anim[a] === 'number', `${id}: anim.${a}`);
    for (const l of ['enabled', 'dir', 'ambient', 'intensity', 'shadow', 'shadowLen', 'vignette', 'resolution']) ok(l in t.light, `${id}: light.${l}`);
  }
  ok(listThemes().length >= 2);
});

test('theme: выбор и откат на тему по умолчанию', () => {
  const v0 = themeVersion();
  eq(setTheme('blueprint').id, 'blueprint'); eq(getTheme().id, 'blueprint');
  ok(themeVersion() > v0);
  eq(setTheme('nope').id, 'abstract'); eq(getTheme().id, 'abstract');
});

test('theme: боковые грани темнее верха', () => {
  const f = faceColors({ base: '#808080' });
  eq(f.top, '#808080');
  ok(f.left !== f.top && f.right !== f.left);
  const lum = (c) => c.match(/\d+/g).slice(0, 3).reduce((a, b) => a + Number(b), 0);
  ok(lum(f.left) < 3 * 128 && lum(f.right) < lum(f.left));
  eq(faceColors({ base: '#808080', left: '#111111' }).left, '#111111');
});
