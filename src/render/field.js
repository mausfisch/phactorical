// Поле энергии (TZ-A11) — главный образ оп-арта: под работающими деталями по полу расходятся
// ступенчатые полосы (фиолет → синий → бирюза → мята), пятна соседних деталей сливаются в одну
// текучую форму (метаболы), как на постере 1. Вставшие машины — розовые полосы (постер 3).
// Сила пятна — от реальной мощности; радиус «дышит» с фазой вращения — полосы идут волнами.
//
// Устройство (WebGL2, без библиотек):
//   1) каждая деталь — квад-«капля» с ядром (1 − d²/r²)², складываются сложением в текстуру ½ экрана;
//   2) полноэкранный проход квантует сумму в 6 ступеней палитры — края ступеней чёткие.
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

// Проход 2 (TZ-A11, правка человека): поле живёт в квадратах пола. Каждая клетка делится на 3×3
// ромба; ромб показывает ступень поля в своём центре — чем сильнее, тем крупнее и светлее (полутон,
// как решётка дисков постера 2). Медленная волна от центров (0,25 Гц, ±12 %) — видно, но не дёргает.
const FS_BANDS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uAcc;
uniform vec3 uRamp[6];
uniform vec3 uPink[3];
uniform float uBands[6];
uniform float uAlpha;
uniform vec2 uView;        // W, H (css px)
uniform vec3 uCam;         // camera.x, camera.y, zoom
uniform float uTime;
uniform float uSub;        // ромбов на сторону клетки
out vec4 o;
const float TW = ${(TILE_W / 2).toFixed(1)};
const float TH = ${(TILE_H / 2).toFixed(1)};
vec2 toWorld(vec2 px) {
  float a = (px.x - uView.x * 0.5) / (TW * uCam.z);
  float b = (px.y - uView.y * 0.5) / (TH * uCam.z);
  return vec2(uCam.x + (a + b) * 0.5, uCam.y + (b - a) * 0.5);
}
vec2 toUv(vec2 w) {
  vec2 d = w - uCam.xy;
  vec2 px = vec2(uView.x * 0.5 + (d.x - d.y) * TW * uCam.z, uView.y * 0.5 + (d.x + d.y) * TH * uCam.z);
  return vec2(px.x / uView.x, 1.0 - px.y / uView.y);
}
void main() {
  vec2 px = vec2(vUv.x * uView.x, (1.0 - vUv.y) * uView.y);
  vec2 g = toWorld(px) * uSub;
  vec2 cell = floor(g);
  vec2 loc = fract(g) - 0.5;
  vec2 a = texture(uAcc, toUv((cell + 0.5) / uSub)).rg / ${ACC_SCALE.toFixed(4)};
  float f = a.r + a.g;
  // волна: медленно расходится по полю
  f *= 1.0 + 0.12 * sin(f * 3.0 - uTime * 1.6 + (cell.x + cell.y) * 0.35);
  if (f < uBands[0]) { o = vec4(0.0); return; }
  int b = 0;
  for (int i = 1; i < 6; i++) if (f >= uBands[i]) b = i;
  // размер ромба по ступени: 34 % … 84 % ячейки, зазор всегда остаётся — видно решётку пола
  float size = 0.34 + 0.1 * float(b);
  float d = abs(loc.x) + abs(loc.y);
  if (max(abs(loc.x), abs(loc.y)) > size * 0.5) { o = vec4(0.0); return; }
  vec3 c = a.g > a.r ? uPink[b > 2 ? 2 : b] : uRamp[b];
  float al = (b == 0 ? 0.28 : (b == 1 ? 0.45 : 0.68)) * uAlpha;
  o = vec4(c * al, al);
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
    P = { splat, bands, inst, acc, fbo, vaoSplat, vaoFull, accW: 0, accH: 0, data: new Float32Array(MAX_SOURCES * 6) };
    return true;
  } catch (e) {
    failed = true;
    gl = null;
    if (typeof console !== 'undefined') console.warn('Поле энергии выключено:', e && e.message);
    return false;
  }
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, aw, ah, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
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
  gl.uniform1fv(gl.getUniformLocation(P.bands, 'uBands'), BANDS);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uAlpha'), o.alpha ?? 1);
  gl.uniform2f(gl.getUniformLocation(P.bands, 'uView'), W, H);
  const cam = o.camera || { x: 0, y: 0, zoom: 1 };
  gl.uniform3f(gl.getUniformLocation(P.bands, 'uCam'), cam.x, cam.y, cam.zoom);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uTime'), o.time || 0);
  gl.uniform1f(gl.getUniformLocation(P.bands, 'uSub'), o.sub || 3);
  gl.bindVertexArray(P.vaoFull);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindVertexArray(null);
  ctx.drawImage(canvas, 0, 0, W, H);
}
