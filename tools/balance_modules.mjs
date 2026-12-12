// Баланс модульных станков (TZ-B7 T5): перебор конструкций для каждого рецепта.
// Запуск: node tools/balance_modules.mjs
// Требование: каждый рецепт берут минимум 2 разных способа; «ворот напрямую» не куёт.
import { createState, setTile } from '../src/state.js';
import { makeTile } from '../src/components.js';
import { solve } from '../src/sim/sim.js';
import { RECIPES } from '../src/recipes.js';

function build(row, tiles) {
  const s = createState();
  s.level = { palette: [] };
  const w = row.length;
  s.grid = { w, h: 1, terrain: [...row].map((c) => (c === '~' ? 'river' : 'ground')), tiles: new Array(w).fill(null) };
  tiles.forEach(([type, params], x) => setTile(s, x, 0, makeTile(type, 0, params || {})));
  return s;
}

const SOURCES = [
  { name: 'ворот R=0,4', tile: ['crank', { R: 0.4, alphaDeg: 90 }], river: false },
  { name: 'ворот R=0,8', tile: ['crank', { R: 0.8, alphaDeg: 90 }], river: false },
  { name: 'водяное колесо', tile: ['waterwheel', {}], river: true },
];
const GEARS = [null, { z1: 10, z2: 40 }, { z1: 10, z2: 80 }, { z1: 40, z2: 10 }, { z1: 80, z2: 10 }];
const FLY = [null, { m: 300, r: 1.0 }, { m: 800, r: 1.6 }];
const CONV = [
  ...[0.1, 0.3, 0.5].map((r) => ['crankslider', { r }]),
  ...[0.5, 1.1, 1.5].map((h) => ['cam', { h }]),
  ...[0.005, 0.01, 0.03].map((p) => ['screw', { p }]),
];
const LEVER = [null, { a: 0.6, b: 0.2 }];

function designs(headTile) {
  const out = [];
  for (const src of SOURCES) for (const g of GEARS) for (const f of FLY) {
    const front = [src.tile, ...(g ? [['gearbox', g]] : []), ...(f ? [['flywheel', f]] : [])];
    if (headTile[0] === 'bit') {
      out.push({ src, g, f, conv: null, lever: null, tiles: [...front, headTile] });
      continue;
    }
    for (const c of CONV) for (const l of LEVER) {
      out.push({ src, g, f, conv: c, lever: l, tiles: [...front, c, ...(l ? [['lever2', l]] : []), headTile] });
    }
  }
  return out;
}

const HEADS = {
  stamp: ['ram', {}],
  forge: ['hammerhead', { m: 50 }],
  cutgear: ['bit', { op: 'зубья' }],
  turn: ['bit', { op: 'проточка' }],
};

let okAll = true;
for (const [id, head] of Object.entries(HEADS)) {
  const ds = designs(head);
  const ways = new Map();
  let n = 0;
  for (const d of ds) {
    const row = (d.src.river ? '~' : '.') + '.'.repeat(d.tiles.length - 1);
    const s = build(row, d.tiles);
    const m = (solve(s).machines || []).find((x) => x.head === `${d.tiles.length - 1},0`);
    const r = m && m.recipes.find((x) => x.id === id);
    if (!r || !r.ok) continue;
    n++;
    const way = [d.src.name.split(' ')[0] === 'ворот' ? 'ворот' : d.src.name, d.g ? 'редуктор' : '', d.f ? 'маховик' : '', d.conv ? d.conv[0] : '', d.lever ? 'рычаг' : ''].filter(Boolean).join(' + ');
    ways.set(way, (ways.get(way) || 0) + 1);
  }
  console.log(`\n${RECIPES[id].name}: подходит ${n} из ${ds.length} конструкций, способов ${ways.size}`);
  for (const [w, c] of [...ways].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`  ${w} — ${c}`);
  if (ways.size < 2) { okAll = false; console.log('  ✗ меньше двух способов'); }
}

// «ворот напрямую» (без редуктора и маховика) не куёт
const direct = CONV.some((c) => {
  const s = build('....', [['crank', { R: 0.8, alphaDeg: 90 }], c, ['hammerhead', { m: 50 }]]);
  const m = (solve(s).machines || []).find((x) => x.head === '2,0');
  return m && m.recipes.find((r) => r.id === 'forge').ok;
});
console.log(`\nворот напрямую куёт: ${direct ? 'да ✗' : 'нет ✓'}`);
if (direct) okAll = false;
console.log(okAll ? '\n✓ баланс модулей в порядке' : '\n✗ баланс нарушен');
process.exitCode = okAll ? 0 : 1;
