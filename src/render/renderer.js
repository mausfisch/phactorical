// Отрисовка мира уровня (TZ-A1, задача 3). Порядок: фон → земля → подсветка →
// объекты (по диагоналям x+y) → призрак инструмента → overlay (A2) → effects (A3).
import { COLORS } from '../config.js';
import { toScreen } from './iso.js';
import { drawTerrain, drawRock, cellPath } from './terrain.js';
import { drawTile, advanceAnim, animPhase } from './drawComponents.js';
import * as overlay from './overlay.js';
import * as effects from './effects.js';
import { canPlace } from '../input/placement.js';
import { key } from '../state.js';

let canvasRef = null;
let lastNow = 0;
let realTime = 0;

export function initRenderer(canvas) {
  canvasRef = canvas;
}

/** Размер экрана в CSS-пикселях (main.js выставил transform под devicePixelRatio). */
export function screenSize(ctx) {
  const scale = (ctx.getTransform && ctx.getTransform().a) || 1;
  return { W: ctx.canvas.width / scale, H: ctx.canvas.height / scale };
}

/** Вид для текущей камеры: его получают overlay.draw и effects.draw. */
export function makeView(state, W, H) {
  const cam = state.camera;
  return {
    toScreen: (wx, wy, wz) => toScreen(wx, wy, wz, cam, W, H),
    scale: cam.zoom,
    time: state.time,
    realTime,
    W,
    H,
  };
}

export function draw(ctx, state) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0;
  lastNow = now;
  realTime += dt;

  const { W, H } = screenSize(ctx);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  if (!state.level || !state.grid) return;

  advanceAnim(state, dt);
  const view = makeView(state, W, H);
  const { w, h } = state.grid;

  drawTerrain(ctx, view, state);
  drawHighlights(ctx, view, state);

  // Объекты в порядке художника: дальние диагонали первыми.
  for (let s = 0; s <= w + h - 2; s++) {
    for (let x = Math.max(0, s - h + 1); x <= Math.min(w - 1, s); x++) {
      const y = s - x;
      const i = y * w + x;
      if (state.grid.terrain[i] === 'rock') drawRock(ctx, view, x, y);
      const tile = state.grid.tiles[i];
      if (tile) {
        const k = key(x, y);
        drawTile(ctx, view, tile, x, y, state.sim.tiles[k], animPhase(state, k), state);
      }
    }
  }

  drawGhost(ctx, view, state);
  overlay.draw(ctx, state, view);
  effects.draw(ctx, state, view);
}

function drawHighlights(ctx, view, state) {
  const hv = state.hover;
  if (hv && hv.x >= 0 && hv.y >= 0 && hv.x < state.grid.w && hv.y < state.grid.h) {
    cellPath(ctx, view, hv.x, hv.y, 0.01, 0.03);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (state.tool) {
      const ok = canPlace(state, state.tool.type, hv.x, hv.y, state.tool.rot).ok;
      ctx.fillStyle = ok ? 'rgba(76,195,138,0.28)' : 'rgba(255,77,77,0.28)';
      ctx.fill();
    }
  }
  const sel = state.selected;
  if (sel) {
    cellPath(ctx, view, sel.x, sel.y, 0.01, 0.02);
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawGhost(ctx, view, state) {
  const hv = state.hover;
  if (!state.tool || !hv) return;
  if (hv.x < 0 || hv.y < 0 || hv.x >= state.grid.w || hv.y >= state.grid.h) return;
  if (state.grid.tiles[hv.y * state.grid.w + hv.x]) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  drawTile(ctx, view, { type: state.tool.type, rot: state.tool.rot, params: {} }, hv.x, hv.y,
    { status: 'ok', omega: 0, info: {} }, 0, state);
  ctx.restore();
}
