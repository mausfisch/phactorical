// Шейдер освещения (TZ-A5, задача 5). По буферу нормалей считает карту освещённости:
// направленный свет + рассеянный, мягкие тени от вертикальных граней, виньетка.
// Карта накладывается на цвет умножением. Без WebGL — выключено, игра рисуется как раньше.
import { getTheme } from './theme.js';

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uN;
uniform vec2 uTexel;
uniform vec3 uL;
uniform vec2 uShadowDir;
uniform float uAmb, uInt, uShadow, uShadowLen, uVig;
uniform vec3 uTint;
vec3 nrm(vec2 uv) { return texture2D(uN, uv).rgb * 2.0 - 1.0; }
void main() {
  vec3 n = nrm(vUv);
  float has = step(0.3, length(n));
  float diff = max(dot(normalize(n + vec3(0.0, 0.0, 0.0001)), uL), 0.0);
  float l = mix(1.0, uAmb + uInt * diff, has);
  if (has > 0.5 && n.z > 0.7) {
    float occ = 0.0;
    for (int i = 1; i <= 10; i++) {
      float d = float(i) / 10.0;
      vec3 m = nrm(vUv + uShadowDir * uTexel * uShadowLen * d);
      float vert = step(0.5, length(m.xy)) * (1.0 - step(0.5, m.z));
      occ += vert * (1.0 - d * 0.8);
    }
    l *= 1.0 - uShadow * min(1.0, occ / 3.5);
  }
  float r = distance(vUv, vec2(0.5));
  l *= 1.0 - uVig * smoothstep(0.45, 0.85, r);
  gl_FragColor = vec4(min(uTint * l, vec3(1.0)), 1.0);
}`;

let tried = false;
let ok = false;
let lost = false;
let canvas = null;
let gl = null;
let prog = null;
let tex = null;
let loc = {};

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

/** Создаёт WebGL-канвас вне документа. false — WebGL недоступен (или мы не в браузере). */
export function initLighting() {
  if (tried) return ok;
  tried = true;
  if (typeof document === 'undefined') return (ok = false);
  try {
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) return (ok = false);
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    for (const n of ['uN', 'uTexel', 'uL', 'uShadowDir', 'uAmb', 'uInt', 'uShadow', 'uShadowLen', 'uVig', 'uTint']) {
      loc[n] = gl.getUniformLocation(prog, n);
    }
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      lost = true;
    });
    ok = true;
  } catch (err) {
    console.warn('Освещение выключено:', err && err.message);
    ok = false;
  }
  return ok;
}

/** Освещение включено: тема разрешает, игрок не выключил (L), WebGL есть. */
export function lightingActive(state) {
  return ok && !lost && getTheme().light.enabled && !(state && state.settings && state.settings.lighting === false);
}

/**
 * Карта освещённости по буферу нормалей.
 * @param {HTMLCanvasElement} normalCanvas
 * @param {object} light theme.light
 * @returns {HTMLCanvasElement|null}
 */
export function renderLightMap(normalCanvas, light) {
  if (!ok || lost) return null;
  const w = normalCanvas.width;
  const h = normalCanvas.height;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, w, h);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, normalCanvas);
  const [lx, ly, lz] = light.dir;
  const len = Math.hypot(lx, ly, lz) || 1;
  // экранное направление к свету: мир (x, y) → экран (x − y, (x + y)/2), ось y экрана вниз, uv — вверх
  let sx = lx - ly;
  let sy = -(lx + ly) / 2;
  const sl = Math.hypot(sx, sy) || 1;
  sx /= sl;
  sy /= sl;
  gl.uniform1i(loc.uN, 0);
  gl.uniform2f(loc.uTexel, 1 / w, 1 / h);
  gl.uniform3f(loc.uL, lx / len, ly / len, lz / len);
  gl.uniform2f(loc.uShadowDir, sx, sy);
  gl.uniform1f(loc.uAmb, light.ambient);
  gl.uniform1f(loc.uInt, light.intensity);
  gl.uniform1f(loc.uShadow, light.shadow);
  gl.uniform1f(loc.uShadowLen, light.shadowLen);
  gl.uniform1f(loc.uVig, light.vignette);
  const t = light.tint || [1, 1, 1];
  gl.uniform3f(loc.uTint, t[0], t[1], t[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return canvas;
}
