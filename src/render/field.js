// Поле энергии (TZ-A11) — главный образ оп-арта: работающие детали искривляют тонкую сетку пола,
// линии огибают их, как у Бриджет Райли. Пятна соседних деталей сливаются (метаболы) — линии
// обтекают всю цепочку целиком. Вставшие машины — коралловые линии.
// Сила пятна — от реальной мощности.
//
// Устройство (WebGL2, без библиотек):
//   1) каждая деталь — квад-«капля» с ядром (1 − d²/r²)², складываются сложением в текстуру ½ экрана;
//   2) полноэкранный проход смещает сетку пола по градиенту суммы и рисует её тонкими линиями.
// Если WebGL2 нет — слой просто не рисуется (игра остаётся как есть).
// Чистые функции (fieldSources, bandOf) проверяются в Node.

import { TILE_W, TILE_H } from '../config.js';

/** Пороги ступеней поля (сумма ядер). Ниже первого — пусто. */
export const BANDS = [0.16, 0.42, 0.78, 1.2, 1.7, 2.3];
export const MAX_SOURCES = 4096;
const ACC_SCALE = 1 / 4; // сумма хранится в 8-битной текстуре как f/4

/** Номер ступени по значению поля: −1 — пусто, 0…5. */
export function bandOf(f) {
  let b = -1;
  for (let i = 0; i < BANDS.length; i++) if (f >= BANDS[i]) b = i;
  return b;
}

const ROLE_R = { source: 2.4, consumer: 2.0, transmission: 1.35, logistics: 1.0, storage: 1.6 };

/**
 * Источники поля из состояния: { x, y (мировые центры), r (клетки), s (сила), pink (0/1), ph (фаза) }.
 * Работает только то, что крутится или везёт: ω > 0 или поток по ленте. Вставшее — розовое пятно.
 */
export function fieldSources(state, categoryOf) {
  const out = [];
  const g = state.grid;
  if (!g || !state.sim || !state.sim.tiles) return out;
  for (let i = 0; i < g.tiles.length; i++) {
    const t = g.tiles[i];
    if (!t) continue;
    const x = i % g.w;
    const y = (i / g.w) | 0;
    const r = state.sim.tiles[`${x},${y}`];
    if (!r) continue;
    const stalled = r.status === 'stalled' || (r.load && (r.load.state === 'critical' || r.load.broken));
    const moving = r.omega > 1e-4 || r.rate > 1e-6;
    if (!moving && !stalled) continue;
    const cat = categoryOf(t.type);
    const P = Math.abs(r.power || 0);
    // сила — логарифм мощности: 5 Вт — едва, 5 кВт — полный накал (как ступени энергии A7)
    const s = stalled ? 0.9 : Math.min(1.35, 0.55 + 0.2 * Math.log10(1 + P / 5));
    out.push({ x: x + 0.5, y: y + 0.5, r: ROLE_R[cat] || 0.8, s, pink: stalled ? 1 : 0, ph: r.omega > 0 ? (r.omega * 0.35) : 0 });
    if (out.length >= MAX_SOURCES) break;
  }
  return out;
}

// ───────────────────────── WebGL2 ─────────────────────────

const VS_SPLAT = `#version 300 es
in vec2 aCorner;            // −1…1
in vec4 aSrc;               // sx, sy (пиксели слоя), r (клетки), s
in vec2 aExtra;             // pink, phase
uniform vec2 uSize;         // размер слоя, px
uniform vec2 uAxis;         // полуоси эллипса одной клетки, px (изометрия 2:1)
uniform float uTime;
out vec2 vQ;
out float vS;
out float vPink;
void main() {
  float r = aSrc.z * (1.0 + 0.04 * sin(uTime * 0.9 + aExtra.y * 6.2831 + aSrc.x * 0.013));
  vec2 half_ = uAxis * r;
  vec2 p = aSrc.xy + aCorner * half_;
  vQ = aCorner;              // в единицах радиуса
  vS = aSrc.w;
  vPink = aExtra.x;
  gl_Position = vec4(p / uSize * 2.0 - 1.0, 0.0, 1.0);
  gl_Position.y = -gl_Position.y;
}`;

const FS_SPLAT = `#version 300 es
precision highp float;
in vec2 vQ;
in float vS;
in float vPink;
out vec4 o;
void main() {
  float d2 = dot(vQ, vQ);
  if (d2 >= 1.0) discard;
  float k = (1.0 - d2);
  k = k * k * vS * ${ACC_SCALE.toFixed(4)};
  o = vec4(k * (1.0 - vPink), k * vPink, 0.0, 0.0);
}`;

const VS_FULL = `#version 300 es
in vec2 aCorner;
out vec2 vUv;
void main() {
  vUv = aCorner * 0.5 + 0.5;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}`;

// Проход 2 (TZ-A11, вторая правка человека): поле не закрашивает пол, а ИСКРИВЛЯЕТ его. Тонкая сетка пола
// (3 линии на клетку) смещается по градиенту поля: w' = w + A·∇f — линии расходятся вокруг работающей
// детали и огибают цепочки валов, как линии Бриджет Райли огибают форму. Видны только там, где поле есть;
// цвет — три ступени палитры (фиолет → синий → мята), яркость — плавно от силы поля.
// Волна: амплитуда изгиба «дышит» ±18 % раз в ~9 с, фаза бежит от центров наружу — спокойно, без мигания.
// Меню: те же линии, но горизонтальные и в экранных координатах (uMode = 1).
const FS_BANDS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uAcc;
uniform vec3 uRamp[6];
uniform vec3 uPink[3];
uniform float uAlpha;
uniform vec2 uView;        // W, H (css px)
uniform vec3 uCam;         // camera.x, camera.y, zoom
uniform float uTime;
uniform float uSub;        // линий сетки на клетку
uniform float uAmp;        // сила изгиба, клетки
uniform float uMode;       // 0 — изометрия пола, 1 — экран (меню)
uniform float uCell;       // режим 1: размер «клетки» в px
uniform vec2 uFam;         // какие семейства линий рисовать (x, y)
uniform float uMax;        // предел смещения, клетки
uniform sampler2D uMask;   // клетки, где линий поля нет (вода): R > 0,5
uniform vec2 uGrid;        // размер поля в клетках (0 — маски нет)
uniform float uPool;       // сила световых пятен на полу (0 — нет)
out vec4 o;
const float TW = ${(TILE_W / 2).toFixed(1)};
const float TH = ${(TILE_H / 2).toFixed(1)};
const float S = ${ACC_SCALE.toFixed(4)};
vec2 toWorld(vec2 px) {
  if (uMode > 0.5) return px / uCell;
  float a = (px.x - uView.x * 0.5) / (TW * uCam.z);
  float b = (px.y - uView.y * 0.5) / (TH * uCam.z);
  return vec2(uCam.x + (a + b) * 0.5, uCam.y + (b - a) * 0.5);
}
vec2 toUv(vec2 w) {
  vec2 px;
  if (uMode > 0.5) px = w * uCell;
  else {
    vec2 d = w - uCam.xy;
    px = vec2(uView.x * 0.5 + (d.x - d.y) * TW * uCam.z, uView.y * 0.5 + (d.x + d.y) * TH * uCam.z);
  }
  return vec2(px.x / uView.x, 1.0 - px.y / uView.y);
}
vec2 acc(vec2 w) { return texture(uAcc, toUv(w)).rg / S; }
float F(vec2 w) { vec2 a = acc(w); return a.r + a.g; }
void main() {
  vec2 px = vec2(vUv.x * uView.x, (1.0 - vUv.y) * uView.y);
  vec2 w = toWorld(px);
  vec2 a = acc(w);
  float f = a.r + a.g;
  if (f < 0.03) { o = vec4(0.0); return; }
  // градиент поля в координатах пола
  const float e = 0.24;
  vec2 g = vec2(F(w + vec2(e, 0.0)) - F(w - vec2(e, 0.0)), F(w + vec2(0.0, e)) - F(w - vec2(0.0, e))) / (2.0 * e);
  // медленная волна изгиба: бежит от центров (фаза по f), период ~9 с
  float amp = uAmp * (1.0 + 0.18 * sin(uTime * 0.7 - f * 2.2));
  vec2 dsp = g * amp;
  float m = length(dsp);
  if (m > uMax) dsp *= uMax / m;
  // на воде свои линии течения — линии поля там дали бы муар
  bool water = false;
  if (uGrid.x > 0.0) {
    vec2 c = floor(w);
    water = c.x >= 0.0 && c.y >= 0.0 && c.x < uGrid.x && c.y < uGrid.y && texelFetch(uMask, ivec2(c), 0).r > 0.5;
  }
  vec2 q = (w + dsp) * uSub;
  vec2 dist = abs(fract(q) - 0.5);
  dist = 0.5 - dist;                       // расстояние до ближайшей линии, в долях шага
  vec2 fw = max(fwidth(q), vec2(1e-4));
  vec2 dpx = dist / fw;                    // то же в пикселях
  float hw = 0.45 + 0.25 * smoothstep(0.8, 2.0, f);
  vec2 cov = (1.0 - smoothstep(hw - 0.5, hw + 0.6, dpx)) * uFam;
  // линии ближе 4 px друг к другу сливаются в шум — гасим их (сжатие при изгибе и мелкий зум)
  cov *= smoothstep(vec2(3.5), vec2(7.0), 1.0 / fw);
  float line = water ? 0.0 : max(cov.x, cov.y);
  // три ступени цвета, яркость — плавная
  float st = f < 0.55 ? 0.0 : (f < 1.25 ? 1.0 : 2.0);
  vec3 c = a.g > a.r ? uPink[int(st)] : uRamp[int(st) * 2];
  float al = smoothstep(0.03, 0.35, f) * (0.16 + 0.3 * smoothstep(0.2, 1.8, f)) * line * uAlpha;
  // свет от работающих деталей на полу: три ступени (0,35 / 0,9 / 1,6) с мягкой кромкой, очень слабо
  float pool = uPool * (0.035 * smoothstep(0.3, 0.4, f) + 0.03 * smoothstep(0.85, 0.95, f) + 0.03 * smoothstep(1.55, 1.65, f));
  vec3 pc = a.g > a.r ? uPink[1] : uRamp[int(st) * 2 + 1];
  vec3 rgb = c * al + pc * pool * (1.0 - al);
  float A = al + pool * (1.0 - al);
  o = vec4(rgb, A);
}`;

let gl = null;
let canvas = null;
let failed = false;
let P = null; // программы, буферы, текстуры

function hexToRgb(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(h).trim());
  if (!m) return [0.5, 0.5, 0.5];
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

function program(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

function init() {
  if (gl || failed) return !!gl;
  try {
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) throw new Error('нет WebGL2');
    // сумма — во float16: в 8 битах градиент «шумит», и линии сетки дрожат
    const half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    const splat = program(VS_SPLAT, FS_SPLAT);
    const bands = program(VS_FULL, FS_BANDS);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const inst = gl.createBuffer();
    const acc = gl.createTexture();
    const fbo = gl.createFramebuffer();
    // VAO капель
    const vaoSplat = gl.createVertexArray();
    gl.bindVertexArray(vaoSplat);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    let loc = gl.getAttribLocation(splat, 'aCorner');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    loc = gl.getAttribLocation(splat, 'aSrc');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribDivisor(loc, 1);
    loc = gl.getAttribLocation(splat, 'aExtra');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 24, 16);
    gl.vertexAttribDivisor(loc, 1);
    // VAO полноэкранного прохода
    const vaoFull = gl.createVertexArray();
    gl.bindVertexArray(vaoFull);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    loc = gl.getAttribLocation(bands, 'aCorner');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    P = { splat, bands, inst, acc, fbo, vaoSplat, vaoFull, half, accW: 0, accH: 0, data: new Float32Array(MAX_SOURCES * 6) };
    return true;
  } catch (e) {
    failed = true;
    gl = null;
    if (typeof console !== 'undefined') console.warn('Поле энергии выключено:', e && e.message);
    return false;
  }
}

/** Маска воды (R8, клетка = тексель). Пересобирается, только если сменилось поле. */
function maskTexture(grid) {
  if (!P.mask) P.mask = gl.createTexture();
  if (!grid || !grid.terrain) {
    P.maskKey = null;
    return null;
  }
  if (P.maskKey !== grid.terrain || P.maskW !== grid.w) {
    const data = new Uint8Array(grid.w * grid.h);
    for (let i = 0; i < data.length; i++) data[i] = grid.terrain[i] === 'river' ? 255 : 0;
    gl.bindTexture(gl.TEXTURE_2D, P.mask);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, grid.w, grid.h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    P.maskKey = grid.terrain;
    P.maskW = grid.w;
  }
  return [grid.w, grid.h];
}

/**
 * Нарисовать поле в ctx (экранные css-пиксели W×H).
 * @param view { toScreen, scale } @param sources из fieldSources
 * @param colors { ramp: [6 hex], pink: [3 hex] } @param o { time, res: доля разрешения ½ или ⅓ }
 */
export function drawField(ctx, view, sources, colors, o = {}) {
  if (!sources.length || typeof document === 'undefined' || !init()) return;
  const W = view.W;
  const H = view.H;
  const res = o.res || 0.5;
  const aw = Math.max(1, Math.round(W * res));
  const ah = Math.max(1, Math.round(H * res));
  // выход — в полном размере css, чтобы края ступеней были чёткими
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  if (P.accW !== aw || P.accH !== ah) {
    gl.bindTexture(gl.TEXTURE_2D, P.acc);
    if (P.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, aw, ah, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, aw, ah, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, P.acc, 0);
    P.accW = aw;
    P.accH = ah;
  }
  // экземпляры: центр на полу → пиксели слоя накопления
  const n = Math.min(sources.length, MAX_SOURCES);
  const d = P.data;
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = sources[i];
    const c = view.toScreen(s.x, s.y, 0);
    d[k++] = c.sx * res;
    d[k++] = c.sy * res;
    d[k++] = s.r;
    d[k++] = s.s;
    d[k++] = s.pink;
    d[k++] = s.ph;
  }
  // проход 1: капли, сложение
  gl.bindFramebuffer(gl.FRAMEBUFFER, P.fbo);
  gl.viewport(0, 0, aw, ah);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.useProgram(P.splat);
  gl.uniform2f(gl.getUniformLocation(P.splat, 'uSize'), aw, ah);
  // полуоси эллипса клетки: вектор (1,0) мира → (TILE_W/2, TILE_H/2) экрана, длина ·√2
  const z = view.scale * res;
  // o.axis — свои полуоси единицы радиуса в px (меню: круги, а не изометрия)
  const ax = o.axis ? [o.axis[0] * res, o.axis[1] * res] : [(TILE_W / 2) * Math.SQRT2 * z, (TILE_H / 2) * Math.SQRT2 * z];
  gl.uniform2f(gl.getUniformLocation(P.splat, 'uAxis'), ax[0], ax[1]);
  gl.uniform1f(gl.getUniformLocation(P.splat, 'uTime'), o.time || 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, P.inst);
  gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, k), gl.DYNAMIC_DRAW);
  gl.bindVertexArray(P.vaoSplat);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  // проход 2: ступени
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, H);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.disable(gl.BLEND);
  gl.useProgram(P.bands);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, P.acc);
  gl.uniform1i(gl.getUniformLocation(P.bands, 'uAcc'), 0);
  gl.uniform3fv(gl.getUniformLocation(P.bands, 'uRamp'), colors.ramp.flatMap(hexToRgb));
  gl.uniform3fv(gl.getUniformLocation(P.bands, 'uPink'), colors.pink.flatMap(hexToRgb));
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uAlpha'), o.alpha ?? 1);
  gl.uniform2f(gl.getUniformLocation(P.bands, 'uView'), W, H);
  const cam = o.camera || { x: 0, y: 0, zoom: 1 };
  gl.uniform3f(gl.getUniformLocation(P.bands, 'uCam'), cam.x, cam.y, cam.zoom);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uTime'), o.time || 0);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uSub'), o.sub || 3);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uAmp'), o.amp ?? 0.32);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uMode'), o.screen ? 1 : 0);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uCell'), o.cell || 24);
  gl.uniform2fv(gl.getUniformLocation(P.bands, 'uFam'), o.fam || [1, 1]);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uMax'), o.max ?? 0.42);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uPool'), o.pool ?? 0);
  const mk = maskTexture(o.grid);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, P.mask);
  gl.uniform1i(gl.getUniformLocation(P.bands, 'uMask'), 1);
  gl.uniform2f(gl.getUniformLocation(P.bands, 'uGrid'), mk ? mk[0] : 0, mk ? mk[1] : 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(P.vaoFull);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindVertexArray(null);
  ctx.drawImage(canvas, 0, 0, W, H);
}
