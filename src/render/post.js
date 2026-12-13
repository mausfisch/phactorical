// Шейдер света кадра (TZ-A12): мягкое свечение по яркости (bloom), виньетка и едва заметное
// хроматическое расхождение к краям — как стекло призм на постерах. WebGL2, без библиотек.
//
// Цепочка: кадр → ½ (порог по яркости с мягким коленом) → ¼ → ⅛ → 1/16 (фильтр «dual»: 4 выборки)
// → обратно вверх шатровым фильтром со сложением → итог: кадр + свечение, виньетка, расхождение.
// Нет WebGL2 — apply() вернёт false, и renderer рисует старое 2D-свечение.

const VS = `#version 300 es
in vec2 aP;
out vec2 vUv;
void main() { vUv = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;

const FS_DOWN = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uT;
uniform vec2 uPx;         // размер текселя источника
uniform float uThresh;    // < 0 — без порога
out vec4 o;
void main() {
  vec3 c = texture(uT, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture(uT, vUv + uPx * vec2(1.0, -1.0)).rgb
         + texture(uT, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture(uT, vUv + uPx * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  if (uThresh >= 0.0) {
    float l = max(c.r, max(c.g, c.b));
    float k = smoothstep(uThresh, uThresh + 0.3, l);
    c *= k;
  }
  o = vec4(c, 1.0);
}`;

const FS_UP = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uT;
uniform vec2 uPx;
out vec4 o;
void main() {
  vec3 c = texture(uT, vUv).rgb * 4.0;
  c += (texture(uT, vUv + vec2(uPx.x, 0.0)).rgb + texture(uT, vUv - vec2(uPx.x, 0.0)).rgb
      + texture(uT, vUv + vec2(0.0, uPx.y)).rgb + texture(uT, vUv - vec2(0.0, uPx.y)).rgb) * 2.0;
  c += texture(uT, vUv + uPx).rgb + texture(uT, vUv - uPx).rgb
     + texture(uT, vUv + vec2(uPx.x, -uPx.y)).rgb + texture(uT, vUv + vec2(-uPx.x, uPx.y)).rgb;
  o = vec4(c / 16.0, 1.0);
}`;

const FS_FINAL = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uBase;
uniform sampler2D uBloom;
uniform float uStrength;
uniform float uVig;
uniform float uCA;
uniform vec2 uAspect;
out vec4 o;
void main() {
  vec2 d = (vUv - 0.5) * uAspect;
  float r2 = dot(d, d);
  vec2 ca = (vUv - 0.5) * r2 * uCA;
  vec3 base = vec3(texture(uBase, vUv - ca).r, texture(uBase, vUv).g, texture(uBase, vUv + ca).b);
  vec3 bloom = texture(uBloom, vUv).rgb;
  vec3 c = base + bloom * uStrength;
  c *= 1.0 - uVig * smoothstep(0.08, 0.6, r2);
  o = vec4(c, 1.0);
}`;

let gl = null;
let cv = null;
let P = null;
let failed = false;

function prog(fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.bindAttribLocation(p, 0, 'aP');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name;
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}

function tex() {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

function init() {
  if (gl || failed) return !!gl;
  try {
    cv = document.createElement('canvas');
    gl = cv.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: false });
    if (!gl) throw new Error('нет WebGL2');
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    P = {
      down: prog(FS_DOWN), up: prog(FS_UP), fin: prog(FS_FINAL), vao, half,
      base: tex(), levels: [0, 1, 2, 3].map(() => ({ t: tex(), fb: gl.createFramebuffer(), w: 0, h: 0 })),
    };
    return true;
  } catch (e) {
    failed = true;
    gl = null;
    if (typeof console !== 'undefined') console.warn('Шейдер света выключен:', e && e.message);
    return false;
  }
}

function sizeLevel(L, w, h) {
  if (L.w === w && L.h === h) return;
  gl.bindTexture(gl.TEXTURE_2D, L.t);
  if (P.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, L.t, 0);
  L.w = w;
  L.h = h;
}

function pass(pr, src, sw, sh, dst, setU) {
  gl.useProgram(pr.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, src);
  gl.uniform1i(pr.u.uT, 0);
  gl.uniform2f(pr.u.uPx, 1 / sw, 1 / sh);
  if (setU) setU(pr.u);
  gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
  gl.viewport(0, 0, dst ? dst.w : cv.width, dst ? dst.h : cv.height);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

/**
 * Обработать кадр в ctx на месте.
 * @param o { strength (0…1), threshold, vignette, ca } @returns false — шейдер недоступен
 */
export function apply(ctx, o = {}) {
  if (typeof document === 'undefined' || !init()) return false;
  const src = ctx.canvas;
  const W = src.width;
  const H = src.height;
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  gl.bindVertexArray(P.vao);
  gl.disable(gl.BLEND);
  gl.bindTexture(gl.TEXTURE_2D, P.base);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  // вниз: ½ с порогом, затем ¼, ⅛, 1/16
  let sw = W;
  let sh = H;
  let srcT = P.base;
  P.levels.forEach((L, i) => {
    const w = Math.max(1, Math.round(W / 2 ** (i + 1)));
    const h = Math.max(1, Math.round(H / 2 ** (i + 1)));
    sizeLevel(L, w, h);
    pass(P.down, srcT, sw, sh, L, (u) => gl.uniform1f(u.uThresh, i === 0 ? o.threshold ?? 0.55 : -1));
    srcT = L.t;
    sw = w;
    sh = h;
  });
  // вверх: шатёр со сложением в уровень выше
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = P.levels.length - 1; i > 0; i--) {
    const from = P.levels[i];
    pass(P.up, from.t, from.w, from.h, P.levels[i - 1]);
  }
  gl.disable(gl.BLEND);
  // итог
  const f = P.fin;
  gl.useProgram(f.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, P.base);
  gl.uniform1i(f.u.uBase, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, P.levels[0].t);
  gl.uniform1i(f.u.uBloom, 1);
  gl.uniform1f(f.u.uStrength, o.strength ?? 0.5);
  gl.uniform1f(f.u.uVig, o.vignette ?? 0.28);
  gl.uniform1f(f.u.uCA, o.ca ?? 0.006);
  gl.uniform2f(f.u.uAspect, W / Math.max(W, H), H / Math.max(W, H));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, H);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.activeTexture(gl.TEXTURE0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(cv, 0, 0);
  ctx.restore();
  return true;
}
