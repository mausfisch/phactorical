// Кэш спрайтов деталей (TZ-A9 T3). Владелец — TZ-A9.
// Деталь, чей вид в этом кадре определяется ключом (тип, поворот, параметры, фаза-корзина, ступень энергии,
// статус, детализация, зум, тема), рисуется один раз в offscreen-canvas и дальше копируется drawImage.
// Главный выигрыш — внутри кадра: все валы одной сети крутятся в одной фазе и делят один спрайт.
// Не кэшируются: ленты и склады (предметы), паровая машина (дым и давление), «встал» (пульсирует во времени),
// растворение, подъём/масштаб, дрожание, нагрев, трещина, поломка. Любая ошибка — обычная отрисовка.

const TAU = Math.PI * 2;
const PHASE_PERIOD = 10 * Math.PI; // кратно 2π и периоду импульсов на валах (2π/0,6 ×3)
const PHASE_BUCKETS = 480; // шаг ≈ 3,75°: глазу незаметно
const MAX = 768; // LRU по числу спрайтов
const NO_CACHE = new Set(['storage', 'steam', 'coaldock']);
export const VIB_MIN = 0.002; // клетки: дрожание меньше ~0,1 px не рисуем вовсе

const sprites = new Map(); // key → { canvas, x0, y0, w, h }
const pool = []; // холсты вытесненных спрайтов — переиспользуются, без createElement на промахе
const boxes = new Map(); // `${type}|${pid}|${rot}` → { x0, y0, x1, y1 } в пикселях при зуме 1, от центра клетки
let scratch = null;
let themeTag = '';
export const stats = { hits: 0, misses: 0, skipped: 0 };

// ── Самоотключение: кэш окупается, только если попаданий много. Окно — 30 кадров; при доле попаданий
//    < 60 % кэш выключается на 5 с, потом пробует снова. Так он не замедлит слабую машину с редкими кадрами.
const win = { hits: 0, misses: 0, frames: 0, offUntil: 0 };

/** Вызывать раз за кадр: решает, работать ли кэшу в этом кадре. */
export function spriteFrame(now) {
  win.frames++;
  if (win.frames >= 30) {
    const total = win.hits + win.misses;
    if (total > 50 && win.hits / total < 0.6) win.offUntil = now + 5000;
    win.hits = 0;
    win.misses = 0;
    win.frames = 0;
  }
  return now >= win.offUntil;
}

/** Решение автомата по доле попаданий (для тестов). */
export function worthIt(hits, misses) {
  const total = hits + misses;
  return !(total > 50 && hits / total < 0.6);
}

export function clearSprites() {
  sprites.clear();
  boxes.clear();
}

/** Корзина фазы: периодична с периодом 10π. */
export function phaseBucket(phase, n = PHASE_BUCKETS) {
  const p = ((phase % PHASE_PERIOD) + PHASE_PERIOD) % PHASE_PERIOD;
  return Math.round((p / PHASE_PERIOD) * n) % n;
}

/** Можно ли кэшировать деталь в этом кадре. */
export function cacheable(type, a, o, du, dv) {
  if (NO_CACHE.has(type)) return false;
  if (o.status === 'stalled' || o.pass !== 'color' || o.glows) return false;
  if (o.fade != null || (a.scale != null && a.scale !== 1) || a.lift || du || dv) return false;
  const L = o.load;
  if (L && (L.vib > VIB_MIN || L.broken || L.crack > 0.01 || L.heat > 0.05)) return false;
  return true;
}

/** Ключ вида детали. pid — номер объекта параметров. */
export function spriteKey(type, pid, a, o, zoom, theme, m) {
  const L = o.load;
  // ленты: предметы, кто подаёт, и фаза ленты (период 1)
  const belt = m ? `${m.items ? `${m.items.n}${m.items.item}` : ''}${m.backFed ? 'b' : ''}${(m.feedSides || []).join('')}${Math.round((((a.belt || 0) % 1) + 1) % 1 * 96) % 96}` : '';
  return [belt,
    type, Math.round((a.angle || 0) * 1000), pid,
    // мелкий зум — корзины грубее: движение на детали в несколько пикселей глазу не видно
    phaseBucket(a.phase || 0, o.lod >= 1 ? 160 : PHASE_BUCKETS), Math.round(((a.strike || 0) % 1) * 64),
    Math.round((o.step || 0) * 8), o.status, o.dim ? 1 : 0, o.lod || 0,
    Math.round(zoom * 1000), L && L.twist ? Math.round(L.twist * 50) : 0, theme,
  ].join('|');
}

function scratchCtx() {
  if (!scratch) {
    scratch = document.createElement('canvas');
    scratch.width = 640;
    scratch.height = 640;
  }
  return scratch.getContext('2d', { willReadFrequently: true });
}

/**
 * Рамка детали при зуме 1 (px от экранного центра клетки): рисуем в нескольких фазах на черновике и ищем
 * непрозрачные пиксели. Считается один раз на (тип, параметры, поворот).
 */
function boxOf(bkey, render) {
  let b = boxes.get(bkey);
  if (b) return b;
  const g = scratchCtx();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, 640, 640);
  g.setTransform(1, 0, 0, 1, 320, 400); // центр клетки — в (320, 400): модели растут вверх
  for (const ph of [0, Math.PI / 2, Math.PI, 1.5 * Math.PI, 2.3, 4.1]) render(g, ph);
  const d = g.getImageData(0, 0, 640, 640).data;
  let x0 = 640, y0 = 640, x1 = -1, y1 = -1;
  for (let y = 0; y < 640; y++) {
    const row = y * 640 * 4;
    for (let x = 0; x < 640; x++) {
      if (d[row + x * 4 + 3] > 2) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  b = x1 < 0 ? { x0: -8, y0: -8, x1: 8, y1: 8 } : { x0: x0 - 320 - 6, y0: y0 - 400 - 6, x1: x1 - 320 + 6, y1: y1 - 400 + 6 };
  // запас 10 % на фазы, которых не было в замере
  const mx = (b.x1 - b.x0) * 0.1;
  const my = (b.y1 - b.y0) * 0.1;
  b = { x0: b.x0 - mx, y0: b.y0 - my, x1: b.x1 + mx, y1: b.y1 + my };
  boxes.set(bkey, b);
  return b;
}

/**
 * Нарисовать деталь через кэш.
 * @param ctx основной контекст (с преобразованием dpr)
 * @param c экранный центр клетки { sx, sy }
 * @param key ключ вида; bkey — ключ рамки
 * @param zoom зум камеры
 * @param draw (g, ox, oy) — нарисовать деталь в контекст g, сдвинув экран на (ox, oy)
 * @param drawAtPhase (g, phase) — нарисовать при зуме 1 с центром клетки в (0, 0) — для рамки
 */
export function drawCached(ctx, c, key, bkey, zoom, theme, draw, drawAtPhase) {
  if (theme !== themeTag) {
    clearSprites();
    themeTag = theme;
  }
  let s = sprites.get(key);
  if (s) {
    sprites.delete(key); // LRU: в конец
    sprites.set(key, s);
    stats.hits++;
    win.hits++;
  } else {
    stats.misses++;
    win.misses++;
    const b = boxOf(bkey, drawAtPhase);
    const dpr = (ctx.getTransform && ctx.getTransform().a) || 1;
    const x0 = Math.floor(b.x0 * zoom);
    const y0 = Math.floor(b.y0 * zoom);
    const w = Math.ceil(b.x1 * zoom) - x0;
    const h = Math.ceil(b.y1 * zoom) - y0;
    if (w <= 0 || h <= 0 || w * h > 1.2e6) return false;
    const canvas = pool.pop() || document.createElement('canvas');
    canvas.width = Math.ceil(w * dpr); // смена размера и очищает холст
    canvas.height = Math.ceil(h * dpr);
    const g = canvas.getContext('2d');
    // экранная точка (c.sx + x0, c.sy + y0) → (0, 0) спрайта; привязка к пикселю устройства
    const ox = Math.round((c.sx + x0) * dpr) / dpr;
    const oy = Math.round((c.sy + y0) * dpr) / dpr;
    g.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);
    draw(g);
    s = { canvas, x0, y0, w, h, fx: ox - c.sx - x0, fy: oy - c.sy - y0 };
    sprites.set(key, s);
    if (sprites.size > MAX) {
      const old = sprites.keys().next().value;
      if (pool.length < 64) pool.push(sprites.get(old).canvas);
      sprites.delete(old);
    }
  }
  const dpr = (ctx.getTransform && ctx.getTransform().a) || 1;
  const x = Math.round((c.sx + s.x0 + s.fx) * dpr) / dpr;
  const y = Math.round((c.sy + s.y0 + s.fy) * dpr) / dpr;
  ctx.drawImage(s.canvas, x, y, s.canvas.width / dpr, s.canvas.height / dpr);
  return true;
}

export const _test = { PHASE_PERIOD, PHASE_BUCKETS, TAU };
