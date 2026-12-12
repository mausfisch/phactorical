// Зерно поверх кадра и панелей (TZ-A7 §2.7): статичный монохромный шум 256×256.
// Детерминированный (mulberry32), создаётся один раз. DOM — только внутри функций.

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** n байт шума: сумма двух равномерных (треугольное распределение около 128). */
export function grainBytes(seed = 1, n = 256 * 256) {
  const rnd = mulberry32(seed);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.round((rnd() + rnd()) * 127.5);
  return out;
}

let canvas = null;
let pattern = null;
let patternCtx = null;
let dataUrl = null;

/** Холст 256×256 с шумом (только в браузере). */
export function grainCanvas() {
  if (canvas || typeof document === 'undefined') return canvas;
  canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  const img = g.createImageData(256, 256);
  const b = grainBytes(1);
  for (let i = 0; i < b.length; i++) {
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = b[i];
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

/** Наложить зерно на весь кадр: режим overlay, прозрачность alpha. */
export function paintGrain(ctx, W, H, alpha) {
  if (!alpha || typeof document === 'undefined') return;
  const c = grainCanvas();
  if (!c) return;
  if (!pattern || patternCtx !== ctx) {
    pattern = ctx.createPattern(c, 'repeat');
    patternCtx = ctx;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

/** data:URL текстуры — фон панелей интерфейса (CSS-переменная --grain). */
export function grainDataURL() {
  if (dataUrl) return dataUrl;
  const c = grainCanvas();
  dataUrl = c ? c.toDataURL('image/png') : '';
  return dataUrl;
}
