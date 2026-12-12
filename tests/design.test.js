// Правила цвета из docs/DESIGN.md §3 — для каждой темы (TZ-A6).
import { test, eq, ok } from './lib.js';
import { THEMES, themeCssVars } from '../src/render/theme.js';
import { contrast, over, toOklch, deltaE } from '../src/render/color.js';

const CATS = ['source', 'transmission', 'consumer', 'logistics', 'storage'];
const VECS = ['power', 'velocity', 'force', 'torque'];

for (const [id, t] of Object.entries(THEMES)) {
  test(`design ${id}: блок ui полный`, () => {
    for (const k of ['panel', 'line', 'text', 'muted', 'onText', 'danger']) ok(t.ui && t.ui[k], `нет ui.${k}`);
  });

  test(`design ${id}: текст на панели ≥ 7:1, подписи ≥ 4.5:1`, () => {
    const panel = over(t.ui.panel, t.bg);
    const ct = contrast(t.ui.text, panel);
    const cm = contrast(t.ui.muted, panel);
    ok(ct >= 7, `текст ${ct.toFixed(2)}`);
    ok(cm >= 4.5, `подписи ${cm.toFixed(2)}`);
  });

  test(`design ${id}: выбранная кнопка (onText на text) ≥ 7:1`, () => {
    const c = contrast(t.ui.onText, t.ui.text);
    ok(c >= 7, c.toFixed(2));
  });

  // В «Оп-арте» категория кодируется формой (тест в opart.test.js), а цвет — шкалой энергии.
  if (t.modelSet !== 'opart') test(`design ${id}: категории — одна светлота, разные тона`, () => {
    const Ls = CATS.map((c) => toOklch(t.categories[c]).L);
    ok(Math.max(...Ls) - Math.min(...Ls) <= 0.04, `разброс L ${Ls.map((x) => x.toFixed(3))}`);
    for (let i = 0; i < CATS.length; i++) {
      for (let j = i + 1; j < CATS.length; j++) {
        const d = deltaE(t.categories[CATS[i]], t.categories[CATS[j]]);
        ok(d >= 0.07, `${CATS[i]}~${CATS[j]} ΔE ${d.toFixed(3)}`);
      }
    }
  });

  if (t.modelSet !== 'opart') test(`design ${id}: векторы насыщеннее категорий`, () => {
    const vMin = Math.min(...VECS.map((v) => toOklch(t.overlay[v]).C));
    const cMax = Math.max(...CATS.map((c) => toOklch(t.categories[c]).C));
    ok(vMin > cMax, `векторы ${vMin.toFixed(3)} ≤ категории ${cMax.toFixed(3)}`);
  });

  test(`design ${id}: «работает» и «встал» различимы`, () => {
    const d = deltaE(t.status.ok, t.status.stalled);
    ok(d >= 0.15, d.toFixed(3));
  });

  test(`design ${id}: доска отличается от фона`, () => {
    const d = Math.abs(toOklch(t.ground.top).L - toOklch(t.bg).L);
    ok(d >= 0.03, d.toFixed(3));
  });

  test(`design ${id}: CSS-переменные берутся из темы`, () => {
    const v = themeCssVars(t);
    eq(v['--bg'], t.bg);
    eq(v['--panel'], t.ui.panel);
    eq(v['--text'], t.ui.text);
    eq(v['--muted'], t.ui.muted);
    eq(v['--line'], t.ui.line);
    eq(v['--on-text'], t.ui.onText);
    eq(v['--danger'], t.ui.danger);
    for (const c of CATS) eq(v[`--${c}`], t.categories[c]);
    for (const s of ['ok', 'stalled', 'warn']) eq(v[`--${s}`], t.status[s]);
    for (const k of VECS) eq(v[`--v-${k}`], t.overlay[k]);
  });
}

test('design: руда — упорядоченная решётка, одинаковая на любой клетке', async () => {
  const { oreDots } = await import('../src/render/terrain.js');
  const want = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
  eq(oreDots(0, 0), want);
  eq(oreDots(7, 3), want);
});
