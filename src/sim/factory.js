// Заводские станки и электросеть (TZ-B9). Чистая логика без DOM.
//
// Станок-переработчик: рецепт с несколькими входами, один выход. Темп ограничен:
//   механические (печь, прокат, волочение) — оборотами вала: операций/с = ω/(2π·revs);
//   электрические (электролизёр, сборщик) — мощностью сети: операций/с = k·P_ном/E.
// Сеть: генераторы на валу (P = η·M·ω), турбогенераторы ТЭЦ, опоры ЛЭП; потребители берут P = операций/с·E,
// фонари — 100 Вт. Не хватает — все в сети работают долей k = P_ген/P_нужно.
// ТЭЦ — из четырёх блоков вокруг турбины: котёл сзади, турбогенератор спереди, градирня сбоку.

import { COMPONENTS, tileParams } from '../components.js';
import { C, tppPower, rankineEta } from '../physics.js';
import { factoryRecipe } from '../recipes.js';
import { sideToDir, DIRS } from '../dirs.js';

export const FACTORY_TYPES = new Set(['smelter', 'electrolyzer', 'rollmill', 'wiredraw', 'assembler']);
export const MECH_TORQUE = { smelter: 'M_SMELTER', rollmill: 'M_ROLLMILL', wiredraw: 'M_WIREDRAW' };
const ELEC_RATED = { electrolyzer: 'P_ELECTROLYZER', assembler: 'P_ASSEMBLER' };
export const TPP_TYPES = new Set(['tpp_boiler', 'tpp_turbine', 'tpp_gen', 'tpp_tower']);

/** Рецепт станка по его параметрам. */
export function recipeOf(tile) {
  return FACTORY_TYPES.has(tile.type) ? factoryRecipe(tile.type, tileParams(tile)) : null;
}

/** Номинальный темп станка, операций/с (электрический — при полной сети). */
export function ratedOps(tile, rec, omega) {
  if (!rec) return 0;
  if (rec.energy.kind === 'mech') return Math.abs(omega) / (2 * Math.PI * rec.energy.revs);
  return C[ELEC_RATED[tile.type]] / rec.energy.E;
}

export function isElec(tile) {
  const def = tile && COMPONENTS[tile.type];
  return !!(def && def.elec);
}

const at = (state, x, y) => (x >= 0 && y >= 0 && x < state.grid.w && y < state.grid.h ? state.grid.tiles[y * state.grid.w + x] : null);

/**
 * Состав ТЭЦ вокруг турбины в (x, y): { boiler, gen, tower: 'x,y'|null, missing: [названия] }.
 */
export function tppParts(state, x, y) {
  const t = at(state, x, y);
  const side = (s) => {
    const d = DIRS[sideToDir(s, t.rot)];
    return [x + d.dx, y + d.dy];
  };
  const find = (s, type) => {
    const [nx, ny] = side(s);
    const n = at(state, nx, ny);
    return n && n.type === type ? `${nx},${ny}` : null;
  };
  const boiler = find('B', 'tpp_boiler');
  const gen = find('F', 'tpp_gen');
  const tower = find('L', 'tpp_tower') || find('R', 'tpp_tower');
  const missing = [];
  if (!boiler) missing.push('котёл сзади');
  if (!gen) missing.push('турбогенератор спереди');
  if (!tower) missing.push('градирня сбоку');
  return { boiler, gen, tower, missing };
}

/** Все ТЭЦ: по турбинам. coalIn — подача угля в котлы (из потоков). */
export function solveTpp(state, coalIn) {
  const out = [];
  const { w, h, tiles } = state.grid;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = tiles[y * w + x];
      if (!t || t.type !== 'tpp_turbine') continue;
      const parts = tppParts(state, x, y);
      const coal = parts.boiler ? coalIn[parts.boiler] || 0 : 0;
      const ok = !parts.missing.length;
      const Pe = ok ? tppPower(coal) : 0;
      out.push({ turbine: `${x},${y}`, ...parts, coal, ok, Pth: coal * C.Q_COAL * C.ETA_BOILER, eta: rankineEta(), Pe });
    }
  }
  return out;
}

/**
 * Электросети. gens: { key: Вт }, needs: { key: Вт }.
 * @returns {{ grids: {id, tiles, supply, demand, k}[], gridOf: Map<key, grid> }}
 */
export function solvePower(state, gens, needs) {
  const { w, h, tiles } = state.grid;
  const elec = [];
  const poles = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = tiles[y * w + x];
      if (!t || !isElec(t)) continue;
      elec.push([x, y]);
      if (t.type === 'pole') poles.push([x, y]);
    }
  }
  const gridOf = new Map();
  const grids = [];
  const key = (x, y) => `${x},${y}`;
  for (const [sx, sy] of elec) {
    if (gridOf.has(key(sx, sy))) continue;
    const g = { id: grids.length, tiles: [], supply: 0, demand: 0, k: 1, poles: [] };
    grids.push(g);
    const stack = [[sx, sy]];
    gridOf.set(key(sx, sy), g);
    while (stack.length) {
      const [x, y] = stack.pop();
      const k = key(x, y);
      g.tiles.push(k);
      g.supply += gens[k] || 0;
      g.demand += needs[k] || 0;
      const t = at(state, x, y);
      const nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
      if (t.type === 'pole') {
        g.poles.push(k);
        for (const [px, py] of poles) {
          if ((px !== x || py !== y) && Math.max(Math.abs(px - x), Math.abs(py - y)) <= C.POLE_SPAN) nb.push([px, py]);
        }
      }
      for (const [nx, ny] of nb) {
        const n = at(state, nx, ny);
        if (!n || !isElec(n) || gridOf.has(key(nx, ny))) continue;
        gridOf.set(key(nx, ny), g);
        stack.push([nx, ny]);
      }
    }
    g.k = g.demand > 0 ? Math.min(1, g.supply / g.demand) : 1;
  }
  return { grids, gridOf };
}

/** Пролёты ЛЭП для рисования: пары соседних опор одной сети. */
export function poleSpans(state) {
  const poles = [];
  const { w, tiles } = state.grid;
  for (let i = 0; i < tiles.length; i++) if (tiles[i] && tiles[i].type === 'pole') poles.push([i % w, (i / w) | 0]);
  const spans = [];
  for (let i = 0; i < poles.length; i++) {
    // каждая опора тянет провод к ближайшей опоре «впереди» по порядку — без паутины
    let best = null;
    let bd = Infinity;
    for (let j = 0; j < poles.length; j++) {
      if (i === j) continue;
      const [ax, ay] = poles[i];
      const [bx, by] = poles[j];
      const d = Math.max(Math.abs(ax - bx), Math.abs(ay - by));
      if (d > C.POLE_SPAN) continue;
      const dd = Math.hypot(ax - bx, ay - by);
      if (dd < bd && (j > i || true)) { bd = dd; best = j; }
    }
    if (best != null) {
      const a = i < best ? i : best;
      const b = i < best ? best : i;
      if (!spans.some((s) => s[0] === a && s[1] === b)) spans.push([a, b]);
    }
  }
  return spans.map(([a, b]) => [poles[a], poles[b]]);
}
