// Частицы: дым, пыль, брызги, искры, конфетти, кольца. Владелец — TZ-A3.
// Язык A7 (DESIGN §5): точки и кольца из энергетической рампы, растворение ступенями (как дизеринг),
// розовый акцент — только для тревоги (остановка, поломка, взрыв).
// Частицы живут в мировых координатах в state.ui.fx; эффекты не трогают остальной state.
import { TILE_W, TILE_H } from '../config.js';
import { getTheme } from './theme.js';
import { getAnchors } from './drawComponents.js';
import { animOf } from './anim.js';
import { C } from '../physics.js';

export const MAX_PARTICLES = 400;
const GRAVITY = 4; // ед/с² вниз по z — для пыли, искр, конфетти, осколков
const FALLING = new Set(['dust', 'spark', 'confetti', 'shard', 'splash']);
const FALLBACK = ['#3b2862', '#613690', '#4955a0', '#2a76b5', '#229aac', '#70c4be', '#b3dcd8'];
const PINK = '#f30655';
const START_MINT = '#6ee7d8';
const BREAK_CORAL = '#ff687d';

function ramp() {
  const th = getTheme();
  return { E: th.energy || FALLBACK, accent: th.accent || PINK };
}

/**
 * Шаг частиц: двигает, старит, убирает истёкшие и упавшие ниже пола. Меняет частицы на месте.
 * @returns {object[]} живые частицы
 */
export function stepParticles(list, dt) {
  const out = [];
  for (const p of list) {
    p.life += dt;
    if (p.life >= p.maxLife) continue;
    if (FALLING.has(p.kind)) p.vz -= GRAVITY * dt;
    p.wx += p.vx * dt;
    p.wy += p.vy * dt;
    p.wz += p.vz * dt;
    p.size += p.grow * dt;
    if (p.wz < 0 && FALLING.has(p.kind)) {
      p.wz = 0;
      p.vz = 0;
      p.vx *= 0.5;
      p.vy *= 0.5;
    }
    out.push(p);
  }
  return out;
}

const fxOf = (state) => (state.ui.fx = state.ui.fx || []);

/** Породить частицу (если не превышен лимит). opts: { state, wz, vx, vy, vz, life, size, grow, color } */
export function spawn(kind, wx, wy, opts = {}) {
  const state = opts.state;
  if (!state) return null;
  const fx = fxOf(state);
  if (fx.length >= MAX_PARTICLES) return null;
  const p = {
    wx, wy, wz: opts.wz ?? 0.1,
    vx: opts.vx ?? 0, vy: opts.vy ?? 0, vz: opts.vz ?? 0,
    life: 0, maxLife: opts.life ?? 1, size: opts.size ?? 0.05, grow: opts.grow ?? 0,
    color: opts.color ?? FALLBACK[6], kind,
  };
  fx.push(p);
  return p;
}

const rnd = (a, b) => a + Math.random() * (b - a);

function burst(state, kind, wx, wy, n, o) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rnd(o.speed * 0.4, o.speed);
    spawn(kind, wx, wy, { state, wz: o.wz ?? 0.2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rnd(o.up * 0.5, o.up), life: rnd(o.life * 0.6, o.life), size: o.size, color: Array.isArray(o.color) ? o.color[i % o.color.length] : o.color });
  }
}

function ring(state, wx, wy, o) {
  const from = o.from ?? 0.02;
  spawn('ring', wx, wy, { state, wz: o.wz ?? 0.05, life: o.life, size: from, grow: (o.to - from) / o.life, color: o.color });
}

/** Темп частиц работающего компонента, шт/с. */
export function emitRate(type, res) {
  const w = (res && res.omega) || 0;
  switch (type) {
    case 'steam': return Math.min(6, 0.5 * w);
    case 'drill': return Math.min(8, ((res && res.rate) || 0) * 40);
    case 'waterwheel': return Math.min(6, 3 * w);
    case 'press': return Math.min(4, w / (2 * Math.PI)); // удары в секунду (по одному на оборот), ≤ 4 Гц
    default: return 0;
  }
}

function onEvent(state, ev, E, accent) {
  const cx = (ev.x ?? 0) + 0.5;
  const cy = (ev.y ?? 0) + 0.5;
  switch (ev.type) {
    case 'placed':
      ring(state, cx, cy, { wz: 0.02, life: 0.15, from: 0.3, to: 0.66, color: E[6] });
      burst(state, 'dust', cx, cy, 10, { speed: 0.8, up: 1.2, life: 0.6, size: 0.035, color: E[2] });
      break;
    case 'removed':
      burst(state, 'shard', cx, cy, 8, { speed: 1.4, up: 2, life: 0.9, size: 0.05, color: E[1] });
      break;
    case 'stalled':
      ring(state, cx, cy, { life: 0.6, to: 0.8, color: accent });
      break;
    case 'level_complete': {
      const at = storageAt(state) || { x: state.grid.w / 2, y: state.grid.h / 2 };
      burst(state, 'confetti', at.x + 0.5, at.y + 0.5, 80, { wz: 1.5, speed: 1.6, up: 4, life: 2.2, size: 0.05, color: [E[2], E[3], E[4], E[5], E[6], accent] });
      break;
    }
    // TZ-B8 / TZ-B4: поломки, нагрев, ремонт
    case 'break': case 'seize':
      breakFlash(state, cx, cy);
      ring(state, cx, cy, { life: 0.4, to: 0.7, color: accent });
      burst(state, 'spark', cx, cy, 14, { wz: 0.4, speed: 2, up: 2.5, life: 0.5, size: 0.03, color: [accent, E[6]] });
      burst(state, 'shard', cx, cy, 6, { wz: 0.4, speed: 1.2, up: 1.5, life: 1, size: 0.05, color: E[1] });
      break;
    case 'burst': case 'explode':
      breakFlash(state, cx, cy);
      ring(state, cx, cy, { life: 0.7, to: ev.type === 'explode' ? 2.4 : 1.4, color: accent });
      ring(state, cx, cy, { life: 1.0, to: ev.type === 'explode' ? 3.2 : 1.9, color: E[5] });
      burst(state, 'spark', cx, cy, 30, { wz: 0.8, speed: 3, up: 3.5, life: 0.8, size: 0.035, color: [accent, E[6], E[5]] });
      burst(state, 'smoke', cx, cy, ev.type === 'explode' ? 24 : 8, { wz: 0.8, speed: 0.5, up: 0.8, life: 2.2, size: 0.12, color: E[2] });
      break;
    case 'overheat':
      burst(state, 'smoke', cx, cy, 6, { wz: 0.6, speed: 0.15, up: 0.9, life: 1.2, size: 0.06, color: E[6] });
      break;
    case 'repair':
      ring(state, cx, cy, { life: 0.4, to: 0.7, color: E[5] });
      break;
    case 'overload':
      ring(state, cx, cy, { life: 0.35, to: 0.5, color: E[4] });
      break;
    default:
  }
  // дым и пыль растут: «серые круги растут ×3»
  for (const p of fxOf(state)) if (p.kind === 'smoke' && p.grow === 0) p.grow = (p.size * 2) / p.maxLife;
}

function breakFlash(state, wx, wy) {
  spawn('breakFlash', wx, wy, { state, wz: 0.22, size: 0.56, life: 0.16, color: BREAK_CORAL });
}

function storageAt(state) {
  const { w, h, tiles } = state.grid;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (tiles[y * w + x] && tiles[y * w + x].type === 'storage') return { x, y };
  return null;
}

/** Первая раскрутка и частицы работающих машин. */
function emitWork(state, dt, E, accent, workParticles) {
  const acc = (state.ui.fxAcc = state.ui.fxAcc || {});
  const spun = (state.ui.fxSpun = state.ui.fxSpun || new WeakSet());
  const { w, h, tiles } = state.grid;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = tiles[y * w + x];
    if (!t || t.broken || t.seized) continue;
    const k = `${x},${y}`;
    const res = state.sim.tiles[k];
    if (!res || !(res.omega > 0) || !Number.isFinite(res.omega)) continue;
    if (!spun.has(t)) {
      spun.add(t);
      ring(state, x + 0.5, y + 0.5, { wz: 0.02, life: 0.24, from: 0.13, to: 0.78, color: START_MINT });
    }
    if (!workParticles) continue;
    const r = emitRate(t.type, res);
    if (!(r > 0)) continue;
    acc[k] = (acc[k] || 0) + r * dt;
    if (acc[k] < 1) continue;
    const n = Math.min(3, Math.floor(acc[k]));
    acc[k] -= n;
    let an;
    try {
      an = getAnchors(t, x, y, res, animOf(state, k));
    } catch {
      an = {};
    }
    for (let i = 0; i < n; i++) {
      if (t.type === 'steam') {
        const c = an.chimney || { x: x + 0.5, y: y + 0.5, z: 3.4 };
        spawn('smoke', c.x, c.y, { state, wz: c.z, vx: rnd(-0.05, 0.05), vy: rnd(-0.05, 0.05), vz: 0.5, life: 2, size: 0.06, grow: 0.06, color: E[2] });
      } else if (t.type === 'drill') {
        const c = an.bit || { x: x + 0.5, y: y + 0.5, z: 0.1 };
        burst(state, 'dust', c.x, c.y, 2, { wz: c.z + 0.05, speed: 0.7, up: 1.2, life: 0.7, size: 0.03, color: E[1] });
      } else if (t.type === 'waterwheel') {
        burst(state, 'splash', x + 0.5, y + 0.5, 2, { wz: 0.1, speed: 0.5, up: 1.6, life: 0.6, size: 0.03, color: E[5] });
      } else {
        const c = an.hammer || { x: x + 0.5, y: y + 0.5, z: 0.6 };
        burst(state, 'spark', c.x, c.y, 5, { wz: c.z, speed: 1.6, up: 1.5, life: 0.35, size: 0.022, color: [E[6], accent] });
      }
    }
  }
}

export function update(state, dt) {
  const d = Math.min(0.1, Math.max(0, dt)); // вкладка в фоне не выстреливает пачкой
  const { E, accent } = ramp();
  for (const ev of state.events || []) onEvent(state, ev, E, accent);
  const low = state.ui.quality && state.ui.quality.level >= 2; // «Низкое»: без частиц работы машин
  if (!state.paused && state.sim?.tiles && state.grid) emitWork(state, d, E, accent, !low);
  state.ui.fx = stepParticles(fxOf(state), d);
}

/** Рисуется последним, поверх компонентов. Круги — arc, без shadowBlur; растворение — ступенями по 1/4. */
export function draw(ctx, state, view) {
  const fx = state.ui && state.ui.fx;
  if (!fx || !fx.length) return;
  const px = ((TILE_W + TILE_H) / 2) * (view.scale || 1) * 0.75; // пикселей на единицу мира (≈)
  ctx.save();
  for (const p of fx) {
    const s = view.toScreen(p.wx, p.wy, p.wz);
    const k = 1 - p.life / p.maxLife;
    ctx.globalAlpha = Math.ceil(k * 4) / 4 * (p.kind === 'smoke' ? 0.55 : 1);
    const r = Math.max(0.8, p.size * px);
    if (p.kind === 'ring') {
      ctx.beginPath();
      ctx.ellipse(s.sx, s.sy, r, r * 0.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (p.kind === 'breakFlash') {
      ctx.globalAlpha = k * 0.7;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(s.sx, s.sy, r, r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'shard' || p.kind === 'confetti') {
      ctx.fillStyle = p.color;
      ctx.fillRect(s.sx - r, s.sy - r * 0.5, r * 2, r);
    } else {
      ctx.beginPath();
      ctx.arc(s.sx, s.sy, r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
  }
  ctx.restore();
}

export const _consts = { GRAVITY, STRIKES: C.STRIKES_PER_PART };
