// 3D-сцена деталей на three.js (TZ-A12). Рисует в свой WebGL-холст; renderer.js кладёт картинку
// в 2D-кадр между землёй с полем и оверлеем — проекция совпадает с iso.toScreen до пикселя.
//
// Наш 2D-мир — зеркальный относительно правой системы координат с осью Z вверх (экран: x − y вправо,
// x + y вниз). Поэтому весь мир лежит в группе с матрицей (x, y, z) → (y, x, z): three.js сам
// переворачивает обход граней при отрицательном определителе, а камера стоит у (1, 1, 1) как обычная.
//
// three.js грузится динамически (import в функции): модуль импортируется в Node без ошибок.

import { primsToInstances, TORUS_RATIOS } from './prims.js';
import { getTheme, materialFor, shade } from '../render/theme.js';

const KX = 32 * Math.SQRT2; // px на единицу «вправо» при zoom 1
const KY = 16 * Math.sqrt(6); // px на единицу «вверх»
const CAP0 = 256;

let T = null;
let S = null;
let loading = false;
let failed = false;

/** Готова ли сцена (three.js загружен, WebGL есть). */
export function ready() {
  return !!S;
}

export function unavailable() {
  return failed;
}

/** Начать загрузку three.js (один раз). */
export function ensure() {
  if (S || loading || failed || typeof document === 'undefined') return;
  loading = true;
  import('../vendor/three.min.js')
    .then((mod) => {
      T = mod;
      init();
    })
    .catch((e) => {
      failed = true;
      if (typeof console !== 'undefined') console.warn('3D выключено:', e && e.message);
    })
    .finally(() => { loading = false; });
}

function envMap(renderer) {
  // «Студия» постеров: тёмная комната с тремя цветными софтбоксами — коралл, лаванда, мята.
  // Отражения в лаке тёмных тел дают переливчатые блики.
  const scene = new T.Scene();
  scene.background = new T.Color('#07060b');
  const box = (color, intensity, w, h, pos, look) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(intensity), side: T.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    scene.add(m);
  };
  box('#ff7a90', 3.2, 6, 2.2, [-7, 2, 5], [0, 0, 0]);
  box('#b28bff', 2.6, 9, 3, [2, -2, 9], [0, 0, 0]);
  box('#6ee7d8', 2.8, 5, 2.5, [6, 6, 3], [0, 0, 0]);
  box('#ffffff', 1.4, 3, 3, [8, -6, 6], [0, 0, 0]);
  const pm = new T.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.035);
  pm.dispose();
  return rt.texture;
}

/** Искра: светится своим цветом (≈ 70 %), но лепится светом — диск читается как объём, а не наклейка. */
function glowMaterial() {
  const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28, metalness: 0, envMapIntensity: 0.6 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n totalEmissiveRadiance = vColor.rgb * 0.72;\n#endif',
    );
  };
  return m;
}

function init() {
  try {
    const canvas = document.createElement('canvas');
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new T.Scene();
    scene.environment = envMap(renderer);
    const world = new T.Group();
    world.matrixAutoUpdate = false;
    world.matrix.set(0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); // (x, y, z) → (y, x, z)
    scene.add(world);
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 400);
    camera.up.set(0, 0, 1);

    // свет: ключевой сверху-слева-сзади (тени ложатся к зрителю и вправо), контровой холодный, заполняющий
    const key = new T.DirectionalLight('#fff4ee', 2.8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.015;
    key.shadow.radius = 4;
    world.add(key, key.target);
    const rim = new T.DirectionalLight('#9d8cff', 2.6);
    world.add(rim, rim.target);
    const hemi = new T.HemisphereLight('#b9b0ff', '#0b0912', 0.55);
    hemi.position.set(0, 0, 1);
    world.add(hemi);

    // ловушка теней: прозрачный пол, на котором видны только тени
    const catcher = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ color: '#05040a', opacity: 0.55 }));
    catcher.receiveShadow = true;
    world.add(catcher);

    const geos = {
      cyl: new T.CylinderGeometry(1, 1, 1, 18, 1, false),
      sph: new T.SphereGeometry(1, 16, 12),
      box: new T.BoxGeometry(1, 1, 1),
    };
    TORUS_RATIOS.forEach((r, i) => { geos[`tor:${i}`] = new T.TorusGeometry(1, r, 10, 40); });
    const mats = {
      // тёмное тело: лак и тонкая плёнка — перелив коралл → лаванда → мята в отражениях студии
      body: new T.MeshPhysicalMaterial({
        color: '#ffffff', roughness: 0.3, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08,
        iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessMinimum: 220, iridescenceThicknessMaximum: 620, envMapIntensity: 2.4,
      }),
      // искры энергии: светятся сами, их подхватывает свечение кадра
      glow: glowMaterial(),
    };
    S = { canvas, renderer, scene, world, camera, key, rim, catcher, geos, mats, pools: new Map(), colors: new Map(), board: '' };
  } catch (e) {
    failed = true;
    S = null;
    if (typeof console !== 'undefined') console.warn('3D выключено:', e && e.message);
  }
}

function pool(shape, cls) {
  const k = `${shape}|${cls}`;
  let p = S.pools.get(k);
  if (!p) {
    p = { shape, cls, mesh: null, cap: 0, n: 0 };
    S.pools.set(k, p);
    grow(p, CAP0);
  }
  return p;
}

function grow(p, cap) {
  const mesh = new T.InstancedMesh(S.geos[p.shape], S.mats[p.cls], cap);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.castShadow = true;
  mesh.receiveShadow = p.cls === 'body';
  mesh.frustumCulled = false;
  if (p.mesh) {
    mesh.instanceMatrix.array.set(p.mesh.instanceMatrix.array.subarray(0, p.n * 16));
    mesh.instanceColor.array.set(p.mesh.instanceColor.array.subarray(0, p.n * 3));
    S.world.remove(p.mesh);
    p.mesh.dispose();
  }
  S.world.add(mesh);
  p.mesh = mesh;
  p.cap = cap;
}

// Тёмные тона «фигуры» в 2D почти чёрные; в 3D им нужны полутона, иначе не видно ни света, ни перелива.
// Три ступени тела (тень, полутон, свет) → три фиолетовых тона той же ступенчатой гаммы.
const BODY3D = { '#0b0912': '#1c1736', '#161229': '#29224f', '#221c40': '#3a3172' };
function rgb(hex, cls) {
  const k = `${hex}|${cls}`;
  let c = S.colors.get(k);
  if (!c) {
    const col = new T.Color();
    col.setStyle(cls === 'body' ? BODY3D[hex.toLowerCase()] || hex : hex);
    c = [col.r, col.g, col.b];
    S.colors.set(k, c);
  }
  return c;
}

const sink = {
  add(shape, cls, m, color) {
    const p = pool(shape, cls);
    if (p.n >= p.cap) grow(p, p.cap * 2);
    p.mesh.instanceMatrix.array.set(m, p.n * 16);
    const c = rgb(color, cls);
    const a = p.mesh.instanceColor.array;
    a[p.n * 3] = c[0];
    a[p.n * 3 + 1] = c[1];
    a[p.n * 3 + 2] = c[2];
    p.n++;
  },
};

/** Цвет и класс материала по имени (как theme.materialFor), с боковой гранью на ступень темнее. */
export function materialResolver(opts, theme = getTheme()) {
  const cache = new Map();
  const figure = new Set(theme.figure || []);
  const one = (m) => {
    const base = m.mix != null && m.mix > 0.5 ? m.base2 : m.base;
    const hex = toHex(base);
    return { color: hex, cls: figure.has(m.base) ? 'body' : 'glow' };
  };
  return (name) => {
    let r = cache.get(name);
    if (r) return r;
    const top = one(materialFor(name, opts, theme));
    let side;
    if (theme.energy && name[0] === 'e' && (name.length === 1 || name[1] === '+' || name[1] === '-')) {
      const off = name.length > 1 ? Number(name.slice(1)) : 0;
      side = one(materialFor(`e${off - 1 >= 0 ? '+' : ''}${off - 1}`, opts, theme));
    } else side = { color: toHex(shade(top.color, 0.62)), cls: top.cls };
    r = { ...top, side };
    cache.set(name, r);
    return r;
  };
}

/** '#rgb', '#rrggbb', 'rgb(…)', 'rgba(…)' → '#rrggbb' (без альфы). */
export function toHex(c) {
  if (typeof c !== 'string') return '#888888';
  if (c[0] === '#') {
    if (c.length === 4) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
    return c.slice(0, 7);
  }
  const m = /rgba?\(([^)]+)\)/.exec(c);
  if (!m) return '#888888';
  const [r, g, b] = m[1].split(',').map((v) => Math.max(0, Math.min(255, Math.round(Number(v)))));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function syncBoard(state) {
  const { w, h } = state.grid;
  const k = `${w}x${h}`;
  if (S.board === k) return;
  S.board = k;
  S.catcher.scale.set(w + 2, h + 2, 1);
  S.catcher.position.set(w / 2, h / 2, 0.002);
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.hypot(w, h) * 0.6 + 2;
  S.key.position.set(cx - 9, cy - 5, 16);
  S.key.target.position.set(cx, cy, 0);
  const sc = S.key.shadow.camera;
  sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 60;
  sc.updateProjectionMatrix();
  S.rim.position.set(cx - 6, cy + 10, 6);
  S.rim.target.position.set(cx, cy, 0);
}

/**
 * Нарисовать детали. fill(sink, resolve) раскладывает детали: для каждой — primsToInstances.
 * @returns HTMLCanvasElement | null
 */
export function render(state, W, H, fill) {
  if (!S) return null;
  const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
  if (S.W !== W || S.H !== H || S.dpr !== dpr) {
    S.renderer.setPixelRatio(dpr);
    S.renderer.setSize(W, H, false);
    S.W = W;
    S.H = H;
    S.dpr = dpr;
  }
  syncBoard(state);
  const cam = state.camera;
  const z = cam.zoom;
  const c = S.camera;
  c.left = -W / (2 * KX * z);
  c.right = W / (2 * KX * z);
  c.top = H / (2 * KY * z);
  c.bottom = -H / (2 * KY * z);
  c.updateProjectionMatrix();
  // в пространстве three цель — (y, x, 0) из-за зеркала мира
  c.position.set(cam.y + 100, cam.x + 100, 100);
  c.lookAt(cam.y, cam.x, 0);
  for (const p of S.pools.values()) p.n = 0;
  fill(sink);
  for (const p of S.pools.values()) {
    p.mesh.count = p.n;
    p.mesh.instanceMatrix.needsUpdate = true;
    p.mesh.instanceColor.needsUpdate = true;
  }
  S.renderer.render(S.scene, c);
  return S.canvas;
}

export { primsToInstances };
