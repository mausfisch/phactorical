// Фон меню в духе постера PHASE (TZ-A11): тонкая лавандовая графика на чёрном.
// Горизонтальные линии тока обтекают шестерни и планету — это настоящее потенциальное обтекание
// цилиндров: ψ = y − Σ R²·(y − yᵢ)/rᵢ². Линии строятся один раз (марширующие квадраты по сетке ψ)
// и кэшируются; по ним медленно идёт переливчатая полоса в три ступени.

/** Функция тока обтекания набора цилиндров {x, y, R}; внутри цилиндра — NaN. */
export function streamFn(x, y, cyl) {
  let psi = y;
  for (const c of cyl) {
    const dx = x - c.x;
    const dy = y - c.y;
    const r2 = dx * dx + dy * dy;
    if (r2 < c.R * c.R) return NaN;
    psi -= (c.R * c.R * dy) / r2;
  }
  return psi;
}

/**
 * Отрезки изолиний ψ = c, c ∈ {c0, c0 + dc, …} на прямоугольнике W×H (шаг сетки step px).
 * Возвращает массив [x1, y1, x2, y2, …] — плоский, чтобы не плодить объекты.
 */
export function streamSegments(W, H, cyl, { step = 4, dc = 10, c0 = -40 } = {}) {
  const nx = Math.ceil(W / step) + 1;
  const ny = Math.ceil(H / step) + 1;
  const v = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = streamFn(i * step, j * step, cyl);
  const out = [];
  const lerp = (a, b, va, vb, L) => a + ((L - va) / (vb - va)) * (b - a);
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = v[j * nx + i];
      const b = v[j * nx + i + 1];
      const c = v[(j + 1) * nx + i + 1];
      const d = v[(j + 1) * nx + i];
      if (Number.isNaN(a + b + c + d)) continue;
      const lo = Math.min(a, b, c, d);
      const hi = Math.max(a, b, c, d);
      const x0 = i * step;
      const y0 = j * step;
      for (let k = Math.ceil((lo - c0) / dc); c0 + k * dc < hi; k++) {
        const L = c0 + k * dc;
        const pts = [];
        if ((a - L) * (b - L) < 0) pts.push(lerp(x0, x0 + step, a, b, L), y0);
        if ((b - L) * (c - L) < 0) pts.push(x0 + step, lerp(y0, y0 + step, b, c, L));
        if ((d - L) * (c - L) < 0) pts.push(lerp(x0, x0 + step, d, c, L), y0 + step);
        if ((a - L) * (d - L) < 0) pts.push(x0, lerp(y0, y0 + step, a, d, L));
        if (pts.length >= 4) out.push(pts[0], pts[1], pts[2], pts[3]);
        if (pts.length === 8) out.push(pts[4], pts[5], pts[6], pts[7]);
      }
    }
  }
  return out;
}

/** Контур шестерни: трапециевидные зубья. Точки [x, y, …] для замкнутой ломаной. */
export function gearOutline(cx, cy, z, m, phase) {
  const r = (m * z) / 2;
  const ra = r + m;
  const rf = r - 1.25 * m;
  const p = (Math.PI * 2) / z;
  const pts = [];
  for (let k = 0; k < z; k++) {
    const a = phase + k * p;
    for (const [da, rr] of [[-0.5, rf], [-0.3, rf], [-0.16, ra], [0.16, ra], [0.3, rf]]) {
      pts.push(cx + Math.cos(a + da * p) * rr, cy + Math.sin(a + da * p) * rr);
    }
  }
  return pts;
}
