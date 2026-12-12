// STUB: заменит TZ-B5
// Финал «Космодром».
import { COLORS } from '../config.js';

export function enter(state) {}

export function exit(state) {}

export function update(state, dt) {}

export function draw(ctx, state) {
  const scale = ctx.getTransform ? ctx.getTransform().a || 1 : 1;
  const w = ctx.canvas.width / scale;
  const h = ctx.canvas.height / scale;
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = COLORS.text;
  ctx.font = '20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Ракета: скоро', w / 2, h / 2);
}
