// Примитивы моделей → экземпляры единичных 3D-фигур (TZ-A12). Чистая математика, без three.js.
//
// Мир 3D — в клетках: X = x, Y = y, Z = wz / 2 (высота модели в полуклетках, см. painter: вертикальная
// ось плоскостей u/v — «z: 2»). Камера смотрит вдоль (−1, −1, −1) — изометрия совпадает с iso.toScreen.
//
// Фигуры (единичные, их строит scene3d):
//   'cyl'      — цилиндр r = 1, высота 1 вдоль оси Y, центр в нуле;
//   'sph'      — сфера r = 1;
//   'box'      — куб 1×1×1, центр в нуле;
//   'tor:<i>'  — тор R = 1, трубка TORUS_RATIOS[i], в плоскости XY.
// sink.add(shape, cls, m, color): m — матрица 4×4 по столбцам (Float32Array(16), её можно переиспользовать
// сразу после вызова), cls — 'body' (тёмное тело, физический материал) или 'glow' (искра, без освещения).

export const TORUS_RATIOS = [0.025, 0.04, 0.06, 0.09, 0.13, 0.19, 0.28];
const TAU = Math.PI * 2;
const M = new Float32Array(16);

/** Корзина тора по отношению трубки к радиусу. */
export function torusBucket(ratio) {
  let best = 0;
  for (let i = 1; i < TORUS_RATIOS.length; i++) {
    if (Math.abs(Math.log(TORUS_RATIOS[i] / ratio)) < Math.abs(Math.log(TORUS_RATIOS[best] / ratio))) best = i;
  }
  return best;
}

/** Точка кадра детали → мир 3D. */
export function w3(F, u, v, z) {
  const p = F.w(u, v, z);
  return [p.x, p.y, p.z * 0.5];
}

function setCols(X, Y, Z, T) {
  M[0] = X[0]; M[1] = X[1]; M[2] = X[2]; M[3] = 0;
  M[4] = Y[0]; M[5] = Y[1]; M[6] = Y[2]; M[7] = 0;
  M[8] = Z[0]; M[9] = Z[1]; M[10] = Z[2]; M[11] = 0;
  M[12] = T[0]; M[13] = T[1]; M[14] = T[2]; M[15] = 1;
  return M;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Два единичных вектора, перпендикулярных оси d (единичной). */
function perp(d) {
  const t = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const x = norm(cross(t, d));
  return [x, cross(d, x)];
}

/** Цилиндр радиуса r от точки P до Q. */
export function cylinder(sink, P, Q, r, cls, color) {
  const d = sub(Q, P);
  const L = len(d);
  if (L < 1e-5 || r <= 0) return;
  const Y = mul(d, 1 / L);
  const [X] = perp(Y);
  const Z = cross(X, Y); // правая тройка: иначе экземпляр зеркален, и three.js отсекает не те грани
  sink.add('cyl', cls, setCols(mul(X, r), d, mul(Z, r), [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2, (P[2] + Q[2]) / 2]), color);
}

export function sphere(sink, C, r, cls, color) {
  if (r <= 0) return;
  sink.add('sph', cls, setCols([r, 0, 0], [0, r, 0], [0, 0, r], C), color);
}

/** Брусок с осями A (длина a), B (длина b), вверх (высота h), центр C. */
function box(sink, C, A, a, B, b, h, cls, color) {
  sink.add('box', cls, setCols(mul(A, a), mul(B, b), [0, 0, h], C), color);
}

/** Плоскость примитива в мире: оси A, B (единичные) и нормаль N к зрителю. */
export function planeAxes(F, plane) {
  const f = [F.f.x, F.f.y, 0];
  const r = [F.r.x, F.r.y, 0];
  const up = [0, 0, 1];
  let A;
  let B;
  let N;
  if (plane === 'u') { A = r; B = up; N = f; }
  else if (plane === 'v') { A = f; B = up; N = r; }
  else { A = f; B = r; N = up; }
  if (N[0] + N[1] < 0) N = mul(N, -1);
  return { A, B, N };
}

function polyline(sink, pts, rad, cls, color, caps = true) {
  for (let i = 0; i < pts.length - 1; i++) cylinder(sink, pts[i], pts[i + 1], rad, cls, color);
  if (!caps) return;
  for (const p of pts) sphere(sink, p, rad, cls, color);
}

function capsule(sink, F, p, cls, side, color, sideColor) {
  const s = F.scale;
  const rad = ((p.w ?? 0.14) / 2) * s;
  const A = w3(F, ...p.a);
  const B = w3(F, ...p.b);
  polyline(sink, [A, B], rad, cls, color);
  if (p.h) {
    // «таблетка» с высотой: стенка вниз на h (единицы z модели) — брусок и два вертикальных цилиндра
    const dz = (p.h / 2) * s;
    const A0 = [A[0], A[1], A[2] - dz];
    const B0 = [B[0], B[1], B[2] - dz];
    cylinder(sink, A0, A, rad, side, sideColor);
    cylinder(sink, B0, B, rad, side, sideColor);
    const d = sub(B, A);
    const L = Math.hypot(d[0], d[1]);
    if (L > 1e-5) {
      const ax = [d[0] / L, d[1] / L, 0];
      box(sink, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, A[2] - dz / 2], ax, L, [-ax[1], ax[0], 0], rad * 2, dz, side, sideColor);
    }
  }
}

function disc(sink, F, p, cls, side, color, sideColor) {
  const s = F.scale;
  const { N } = planeAxes(F, p.plane);
  const C = w3(F, ...p.c);
  const r = p.r * s;
  let h = Math.max(0.012, (p.h || 0) * s);
  let Q = C;
  let P = sub(C, mul(N, h));
  if (P[2] < 0 && N[2] > 0.5) { // не уходить под пол
    P = [P[0], P[1], 0];
    h = C[2];
  }
  if (h < 0.004) return;
  // торец — цвет материала, бок — на ступень темнее: тонкий диск сверху + тело
  if ((p.h || 0) > 0.02) {
    const top = sub(C, mul(N, 0.008));
    cylinder(sink, P, top, r, side, sideColor);
    cylinder(sink, top, Q, r, cls, color);
  } else cylinder(sink, P, Q, r, cls, color);
}

function ring(sink, F, p, cls, color, lod) {
  const s = F.scale;
  const { A, B, N } = planeAxes(F, p.plane);
  const C = w3(F, ...p.c);
  const R = p.r * s;
  const tube = ((p.w ?? 0.03) / 2) * s;
  if (R <= 0) return;
  const i = torusBucket(tube / R);
  // правая тройка (A, B, N): у зеркальной матрицы three.js рисует изнанку
  const right = cross(A, B)[0] * N[0] + cross(A, B)[1] * N[1] + cross(A, B)[2] * N[2] > 0;
  sink.add(`tor:${i}`, cls, setCols(mul(right ? A : B, R), mul(right ? B : A, R), mul(N, R), C), color);
  if (p.ticks && !(lod >= 1)) {
    const ph = p.phase || 0;
    for (let k = 0; k < p.ticks; k++) {
      const t = ph + (k / p.ticks) * TAU;
      const dir = [A[0] * Math.cos(t) + B[0] * Math.sin(t), A[1] * Math.cos(t) + B[1] * Math.sin(t), A[2] * Math.cos(t) + B[2] * Math.sin(t)];
      cylinder(sink, [C[0] + dir[0] * R * 0.84, C[1] + dir[1] * R * 0.84, C[2] + dir[2] * R * 0.84], [C[0] + dir[0] * R, C[1] + dir[1] * R, C[2] + dir[2] * R], tube * 0.9, cls, color);
    }
  }
}

function arc(sink, F, p, cls, color) {
  const s = F.scale;
  const { A, B } = planeAxes(F, p.plane || 'h');
  const C = w3(F, ...p.c);
  const n = 12;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = p.a0 + ((p.a1 - p.a0) * i) / n;
    const a = Math.cos(t) * p.r * s;
    const b = Math.sin(t) * p.r * s;
    pts.push([C[0] + A[0] * a + B[0] * b, C[1] + A[1] * a + B[1] * b, C[2] + A[2] * a + B[2] * b]);
  }
  polyline(sink, pts, ((p.w ?? 0.14) / 2) * s, cls, color);
}

function slab(sink, F, p, cls, side, color, sideColor, edgeColor) {
  const s = F.scale;
  const [u0, u1] = p.u;
  const [v0, v1] = p.v;
  const [z0, z1] = p.z;
  const r = Math.min(p.r ?? 0.1, (u1 - u0) / 2, (v1 - v0) / 2);
  const zb = (z0 * s) / 2 + (F.lift || 0) / 2;
  const h = Math.max(0.01, ((z1 - z0) * s) / 2);
  const cu = (u0 + u1) / 2;
  const cv = (v0 + v1) / 2;
  const C = w3(F, cu, cv, 0);
  const f = [F.f.x, F.f.y, 0];
  const rr = [F.r.x, F.r.y, 0];
  const zc = C[2] - (F.lift || 0) / 2 + zb + h / 2;
  const top = (u1 - u0) * s;
  const wid = (v1 - v0) * s;
  // скруглённый прямоугольник: два бруска крестом + четыре цилиндра по углам
  box(sink, [C[0], C[1], zc], f, top - 2 * r * s, rr, wid, h, side, sideColor);
  if (r > 0.005) {
    box(sink, [C[0], C[1], zc], f, top, rr, wid - 2 * r * s, h, side, sideColor);
    for (const [du, dv] of [[u0 + r, v0 + r], [u1 - r, v0 + r], [u1 - r, v1 - r], [u0 + r, v1 - r]]) {
      const q = w3(F, du, dv, 0);
      cylinder(sink, [q[0], q[1], zc - h / 2], [q[0], q[1], zc + h / 2], r * s, side, sideColor);
    }
  }
  // тонкая крышка цвета материала
  const lid = Math.min(0.012, h * 0.3);
  box(sink, [C[0], C[1], zc + h / 2 + lid / 2], f, top - 2 * r * s, rr, wid, lid, cls, color);
  if (r > 0.005) box(sink, [C[0], C[1], zc + h / 2 + lid / 2], f, top, rr, wid - 2 * r * s, lid, cls, color);
  if (edgeColor) {
    // волосяная кромка крышки — светящаяся линия по периметру
    const pts = [];
    const seg = 3;
    const corners = [[u1 - r, v1 - r, 0], [u0 + r, v1 - r, Math.PI / 2], [u0 + r, v0 + r, Math.PI], [u1 - r, v0 + r, 1.5 * Math.PI]];
    for (const [cu2, cv2, a0] of corners) {
      for (let i = 0; i <= seg; i++) {
        const t = a0 + (i / seg) * (Math.PI / 2);
        const q = w3(F, cu2 + Math.cos(t) * r, cv2 + Math.sin(t) * r, 0);
        pts.push([q[0], q[1], zc + h / 2 + lid]);
      }
    }
    pts.push(pts[0]);
    polyline(sink, pts, 0.012 * s, 'glow', edgeColor, false);
  }
}

/**
 * Разложить примитивы детали в экземпляры.
 * @param mat (name) → { color: '#rrggbb', cls: 'body'|'glow', side: { color, cls } }
 */
export function primsToInstances(sink, F, prims, mat, o = {}) {
  for (const p of prims) {
    const m = mat(p.mat || 'body');
    if (!m) continue;
    switch (p.k) {
      case 'capsule': capsule(sink, F, p, m.cls, m.side.cls, m.color, m.side.color); break;
      case 'disc': disc(sink, F, p, m.cls, m.side.cls, m.color, m.side.color); break;
      case 'ring': ring(sink, F, p, m.cls, m.color, o.lod); break;
      case 'dot': if (!(o.lod >= 2)) sphere(sink, w3(F, ...p.c), p.r * F.scale, m.cls, m.color); break;
      case 'path': polyline(sink, p.pts.map((q) => w3(F, q[0], q[1], q[2])), ((p.w ?? 0.03) / 2) * F.scale, m.cls, m.color); break;
      case 'arc': arc(sink, F, p, m.cls, m.color); break;
      case 'slab': {
        const e = p.outline ? mat(p.outline === true ? 'e+1' : p.outline) : null;
        slab(sink, F, p, m.cls, m.side.cls, m.color, m.side.color, e && e.color);
        break;
      }
      default: break;
    }
  }
}
