// STUB: заменит TZ-A1
// Отрисовка мира. Пока — фон и надпись.
import { COLORS } from '../config.js';

let canvasRef = null;

export function initRenderer(canvas) {
  canvasRef = canvas;
}

/** Рисует кадр. Работает в CSS-пикселях (main.js выставил transform под devicePixelRatio). */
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
  ctx.fillText('Phactorical — каркас работает', w / 2, h / 2);
}
