// Художник примитивов: рисует модели в изометрии (docs/STYLE.md). Владелец — TZ-A5.
// Проход 'color' — цвет; проход 'normal' — нормали граней для шейдера освещения.
import { getTheme, materialFor, shade } from './theme.js';
import { ditherPattern } from './dither.js';

const TAU = Math.PI * 2;

/**
 * Локальная система тайла: u — вперёд (угол angle от востока), v — вправо, z — вверх.
 * @param {number} x @param {number} y клетка
 * @param {number} angle рад (0 = восток, π/2 = юг)
 * @param {{scale?:number, lift?:number, du?:number, dv?:number}} [o] масштаб вокруг центра у земли, подъём, сдвиг (тряска)
 */
export function makeFrame(x, y, angle, o = {}) {
  const scale = o.scale ?? 1;
  const lift = o.lift ?? 0;
  const du = o.du ?? 0;
  const dv = o.dv ?? 0;
  const f = { x: Math.cos(angle), y: Math.sin(angle) };
  const r = { x: -f.y, y: f.x };
  const cx = x + 0.5;
  const cy = y + 0.5;
  return {
    angle, f, r, scale, lift,
    w(u, v, z) {
      const uu = (u + du) * scale;
      const vv = (v + dv) * scale;
      return { x: cx + uu * f.x + vv * r.x, y: cy + uu * f.y + vv * r.y, z: z * scale + lift };
    },
  };
}

const SIDES = {
  '+u': (F) => F.f,
  '-u': (F) => ({ x: -F.f.x, y: -F.f.y }),
  '+v': (F) => F.r,
  '-v': (F) => ({ x: -F.r.x, y: -F.r.y }),
};

/** Боковые грани бруска, обращённые к зрителю (зритель смотрит с +x +y). */
export function visibleSides(frame) {
  return Object.keys(SIDES).filter((s) => {
    const n = SIDES[s](frame);
    return n.x + n.y > 1e-6;
  });
}

/** Нормаль → цвет для буфера нормалей (n·0.5 + 0.5). */
export function normalColor(nx, ny, nz) {
  const c = (v) => Math.round((v * 0.5 + 0.5) * 255);
  return `rgb(${c(nx)},${c(ny)},${c(nz)})`;
}

const UP = normalColor(0, 0, 1);

function S(view, p) {
  return view.toScreen(p.x, p.y, p.z);
}

function path(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
  ctx.closePath();
}

/** Яркость боковой грани по её нормали: +y → faceShade.left, +x → faceShade.right. */
function sideShade(theme, n) {
  const L = theme.faceShade.left;
  const R = theme.faceShade.right;
  const s = Math.abs(n.x) + Math.abs(n.y) || 1;
  return (L + R) / 2 + ((L - R) / 2) * ((n.y - n.x) / s);
}

function drawBox(ctx, view, F, p, mat, o, theme) {
  const [u0, u1] = p.u;
  const [v0, v1] = p.v;
  const [z0, z1] = p.z;
  const corner = { '+u': [[u1, v0], [u1, v1]], '-u': [[u0, v1], [u0, v0]], '+v': [[u1, v1], [u0, v1]], '-v': [[u0, v0], [u1, v0]] };
  for (const side of visibleSides(F)) {
    const [[a1, b1], [a2, b2]] = corner[side];
    path(ctx, [S(view, F.w(a1, b1, z0)), S(view, F.w(a2, b2, z0)), S(view, F.w(a2, b2, z1)), S(view, F.w(a1, b1, z1))]);
    const n = SIDES[side](F);
    if (o.pass === 'normal') ctx.fillStyle = normalColor(n.x, n.y, 0);
    else ctx.fillStyle = o.flat ? mat.base : mat.left && side === '+v' ? mat.left : shade(mat.base, sideShade(theme, n));
    ctx.fill();
  }
  const top = [S(view, F.w(u0, v0, z1)), S(view, F.w(u1, v0, z1)), S(view, F.w(u1, v1, z1)), S(view, F.w(u0, v1, z1))];
  path(ctx, top);
  ctx.fillStyle = o.pass === 'normal' ? UP : mat.base;
  ctx.fill();
  if (o.pass !== 'normal' && theme.stroke.edge && p.edge !== false) {
    ctx.strokeStyle = theme.stroke.edge;
    ctx.lineWidth = Math.max(0.6, theme.stroke.edgeWidth * view.scale * 0.8);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/** Функция плоскости диска: (a, b) → экранная точка. */
function diskPlane(view, F, p) {
  const c = F.w(p.c[0], p.c[1], p.c[2]);
  const s = F.scale;
  let A;
  let B;
  let n;
  if (p.plane === 'u') { A = { x: F.r.x, y: F.r.y, z: 0 }; B = { x: 0, y: 0, z: 2 }; n = { x: F.f.x, y: F.f.y, z: 0 }; }
  else if (p.plane === 'v') { A = { x: F.f.x, y: F.f.y, z: 0 }; B = { x: 0, y: 0, z: 2 }; n = { x: F.r.x, y: F.r.y, z: 0 }; }
  else { A = { x: F.f.x, y: F.f.y, z: 0 }; B = { x: F.r.x, y: F.r.y, z: 0 }; n = { x: 0, y: 0, z: 1 }; }
  if (n.x + n.y < 0) n = { x: -n.x, y: -n.y, z: n.z };
  const P = (a, b) => view.toScreen(c.x + (a * A.x + b * B.x) * s, c.y + (a * A.y + b * B.y) * s, c.z + (a * A.z + b * B.z) * s);
  return { P, n };
}

function circle(P, r, n = 28, rot = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = rot + (i / n) * TAU;
    pts.push(P(Math.cos(t) * r, Math.sin(t) * r));
  }
  return pts;
}

function drawDisk(ctx, view, F, p, mat, o) {
  const { P, n } = diskPlane(view, F, p);
  const fill = o.pass === 'normal' ? normalColor(n.x, n.y, n.z) : mat.base;
  const phase = p.phase || 0;
  if (p.teeth) {
    const pts = [];
    const m = p.teeth * 2;
    for (let i = 0; i < m; i++) {
      const a0 = phase + (i / m) * TAU;
      const rr = i % 2 === 0 ? p.r : p.r * 0.8;
      pts.push(P(Math.cos(a0) * rr, Math.sin(a0) * rr));
      pts.push(P(Math.cos(a0 + TAU / m) * rr, Math.sin(a0 + TAU / m) * rr));
    }
    path(ctx, pts);
    ctx.fillStyle = fill;
    ctx.fill();
  } else if (p.ring) {
    path(ctx, circle(P, p.r));
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(1, p.ring * view.scale);
    ctx.stroke();
  } else {
    path(ctx, circle(P, p.r));
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (p.spokes) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(1, (p.spokeW || 1.4) * view.scale);
    ctx.lineCap = 'round';
    for (let i = 0; i < p.spokes; i++) {
      const a = phase + (i / p.spokes) * TAU;
      const q = P(Math.cos(a) * p.r, Math.sin(a) * p.r);
      const c0 = P(0, 0);
      ctx.beginPath();
      ctx.moveTo(c0.sx, c0.sy);
      ctx.lineTo(q.sx, q.sy);
      ctx.stroke();
    }
  }
  if (p.paddles) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = Math.max(1.5, 3.5 * view.scale);
    for (let i = 0; i < p.paddles; i++) {
      const a = phase + (i / p.paddles) * TAU;
      const q0 = P(Math.cos(a) * p.r * 0.8, Math.sin(a) * p.r * 0.8);
      const q1 = P(Math.cos(a) * p.r * 1.12, Math.sin(a) * p.r * 1.12);
      ctx.beginPath();
      ctx.moveTo(q0.sx, q0.sy);
      ctx.lineTo(q1.sx, q1.sy);
      ctx.stroke();
    }
  }
  if (p.hub) {
    path(ctx, circle(P, p.hub, 14));
    ctx.fillStyle = o.pass === 'normal' ? fill : p.hubMat ? materialFor(p.hubMat, o).base : '#2b2d31';
    ctx.fill();
  }
}

function drawLine(ctx, view, F, p, mat, o) {
  const a = S(view, F.w(...p.a));
  const b = S(view, F.w(...p.b));
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.strokeStyle = o.pass === 'normal' ? UP : mat.base;
  ctx.lineWidth = Math.max(1, (p.w ?? getTheme().stroke.line) * view.scale);
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawEllipse(ctx, view, F, p, mat, o) {
  const { P } = diskPlane(view, F, { ...p, plane: 'h' });
  path(ctx, circle(P, p.r, 20));
  ctx.fillStyle = o.pass === 'normal' ? UP : mat.base;
  ctx.fill();
}

function drawGlow(ctx, view, F, p, mat, o) {
  if (o.pass === 'normal') return;
  const c = S(view, F.w(...p.c));
  const r = Math.max(2, p.r * 64 * view.scale * F.scale);
  const g = { sx: c.sx, sy: c.sy, r, color: mat.base, alpha: p.alpha ?? 1 };
  if (o.glows) o.glows.push(g);
  else paintGlow(ctx, g);
}

/** Мягкое радиальное свечение (вызывается и отложенно — поверх освещения). */
export function paintGlow(ctx, g) {
  const grad = ctx.createRadialGradient(g.sx, g.sy, 0, g.sx, g.sy, g.r);
  grad.addColorStop(0, g.color);
  grad.addColorStop(0.35, g.color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = g.alpha;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(g.sx, g.sy, g.r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawDots(ctx, view, F, p, mat, o) {
  const s = Math.max(2, (p.size || 4) * view.scale);
  ctx.fillStyle = o.pass === 'normal' ? UP : mat.base;
  for (const q of p.pts) {
    const c = S(view, F.w(...q));
    ctx.fillRect(c.sx - s / 2, c.sy - s / 2, s, s);
  }
}

// ── Примитивы «Оп-арта» (TZ-A7 §2.1): капсулы, диски, кольца, дуги, линии, точки, пластины ──
// Толщины в долях клетки; TU — пикселей на 1 клетку вдоль оси (изометрия 2:1).
const TU = 36;

/** Выпуклая оболочка экранных точек (монотонная цепь Эндрю). */
export function hull(pts) {
  const p = [...pts].sort((a, b) => a.sx - b.sx || a.sy - b.sy);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a.sx - o.sx) * (b.sy - o.sy) - (a.sy - o.sy) * (b.sx - o.sx);
  const lo = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  const up = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  up.pop();
  lo.pop();
  return lo.concat(up);
}

/** Заливка материала с учётом дизеринга: растворение (o.fade), переход ступени (mix), нагрев (load.heat). */
function fillOf(ctx, mat, o, theme) {
  if (o.fade != null && o.fade < 0.97) return ditherPattern(ctx, o.fade * 16, null, mat.base);
  const heat = o.load && o.load.heat > 0.05 && theme.accent ? o.load.heat : 0;
  if (heat) {
    const shimmer = Math.sin((o.t || 0) * 9) > 0 ? 1 : 0;
    return ditherPattern(ctx, Math.min(16, heat * 14 + shimmer), mat.base, theme.accent);
  }
  if (mat.mix) return ditherPattern(ctx, mat.mix * 16, mat.base, mat.base2);
  return mat.base;
}

/** Цвет «боковой» ступени: на ступень темнее для 'e…', иначе затемнение. */
function sideMat(p, o, theme) {
  const name = p.mat || 'body';
  if (theme.energy && name[0] === 'e' && (name.length === 1 || name[1] === '+' || name[1] === '-')) {
    const off = name.length > 1 ? Number(name.slice(1)) : 0;
    return materialFor(`e${off - 1 >= 0 ? '+' : ''}${off - 1}`, o, theme);
  }
  const m = materialFor(name, o, theme);
  return { base: shade(m.base, 0.62) };
}

const px = (view, F, w) => Math.max(1, w * TU * view.scale * F.scale);

/** Светлая окантовка силуэта (тема stroke.outline): деталь не сливается с полем. */
function outlineOf(theme, o) {
  const ol = theme.stroke && theme.stroke.outline;
  if (!ol || o.pass === 'normal' || (o.fade != null && o.fade < 0.97)) return null;
  if (o.lod >= 1) return null; // TZ-A9: на мелком зуме и «Среднем» качестве окантовка — субпиксельная, не рисуем
  return ol;
}

/** Обвести текущий путь окантовкой (до заливки, чтобы она легла снаружи). */
function strokeOutline(ctx, view, ol) {
  ctx.strokeStyle = ol.color;
  ctx.lineWidth = Math.max(1, ol.w * 2 * view.scale);
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/**
 * Три ступени тела (TZ-A11): тёмная форма → ступень E0 → ступень по энергии (E1…E3) — как
 * сложенные со сдвигом капсулы постера 1. Только для тёмных «фигур» оп-арта, не для значков.
 */
function litSteps(mat, o, theme) {
  if (!theme.figure || o.icon || o.pass === 'normal' || mat.base !== theme.figure[2]) return null;
  if (o.fade != null && o.fade < 0.97) return null;
  const E = theme.energy;
  const st = o.dim ? 0 : o.step || 0;
  return [E[0], E[Math.max(1, Math.min(3, Math.round(st) - 2))]];
}

function capsule(ctx, view, F, p, mat, o, theme) {
  if (o.pass === 'normal') return;
  const w = px(view, F, p.w ?? theme.stroke.main ?? 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const ol = w >= 3 ? outlineOf(theme, o) : null;
  if (ol) {
    // окантовка: тот же контур, толще на 2 линии окантовки, светлым
    const a0 = S(view, F.w(p.a[0], p.a[1], p.a[2] - (p.h || 0)));
    const b0 = S(view, F.w(p.b[0], p.b[1], p.b[2] - (p.h || 0)));
    const a1 = S(view, F.w(...p.a));
    const b1 = S(view, F.w(...p.b));
    path(ctx, p.h ? [a0, b0, b1, a1] : [a1, b1]);
    ctx.strokeStyle = ol.color;
    ctx.lineWidth = w + Math.max(2, ol.w * 2 * view.scale);
    ctx.stroke();
  }
  if (p.h) {
    const a0 = S(view, F.w(p.a[0], p.a[1], p.a[2] - p.h));
    const b0 = S(view, F.w(p.b[0], p.b[1], p.b[2] - p.h));
    const a1 = S(view, F.w(...p.a));
    const b1 = S(view, F.w(...p.b));
    path(ctx, [a0, b0, b1, a1]);
    const side = fillOf(ctx, sideMat(p, o, theme), o, theme);
    ctx.fillStyle = side;
    ctx.strokeStyle = side;
    ctx.lineWidth = w;
    ctx.fill();
    ctx.stroke();
  }
  const a = S(view, F.w(...p.a));
  const b = S(view, F.w(...p.b));
  ctx.beginPath();
  ctx.moveTo(a.sx, a.sy);
  ctx.lineTo(b.sx, b.sy);
  ctx.strokeStyle = fillOf(ctx, mat, o, theme);
  ctx.lineWidth = w;
  ctx.stroke();
  const lit = w >= 4 && !(o.lod >= 2) ? litSteps(mat, o, theme) : null;
  if (lit) {
    ctx.strokeStyle = lit[0];
    ctx.lineWidth = w * 0.6;
    ctx.stroke();
    ctx.strokeStyle = lit[1];
    ctx.lineWidth = w * 0.26;
    ctx.stroke();
  }
  // скручивание (хук нагрузки B8): косые волосяные штрихи, наклон ∝ twist
  const tw = o.load && o.load.twist;
  if (tw && p.stripes !== false) {
    const n = 5;
    const k = Math.max(-0.45, Math.min(0.45, tw * 0.25));
    ctx.strokeStyle = theme.energy ? theme.energy[6] : '#fff';
    ctx.lineWidth = Math.max(1, (theme.stroke.hair || 0.03) * TU * view.scale);
    for (let i = 1; i < n; i++) {
      const f = i / n;
      const c = [p.a[0] + (p.b[0] - p.a[0]) * f, p.a[1] + (p.b[1] - p.a[1]) * f, p.a[2] + (p.b[2] - p.a[2]) * f];
      const half = (p.w ?? 0.14) * 0.45;
      const q0 = S(view, F.w(c[0] - k * 0.1, c[1], c[2] + half));
      const q1 = S(view, F.w(c[0] + k * 0.1, c[1], c[2] - half));
      ctx.beginPath();
      ctx.moveTo(q0.sx, q0.sy);
      ctx.lineTo(q1.sx, q1.sy);
      ctx.stroke();
    }
  }
}

/** Базис плоскости: центр c, оси A, B (мир) и нормаль n к зрителю. */
function planeBasis(F, p) {
  const c = F.w(p.c[0], p.c[1], p.c[2]);
  const s = F.scale;
  let A;
  let B;
  let n;
  if (p.plane === 'u') { A = { x: F.r.x, y: F.r.y, z: 0 }; B = { x: 0, y: 0, z: 2 }; n = { x: F.f.x, y: F.f.y, z: 0 }; }
  else if (p.plane === 'v') { A = { x: F.f.x, y: F.f.y, z: 0 }; B = { x: 0, y: 0, z: 2 }; n = { x: F.r.x, y: F.r.y, z: 0 }; }
  else { A = { x: F.f.x, y: F.f.y, z: 0 }; B = { x: F.r.x, y: F.r.y, z: 0 }; n = { x: 0, y: 0, z: 1 }; }
  if (n.x + n.y < 0) n = { x: -n.x, y: -n.y, z: n.z };
  return { c, A, B, n, s };
}

function ellipsePts(view, pb, r, off = 0, m = 32, a0 = 0, a1 = TAU) {
  const { c, A, B, n, s } = pb;
  const pts = [];
  for (let i = 0; i <= m; i++) {
    const t = a0 + ((a1 - a0) * i) / m;
    const a = Math.cos(t) * r;
    const b = Math.sin(t) * r;
    pts.push(view.toScreen(
      c.x + (a * A.x + b * B.x) * s + n.x * off * s,
      c.y + (a * A.y + b * B.y) * s + n.y * off * s,
      c.z + (a * A.z + b * B.z) * s + n.z * off * s * 2,
    ));
  }
  return pts;
}

function disc(ctx, view, F, p, mat, o, theme) {
  if (o.pass === 'normal') return;
  const pb = planeBasis(F, p);
  const ol = outlineOf(theme, o);
  if (p.h) {
    const back = ellipsePts(view, pb, p.r, -p.h, 24);
    const front = ellipsePts(view, pb, p.r, 0, 24);
    path(ctx, hull(back.concat(front)));
    if (ol) strokeOutline(ctx, view, ol);
    ctx.fillStyle = fillOf(ctx, sideMat(p, o, theme), o, theme);
    ctx.fill();
  } else if (ol) {
    path(ctx, ellipsePts(view, pb, p.r, 0, o.lod >= 1 ? 16 : 32));
    strokeOutline(ctx, view, ol);
  }
  path(ctx, ellipsePts(view, pb, p.r, 0, o.lod >= 1 ? 16 : 32));
  ctx.fillStyle = fillOf(ctx, mat, o, theme);
  ctx.fill();
  // концентрические ступени (постер 2): r·0,66 и r·0,33
  const lit = p.r * TU * view.scale * F.scale >= 5 && !(o.lod >= 2) ? litSteps(mat, o, theme) : null;
  if (lit) {
    path(ctx, ellipsePts(view, pb, p.r * 0.66, 0, o.lod >= 1 ? 14 : 28));
    ctx.fillStyle = lit[0];
    ctx.fill();
    path(ctx, ellipsePts(view, pb, p.r * 0.33, 0, 16));
    ctx.fillStyle = lit[1];
    ctx.fill();
  }
}

function ring(ctx, view, F, p, mat, o, theme) {
  if (o.pass === 'normal') return;
  const pb = planeBasis(F, p);
  const col = fillOf(ctx, mat, o, theme);
  path(ctx, ellipsePts(view, pb, p.r, 0, o.lod >= 1 ? 18 : 36));
  ctx.strokeStyle = col;
  ctx.lineWidth = px(view, F, p.w ?? theme.stroke.hair ?? 0.03);
  ctx.stroke();
  if (p.ticks && !(o.lod >= 1)) {
    // риски по окружности — видно вращение (третичная деталь)
    ctx.lineCap = 'round';
    const ph = p.phase || 0;
    for (let i = 0; i < p.ticks; i++) {
      const t = ph + (i / p.ticks) * TAU;
      const q0 = ellipsePts(view, pb, p.r * 0.86, 0, 1, t, t)[0];
      const q1 = ellipsePts(view, pb, p.r, 0, 1, t, t)[0];
      ctx.beginPath();
      ctx.moveTo(q0.sx, q0.sy);
      ctx.lineTo(q1.sx, q1.sy);
      ctx.stroke();
    }
  }
}

function arc(ctx, view, F, p, mat, o, theme) {
  if (o.pass === 'normal') return;
  const pb = planeBasis(F, { ...p, plane: p.plane || 'h' });
  const pts = ellipsePts(view, pb, p.r, 0, 20, p.a0, p.a1);
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = fillOf(ctx, mat, o, theme);
  ctx.lineWidth = px(view, F, p.w ?? theme.stroke.main ?? 0.14);
  ctx.stroke();
}

function line(ctx, view, F, p, mat, o, theme) {
  if (o.pass === 'normal') return;
  const pts = p.pts.map((q) => S(view, F.w(q[0], q[1], q[2])));
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  if (p.smooth !== false && pts.length > 2) {
    // плавная линия: квадратичные кривые через середины отрезков
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].sx + pts[i + 1].sx) / 2;
      const my = (pts[i].sy + pts[i + 1].sy) / 2;
      ctx.quadraticCurveTo(pts[i].sx, pts[i].sy, mx, my);
    }
    const l = pts[pts.length - 1];
    ctx.lineTo(l.sx, l.sy);
  } else {
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = fillOf(ctx, mat, o, theme);
  ctx.lineWidth = px(view, F, p.w ?? theme.stroke.hair ?? 0.03);
  ctx.stroke();
}

function dot(ctx, view, F, p, mat, o, theme) {
  if (o.pass === 'normal') return;
  if (o.lod >= 2) return; // «Низкое»: точки-заклёпки не рисуем
  const c = S(view, F.w(...p.c));
  const r = Math.max(1.2, p.r * TU * view.scale * F.scale);
  ctx.beginPath();
  ctx.arc(c.sx, c.sy, r, 0, TAU);
  ctx.fillStyle = fillOf(ctx, mat, o, theme);
  ctx.fill();
}

function roundRect(u0, u1, v0, v1, r, z, seg = 4) {
  const rr = Math.min(r, (u1 - u0) / 2, (v1 - v0) / 2);
  const out = [];
  const corners = [[u1 - rr, v1 - rr, 0], [u0 + rr, v1 - rr, Math.PI / 2], [u0 + rr, v0 + rr, Math.PI], [u1 - rr, v0 + rr, 1.5 * Math.PI]];
  for (const [cu, cv, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const t = a0 + (i / seg) * (Math.PI / 2);
      out.push([cu + Math.cos(t) * rr, cv + Math.sin(t) * rr, z]);
    }
  }
  return out;
}

function slab(ctx, view, F, p, mat, o, theme) {
  if (o.pass === 'normal') return;
  const [u0, u1] = p.u;
  const [v0, v1] = p.v;
  const [z0, z1] = p.z;
  const r = p.r ?? 0.1;
  const top = roundRect(u0, u1, v0, v1, r, z1).map((q) => S(view, F.w(...q)));
  if (z1 - z0 > 1e-3) {
    const bot = roundRect(u0, u1, v0, v1, r, z0).map((q) => S(view, F.w(...q)));
    path(ctx, hull(bot.concat(top)));
    const ol = outlineOf(theme, o);
    if (ol) strokeOutline(ctx, view, ol);
    ctx.fillStyle = fillOf(ctx, sideMat(p, o, theme), o, theme);
    ctx.fill();
  }
  path(ctx, top);
  ctx.fillStyle = fillOf(ctx, mat, o, theme);
  ctx.fill();
  if (p.outline) {
    ctx.strokeStyle = fillOf(ctx, materialFor(p.outline === true ? 'e+1' : p.outline, o, theme), o, theme);
    ctx.lineWidth = px(view, F, theme.stroke.hair ?? 0.03);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/** Трещина (хук нагрузки B8): волосяной зигзаг акцентом по центру модели. */
function crack(ctx, view, F, amount, theme) {
  const n = 5;
  const len = 0.15 + 0.5 * Math.min(1, amount);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = -len / 2 + (len * i) / n;
    const v = (i % 2 ? 1 : -1) * 0.05;
    const q = S(view, F.w(u, v, 0.32));
    if (i === 0) ctx.moveTo(q.sx, q.sy);
    else ctx.lineTo(q.sx, q.sy);
  }
  ctx.strokeStyle = theme.accent || theme.status.stalled;
  ctx.lineWidth = Math.max(1, 1.4 * view.scale);
  ctx.lineJoin = 'miter';
  ctx.stroke();
}

const DRAW = {
  box: drawBox, disk: drawDisk, line: drawLine, ellipse: drawEllipse, glow: drawGlow, dots: drawDots,
  capsule, disc, ring, arc, path: line, dot, slab,
};

/**
 * Рисует список примитивов модели.
 * @param {object} o { pass: 'color'|'normal', flat, dim, category, status, glows?: [] — отложить свечения,
 *   step?: ступень энергии 0…6 (дробная — переход дизерингом), fade?: 0…1 растворение,
 *   load?: { twist, heat, vib, crack, broken } — хуки нагрузки TZ-B8, t?: время для мерцания }
 */
export function drawPrims(ctx, view, frame, prims, o = {}) {
  const theme = getTheme();
  const L = o.load;
  // хук нагрузки B8 «сломано»: деталь растворяется до 30 % и гаснет до ступени E0
  const opt = L && L.broken ? { ...o, fade: Math.min(o.fade ?? 1, 0.3), dim: true } : o;
  for (const p of prims) {
    const fn = DRAW[p.k];
    if (!fn) continue;
    fn(ctx, view, frame, p, materialFor(p.mat || 'body', opt, theme), opt, theme);
  }
  if (L && L.crack > 0 && opt.pass !== 'normal') crack(ctx, view, frame, L.crack, theme);
}
