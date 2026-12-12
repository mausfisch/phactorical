// Рамка выделения и призрак вставки песочницы (TZ-A8 T3), в языке «Оп-арта»:
// волосяная рамка E5 с точками в углах, вставка — растворённые детали, проблемные клетки — розовые кольца.
import { getTheme } from './theme.js';
import { drawTile } from './drawComponents.js';
import { normRect, canPaste, pasteOrigin } from '../edit/selection.js';

function themeColors() {
  const th = getTheme();
  return {
    line: th.energy ? th.energy[5] : th.ui.text,
    dot: th.energy ? th.energy[6] : th.ui.text,
    bad: th.accent || th.status.stalled,
  };
}

function rectOutline(ctx, view, r, color) {
  const s = view.toScreen;
  const pts = [s(r.x0, r.y0, 0.03), s(r.x1 + 1, r.y0, 0.03), s(r.x1 + 1, r.y1 + 1, 0.03), s(r.x0, r.y1 + 1, 0.03)];
  ctx.beginPath();
  ctx.moveTo(pts[0].sx, pts[0].sy);
  for (const p of pts.slice(1)) ctx.lineTo(p.sx, p.sy);
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, 1.2 * view.scale);
  ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  return pts;
}

export function drawEditOverlay(ctx, view, state, realTime = 0) {
  const c = themeColors();
  // выбранная клетка — часть машины: подсветить всю машину кольцами
  const sel = state.selected;
  const ms = (state.sim && state.sim.machines) || [];
  const m = sel && ms.find((q) => { const k = `${sel.x},${sel.y}`; return q.head === k || q.conv === k || (q.tiles || []).includes(k); });
  if (m) {
    for (const k of new Set([...(m.tiles || []), m.conv].filter(Boolean))) {
      const [x, y] = k.split(',').map(Number);
      const p = view.toScreen(x + 0.5, y + 0.5, 0.03);
      const R = 0.56 * 64 * view.scale;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, R * 0.72, R * 0.36, 0, 0, Math.PI * 2);
      ctx.strokeStyle = c.line;
      ctx.lineWidth = Math.max(1, 1.2 * view.scale);
      ctx.setLineDash([2, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (state.editSel) {
    const pts = rectOutline(ctx, view, normRect(state.editSel), c.line);
    ctx.fillStyle = c.dot;
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.max(2, 3 * view.scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const hv = state.hover;
  if (state.paste && hv) {
    const clip = state.paste.clip;
    const o = pasteOrigin(clip, hv.x, hv.y);
    const check = canPaste(state, clip, o.x, o.y);
    rectOutline(ctx, view, { x0: o.x, y0: o.y, x1: o.x + clip.w - 1, y1: o.y + clip.h - 1 }, check.ok ? c.line : c.bad);
    const dither = !!getTheme().modelSet;
    for (const t of clip.tiles) {
      ctx.save();
      if (!dither) ctx.globalAlpha = 0.5;
      drawTile(ctx, view, { type: t.type, rot: t.rot, params: t.params }, o.x + t.dx, o.y + t.dy,
        { status: 'ok', omega: 0, info: {} },
        { tile: true, angle: t.rot * (Math.PI / 2), scale: 1, lift: 0.1, phase: realTime * 2, belt: realTime, strike: 0, t: realTime, fade: dither ? 0.55 : undefined, es: 3 }, state);
      ctx.restore();
    }
    for (const b of check.bad) {
      const p = view.toScreen(b.x + 0.5, b.y + 0.5, 0.05);
      const R = 0.5 * 64 * view.scale;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, R * 0.72, R * 0.36, 0, 0, Math.PI * 2);
      ctx.strokeStyle = c.bad;
      ctx.lineWidth = Math.max(1.5, 2 * view.scale);
      ctx.stroke();
    }
  }
}
