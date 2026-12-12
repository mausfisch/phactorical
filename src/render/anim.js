// Анимации мира: вращение по ω, пружинка, плавный поворот, встряска, подъём, призраки.
// Все длительности — из theme.anim (docs/STYLE.md). Владелец — TZ-A5.
import { getTheme, energyStep } from './theme.js';
import { key } from '../state.js';
import { makeTile } from '../components.js';
import { C } from '../physics.js';

const TAU = Math.PI * 2;

export const ease = {
  /** С перелётом: s — сила перелёта. */
  outBack(t, s = 1.70158) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const u = t - 1;
    return 1 + (s + 1) * u * u * u + s * u * u;
  },
  outCubic(t) {
    return 1 - (1 - t) ** 3;
  },
  inOutSine(t) {
    return -(Math.cos(Math.PI * t) - 1) / 2;
  },
};

/** Целевой угол, ближайший к from (разница не больше π). */
export function shortestAngle(from, to) {
  const d = ((((to - from) % TAU) + TAU * 1.5) % TAU) - Math.PI;
  return from + d;
}

/** Масштаб «пружинки» через t секунд после установки. */
/**
 * Появление детали (TZ-A10): с масштаба 0,97 и прозрачности, ease-out без перелёта —
 * никогда «с нуля» и без пружинного отскока (отскок — примета дешёвой анимации).
 */
export function popScale(t, dur) {
  if (t >= dur) return 1;
  const k = Math.max(0, t / dur);
  return 0.97 + 0.03 * (1 - (1 - k) ** 3);
}

/** Прозрачность появления: 0 → 1 за то же время (для растворения дизерингом). */
export function popFade(t, dur) {
  if (!(t < dur)) return undefined;
  return Math.max(0.05, 1 - (1 - Math.max(0, t / dur)) ** 2);
}

function newEntry(tile) {
  const a = (tile ? tile.rot : 0) * (Math.PI / 2);
  return {
    tile, phase: 0, w: 0, belt: 0, v: 0, strike: 0, t: 0, es: 0,
    popT: Infinity, scale: 1,
    angle: a, angleFrom: a, angleTo: a, rotT: Infinity,
    shakeT: Infinity, du: 0, dv: 0,
    lift: 0,
  };
}

const DEFAULT = newEntry(null);

/**
 * Продвигает все анимации на dt реальных секунд. Читает события текущего кадра.
 * @param {object} state @param {number} dt
 */
/** Ступень яркости 0…6, к которой стремится элемент: по мощности, для лент и складов — по потоку. */
export function targetStep(res) {
  if (!res) return 0;
  if (Number.isFinite(res.power) && Math.abs(res.power) > 1e-6) return energyStep(res.power);
  const v = res.info && res.info.v;
  if (v > 0 || res.rate > 0) return 3;
  return 0;
}

export function advanceAnim(state, dt) {
  const A = getTheme().anim;
  const prev = (state.ui.anim = state.ui.anim || {});
  const ghostList = (state.ui.ghosts = state.ui.ghosts || []);
  const ensure = (k, tile) => (prev[k] = prev[k] || newEntry(tile));

  for (const ev of state.events) {
    if (ev.x == null) continue;
    const k = key(ev.x, ev.y);
    const tile = state.grid.tiles[ev.y * state.grid.w + ev.x];
    if (ev.type === 'placed' && tile) {
      prev[k] = newEntry(tile);
      prev[k].popT = 0;
      prev[k].scale = popScale(0, A.popDur);
      prev[k].fade = popFade(0, A.popDur);
    } else if (ev.type === 'removed') {
      const old = prev[k];
      ghostList.push({ tile: (old && old.tile) || makeTile(ev.tileType || 'shaft'), x: ev.x, y: ev.y, age: 0, k: 1, angle: old ? old.angle : 0 });
      delete prev[k];
    } else if (ev.type === 'rotated' && tile) {
      const e = ensure(k, tile);
      e.angleFrom = e.angle;
      e.angleTo = shortestAngle(e.angle, tile.rot * (Math.PI / 2));
      e.rotT = 0;
    } else if (ev.type === 'stalled') {
      const res = state.sim && state.sim.tiles && state.sim.tiles[k];
      const net = res ? res.net : -1;
      for (const [kk, r] of Object.entries((state.sim && state.sim.tiles) || {})) {
        if (kk === k || (net >= 0 && r.net === net)) {
          const [x, y] = kk.split(',').map(Number);
          const t = state.grid.tiles[y * state.grid.w + x];
          if (t) ensure(kk, t).shakeT = 0;
        }
      }
      if (tile) ensure(k, tile).shakeT = 0;
    }
  }

  const next = {};
  const { w, h, tiles } = state.grid;
  const kOmega = 1 - Math.exp(-dt / A.omegaTau);
  const kStep = 1 - Math.exp(-dt / 0.3);
  const kLift = 1 - Math.exp(-dt / A.hoverTau);
  const run = state.paused ? 0 : dt * (state.speed || 1);
  const tileM = C.TILE_M || 5;
  const spp = C.STRIKES_PER_PART || 4;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tile = tiles[y * w + x];
      if (!tile) continue;
      const k = key(x, y);
      const e = prev[k] || newEntry(tile);
      e.tile = tile;
      e.t += dt;
      // вращение и ленты
      const res = state.sim && state.sim.tiles && state.sim.tiles[k];
      const target = res && Number.isFinite(res.omega) ? res.omega : 0;
      e.w += (target - e.w) * kOmega;
      // ступень яркости «Оп-арта» плавно догоняет мощность (TZ-A7 §2.4)
      e.es += (targetStep(res) - e.es) * kStep;
      e.phase += Math.min(Math.max(e.w, 0), A.maxSpin) * run;
      const vt = res && res.info && Number.isFinite(res.info.v) ? res.info.v : 0;
      e.v += (vt - e.v) * kOmega;
      e.belt += (e.v / tileM) * A.beltVisual * run;
      const cap = res && res.info && Number.isFinite(res.info.capacity) ? res.info.capacity : 0;
      e.strike += Math.min(cap * spp, 4) * run * (e.w > 0.01 ? 1 : 0);
      // пружинка
      if (e.popT < Infinity) {
        e.popT += dt;
        e.scale = popScale(e.popT, A.popDur);
        e.fade = popFade(e.popT, A.popDur);
        if (e.popT >= A.popDur) { e.popT = Infinity; e.scale = 1; e.fade = undefined; }
      }
      // поворот: и по событию, и если rot сменился без события (протягивание линии)
      const goal = tile.rot * (Math.PI / 2);
      if (e.rotT === Infinity && Math.abs(shortestAngle(e.angle, goal) - e.angle) > 1e-4) {
        e.angleFrom = e.angle;
        e.angleTo = shortestAngle(e.angle, goal);
        e.rotT = 0;
      }
      if (e.rotT < Infinity) {
        e.rotT += dt;
        const q = Math.min(1, e.rotT / A.rotDur);
        e.angle = e.angleFrom + (e.angleTo - e.angleFrom) * ease.outCubic(q);
        if (q >= 1) { e.angle = goal; e.rotT = Infinity; }
      }
      // встряска
      if (e.shakeT < Infinity) {
        e.shakeT += dt;
        const left = 1 - e.shakeT / A.shakeDur;
        if (left <= 0) { e.shakeT = Infinity; e.du = 0; e.dv = 0; }
        else {
          const amp = A.shakeAmp * left;
          e.du = amp * Math.sin(e.shakeT * 70);
          e.dv = amp * Math.cos(e.shakeT * 53);
        }
      }
      // подъём под курсором
      const hov = state.hover && state.hover.x === x && state.hover.y === y;
      e.lift += ((hov ? A.hoverLift : 0) - e.lift) * kLift;
      next[k] = e;
    }
  }
  state.ui.anim = next;

  for (const g of ghostList) {
    g.age += dt;
    g.k = Math.max(0, 1 - g.age / A.removeDur);
  }
  state.ui.ghosts = ghostList.filter((g) => g.k > 0);
}

/** Состояние анимации тайла (или значения по умолчанию). */
export function animOf(state, k) {
  return (state.ui.anim && state.ui.anim[k]) || DEFAULT;
}

/** Призраки удалённых тайлов: [{ tile, x, y, k }] — k от 1 до 0. */
export function ghosts(state) {
  return state.ui.ghosts || [];
}
