// Общие детали моделей: валы-штуцеры, индикатор статуса, бегущие штрихи, предметы на ленте.
// Только геометрия и имена материалов — цвета задаёт тема.
import { getTheme } from '../theme.js';

const TAU = Math.PI * 2;
const frac = (x) => ((x % 1) + 1) % 1;

export const ROD_Z = [0.2, 0.33]; // высота валов: стыкуются между тайлами

/** Короткий вал от корпуса к стороне 'F' | 'B' | 'L' | 'R'. */
export function stub(side, from = 0.3, mat = 'body') {
  const t = 0.065;
  if (side === 'F') return { k: 'box', u: [from, 0.5], v: [-t, t], z: ROD_Z, mat };
  if (side === 'B') return { k: 'box', u: [-0.5, -from], v: [-t, t], z: ROD_Z, mat };
  if (side === 'R') return { k: 'box', u: [-t, t], v: [from, 0.5], z: ROD_Z, mat };
  return { k: 'box', u: [-t, t], v: [-0.5, -from], z: ROD_Z, mat };
}

/** Индикатор статуса: маленькая площадка и свечение цвета статуса (пульсирует, если встал). */
export function lamp(u, v, z, ctx, a) {
  let alpha = 0.95;
  if (ctx.status === 'stalled') alpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(TAU * getTheme().anim.pulseHz * (a.t || 0)));
  if (ctx.status === 'off') alpha = 0.5;
  return [
    { k: 'box', u: [u - 0.045, u + 0.045], v: [v - 0.045, v + 0.045], z: [z, z + 0.05], mat: 'dark', edge: false },
    { k: 'glow', c: [u, v, z + 0.07], r: 0.075, mat: 'status', alpha },
  ];
}

/** Бегущие светлые штрихи вдоль вала (ось u) — видно вращение. */
export function dashes(phase, z = ROD_Z[1] + 0.005, n = 2, along = 'u') {
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = frac((phase / TAU) * 0.6 + i / n) - 0.5;
    const a = Math.max(-0.5, c - 0.05);
    const b = Math.min(0.5, c + 0.05);
    if (b <= a) continue;
    out.push(along === 'u'
      ? { k: 'line', a: [a, 0, z], b: [b, 0, z], w: 2.2, mat: 'glass' }
      : { k: 'line', a: [0, a, z], b: [0, b, z], w: 2.2, mat: 'glass' });
  }
  return out;
}

/** Полотно ленты с бегущими шевронами и предметами. */
export function beltDeck(a, ctx, z0 = 0, z1 = 0.1, u0 = -0.5) {
  const out = [{ k: 'box', u: [u0, 0.5], v: [-0.3, 0.3], z: [z0, z1], mat: 'belt' }];
  for (const s of ctx.feedSides || []) {
    const sign = s === 'R' ? 1 : -1;
    out.push({ k: 'box', u: [-0.3, 0.3], v: sign > 0 ? [0.3, 0.5] : [-0.5, -0.3], z: [z0, z1], mat: 'belt' });
  }
  out.push({ k: 'line', a: [u0, -0.27, z1 + 0.002], b: [0.5, -0.27, z1 + 0.002], w: 1, mat: 'body2' });
  out.push({ k: 'line', a: [u0, 0.27, z1 + 0.002], b: [0.5, 0.27, z1 + 0.002], w: 1, mat: 'body2' });
  const len = 0.5 - u0;
  for (let i = 0; i < 3; i++) {
    const c = u0 + frac((a.belt || 0) + i / 3) * len;
    if (c - 0.08 < u0) continue;
    out.push({ k: 'line', a: [c - 0.08, -0.16, z1 + 0.004], b: [c, 0, z1 + 0.004], w: 1.4, mat: 'glass' });
    out.push({ k: 'line', a: [c, 0, z1 + 0.004], b: [c - 0.08, 0.16, z1 + 0.004], w: 1.4, mat: 'glass' });
  }
  const it = ctx.items;
  if (it && it.n > 0) {
    const pts = [];
    for (let i = 0; i < it.n; i++) pts.push([-0.5 + frac((a.belt || 0) + i / it.n), 0, z1 + 0.03]);
    out.push({ k: 'dots', pts, size: 5, mat: `item.${it.item}` });
  }
  return out;
}
