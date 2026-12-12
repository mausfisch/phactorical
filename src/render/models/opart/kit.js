// Общие детали моделей «Оп-арта» (TZ-A7 §2): капсулы одной толщины, точки в узлах,
// волосяные линии. Материалы 'e', 'e+1', 'e-1'… — ступени энергии элемента.
import { getTheme } from '../../theme.js';

const TAU = Math.PI * 2;
const frac = (x) => ((x % 1) + 1) % 1;

export const RZ = 0.3; // ось валов: стыкуется между клетками
export const W = 0.14; // основная толщина
export const HAIR = 0.03; // волосяная линия
const DIR = { F: [1, 0], B: [-1, 0], R: [0, 1], L: [0, -1] };

/** Точка-узел на кромке клетки (порт). */
export function port(side, z = RZ, mat = 'e+1') {
  const [du, dv] = DIR[side];
  return { k: 'dot', c: [du * 0.5, dv * 0.5, z], r: 0.075, mat };
}

/** Вал от `from` до кромки стороны side + узел на кромке. */
export function rod(side, from = 0.25, mat = 'e') {
  const [du, dv] = DIR[side];
  return [
    { k: 'capsule', a: [du * from, dv * from, RZ], b: [du * 0.5, dv * 0.5, RZ], w: W, h: 0.06, mat },
    port(side),
  ];
}

/** Низкая скруглённая опора. */
export function foot(u0, u1, v0, v1, z = 0.06, mat = 'e-2', outline = 'e') {
  return { k: 'slab', u: [u0, u1], v: [v0, v1], z: [0, z], r: Math.min(0.08, (u1 - u0) / 3), mat, outline };
}

/** Бегущие короткие блики вдоль оси u (или v) — видно вращение и поток энергии. */
export function pulses(phase, z = RZ + 0.01, n = 2, along = 'u', span = [-0.5, 0.5], v0 = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = span[0] + (span[1] - span[0]) * frac((phase / TAU) * 0.6 + i / n);
    const a = Math.max(span[0], c - 0.05);
    const b = Math.min(span[1], c + 0.05);
    if (b - a < 0.01) continue;
    out.push(along === 'u'
      ? { k: 'capsule', a: [a, v0, z], b: [b, v0, z], w: 0.05, mat: 'e+2' }
      : { k: 'capsule', a: [v0, a, z], b: [v0, b, z], w: 0.05, mat: 'e+2' });
  }
  return out;
}

/** Индикатор: точка цвета статуса; «встал» — розовая и пульсирует размером. */
export function lamp(u, v, z, ctx, a) {
  if (ctx.status === 'stalled') {
    const k = 0.5 + 0.5 * Math.sin(TAU * getTheme().anim.pulseHz * (a.t || 0));
    return [{ k: 'dot', c: [u, v, z], r: 0.05 + 0.04 * k, mat: 'pink' }];
  }
  return [{ k: 'dot', c: [u, v, z], r: 0.05, mat: 'status' }];
}

/** Лента-поток: три параллельные линии, бегущие блики, предметы — диски. Поворот — дугами. */
export function stream(a, ctx, z = 0.06, u0 = -0.5) {
  const side = !ctx.backFed && (ctx.feedSides || []).length === 1 ? ctx.feedSides[0] : null;
  const out = [];
  const lanes = [-0.2, 0, 0.2];
  const edges = [-0.32, 0.32]; // волосяные кромки конвейера — чертёжная деталь
  if (side) {
    // вход сбоку (L: v = −0.5, R: v = +0.5), выход вперёд: четверть окружности с центром в углу
    const sv = side === 'L' ? -0.5 : 0.5;
    const a0 = side === 'L' ? Math.PI : Math.PI;
    const a1 = side === 'L' ? Math.PI / 2 : 1.5 * Math.PI;
    for (const l of lanes) {
      const r = 0.5 + (side === 'L' ? l : -l);
      out.push({ k: 'arc', c: [0.5, sv, z], r, a0, a1, w: 0.045, plane: 'h', mat: l === 0 ? 'e' : 'e-1' });
    }
    for (const e of edges) out.push({ k: 'arc', c: [0.5, sv, z], r: 0.5 + (side === 'L' ? e : -e), a0, a1, w: 0.02, plane: 'h', mat: 'e+1' });
    const n = (ctx.items && ctx.items.n) || 0;
    for (let i = 0; i < n; i++) {
      const t = a0 + (a1 - a0) * frac((a.belt || 0) + i / n);
      out.push({ k: 'disc', c: [0.5 + Math.cos(t) * 0.5, sv + Math.sin(t) * 0.5, z + 0.06], r: 0.08, h: 0.05, plane: 'h', mat: `item.${ctx.items.item}` });
    }
    return out;
  }
  for (const l of lanes) out.push({ k: 'capsule', a: [u0, l, z], b: [0.5, l, z], w: 0.045, mat: l === 0 ? 'e' : 'e-1' });
  for (const e of edges) out.push({ k: 'path', pts: [[u0, e, z], [0.5, e, z]], w: 0.02, mat: 'e+1', smooth: false });
  out.push(...pulses((a.belt || 0) * TAU / 0.6, z + 0.005, 2, 'u', [u0, 0.5], 0));
  const n = (ctx.items && ctx.items.n) || 0;
  for (let i = 0; i < n; i++) {
    const u = u0 + (0.5 - u0) * frac((a.belt || 0) + i / n);
    out.push({ k: 'disc', c: [u, 0, z + 0.06], r: 0.08, h: 0.05, plane: 'h', mat: `item.${ctx.items.item}` });
  }
  return out;
}
