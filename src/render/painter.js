// Художник примитивов: рисует модели в изометрии (docs/STYLE.md). Владелец — TZ-A5.
// Проход 'color' — цвет; проход 'normal' — нормали граней для шейдера освещения.
import { getTheme, materialFor, shade } from './theme.js';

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

const DRAW = { box: drawBox, disk: drawDisk, line: drawLine, ellipse: drawEllipse, glow: drawGlow, dots: drawDots };

/**
 * Рисует список примитивов модели.
 * @param {object} o { pass: 'color'|'normal', flat, dim, category, status, glows?: [] — отложить свечения }
 */
export function drawPrims(ctx, view, frame, prims, o = {}) {
  const theme = getTheme();
  for (const p of prims) {
    const fn = DRAW[p.k];
    if (!fn) continue;
    fn(ctx, view, frame, p, materialFor(p.mat || 'body', o, theme), o, theme);
  }
}
