// Стресс-карта для замеров (TZ-A9): песочница 48×32, заполненная ≈ 80 %. Детерминированная.
// Ряды по 2 клетки: валовая линия (источник → валы → редуктор → тройник → потребитель) и лента под ней.
// Каждая 3-я линия кончается машиной B7 (кривошип-шатун → шток), всего ~10 машин.
// node tools/stress-map.mjs — печатает статистику; import { stressTiles } — список тайлов.

export function stressTiles(W = 48, H = 32) {
  const out = [];
  const T = (x, y, type, rot = 0, params) => out.push({ x, y, type, rot, ...(params ? { params } : {}) });
  const SOURCES = ['crank', 'waterwheel', 'steam'];
  const CONSUMERS = ['drill', 'press', 'hoist'];
  let line = 0;
  for (let y = 0; y + 1 < H; y += 2) {
    for (let x0 = 0; x0 + 12 <= W; x0 += 12) {
      const src = SOURCES[line % 3];
      T(x0, y, src, 0, src === 'steam' ? { pBar: 4, cutoff: 0.5 } : undefined);
      T(x0 + 1, y, 'shaft');
      T(x0 + 2, y, 'shaft');
      T(x0 + 3, y, 'gearbox', 0, { z1: line % 2 ? 20 : 10, z2: 20 });
      T(x0 + 4, y, 'shaft');
      T(x0 + 5, y, 'flywheel', 0, { r: 0.6, m: 80 });
      T(x0 + 6, y, 'shaft');
      T(x0 + 7, y, 'tee', 0); // ветка вниз — привод ленты
      T(x0 + 8, y, 'shaft');
      if (line % 3 === 2) {
        T(x0 + 9, y, 'crankslider');
        T(x0 + 10, y, 'ram');
      } else {
        T(x0 + 9, y, 'bevel', 0);
        T(x0 + 10, y, CONSUMERS[line % 3], 1);
      }
      // лента под линией: 10 клеток, привод под тройником
      for (let x = x0; x < x0 + 10; x++) T(x, y + 1, x === x0 + 7 ? 'beltdrive' : 'belt', 0);
      T(x0 + 10, y + 1, 'storage');
      line++;
    }
  }
  return out;
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const t = stressTiles();
  const types = {};
  for (const x of t) types[x.type] = (types[x.type] || 0) + 1;
  console.log(`тайлов ${t.length} из ${48 * 32} (${Math.round((t.length / (48 * 32)) * 100)} %)`);
  console.log(types);
}
