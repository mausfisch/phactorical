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
let wanted = null; // null — ещё не решено: смотрим адрес (?renderer=3d)
const readyHooks = [];

/** Хочет ли игра 3D (настройка renderer); выставляет renderer.syncTheme. */
export function setWanted(v) {
  wanted = !!v;
  if (wanted) ensure();
}
export function isWanted() {
  if (wanted === null) {
    let q = null;
    try { q = globalThis.location ? new URLSearchParams(location.search).get('renderer') : null; } catch { /* Node */ }
    wanted = q !== '2d'; // 3D по умолчанию (TZ-A12 T7); ?renderer=2d — прежний художник
    if (wanted) ensure();
  }
  return wanted && !failed;
}
/** Вызвать fn, когда сцена будет готова (значки перерисуются в 3D). */
export function onReady(fn) {
  readyHooks.push(fn);
}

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
      if (S) for (const fn of readyHooks) { try { fn(); } catch (e) { /* значки — не повод ронять игру */ } }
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
      '#include <emissivemap_fragment>\n#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n totalEmissiveRadiance = vColor.rgb * 0.55;\n#endif',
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
    const hemi = new T.HemisphereLight('#b9b0ff', '#0b0912', 0.9);
    hemi.position.set(0, 0, 1);
    world.add(hemi);

    // огоньки работающих деталей: 6 точечных источников цвета энергии (самые мощные детали кадра)
    const points = [];
    for (let i = 0; i < 8; i++) {
      const L = new T.PointLight('#6ee7d8', 0, 3.2, 2);
      world.add(L);
      points.push(L);
    }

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
        color: '#ffffff', roughness: 0.4, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.1,
        iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessMinimum: 220, iridescenceThicknessMaximum: 620, envMapIntensity: 2.4,
      }),
      // искры энергии: светятся сами, их подхватывает свечение кадра
      glow: glowMaterial(),
      // призрак (инструмент, удалённое): полупрозрачное стекло цвета подсказки, без теней
      ghost: new T.MeshPhysicalMaterial({
        color: '#ffffff', roughness: 0.15, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false,
        clearcoat: 1, iridescence: 0.6, envMapIntensity: 1.6,
      }),
    };
    S = { canvas, renderer, scene, world, main: makeWorld(world), camera, key, rim, catcher, points, geos, mats, colors: new Map(), board: '' };
  } catch (e) {
    failed = true;
    S = null;
    if (typeof console !== 'undefined') console.warn('3D выключено:', e && e.message);
  }
}

/** «Мир» экземпляров: группа в сцене и пулы InstancedMesh по паре фигура × класс. */
function makeWorld(group) {
  return { group, pools: new Map() };
}

function pool(w, shape, cls) {
  const k = `${shape}|${cls}`;
  let p = w.pools.get(k);
  if (!p) {
    p = { w, shape, cls, mesh: null, cap: 0, n: 0 };
    w.pools.set(k, p);
    grow(p, CAP0);
  }
  return p;
}

function grow(p, cap) {
  const mesh = new T.InstancedMesh(S.geos[p.shape], S.mats[p.cls], cap);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.castShadow = p.cls !== 'ghost';
  if (p.cls === 'ghost') mesh.renderOrder = 2;
  mesh.receiveShadow = p.cls === 'body';
  mesh.frustumCulled = false;
  if (p.mesh) {
    mesh.instanceMatrix.array.set(p.mesh.instanceMatrix.array.subarray(0, p.n * 16));
    mesh.instanceColor.array.set(p.mesh.instanceColor.array.subarray(0, p.n * 3));
    p.w.group.remove(p.mesh);
    p.mesh.dispose();
  }
  p.w.group.add(mesh);
  p.mesh = mesh;
  p.cap = cap;
}

/** Заполнить мир экземплярами: fill(sink). */
function fillWorld(w, fill) {
  for (const p of w.pools.values()) p.n = 0;
  const sink = {
    add(shape, cls, m, color) {
      const p = pool(w, shape, cls);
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
  fill(sink);
  for (const p of w.pools.values()) {
    p.mesh.count = p.n;
    p.mesh.instanceMatrix.needsUpdate = true;
    p.mesh.instanceColor.needsUpdate = true;
  }
}

// Тёмные тона «фигуры» в 2D почти чёрные; в 3D им нужны полутона, иначе не видно ни света, ни перелива.
// Три ступени тела (тень, полутон, свет) → три фиолетовых тона той же ступенчатой гаммы.
const BODY3D = { '#0b0912': '#3a3460', '#161229': '#4b4380', '#221c40': '#5e54a6' };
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

/** Все примитивы — классом «призрак» одного цвета. */
export function ghostResolver(color) {
  const r = { color, cls: 'ghost', side: { color, cls: 'ghost' } };
  return () => r;
}

/** Обёртка: сдвиг экземпляров в мире (тряска отказа). */
export function offsetSink(base, dx, dy) {
  return {
    add(shape, cls, m, color) {
      m[12] += dx;
      m[13] += dy;
      base.add(shape, cls, m, color);
    },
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
/**
 * @param lights [{ x, y, s, pink }] — источники поля (field.fieldSources); берутся 6 сильнейших
 */
export function render(state, W, H, fill, level = 0, lights = []) {
  if (!S) return null;
  // адаптивное качество (TZ-A9): «Среднее» — пиксель 1:1, «Низкое» — ещё и без теней
  const dpr = level >= 1 ? 1 : Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
  const shadows = level < 2;
  if (S.renderer.shadowMap.enabled !== shadows) {
    S.renderer.shadowMap.enabled = shadows;
    S.catcher.visible = shadows;
    for (const m of Object.values(S.mats)) m.needsUpdate = true;
  }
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
  const top = lights.length > 8 ? [...lights].sort((a, b) => b.s * b.r - a.s * a.r).slice(0, 8) : lights;
  S.points.forEach((L, i) => {
    const q = top[i];
    if (!q) {
      L.intensity = 0;
      return;
    }
    L.position.set(q.x, q.y, q.lamp ? 0.95 : 0.7);
    L.color.set(q.lamp ? '#efe6ff' : q.pink ? '#ff5c8a' : '#7fe8dc');
    L.intensity = 1.6 * q.s;
    L.distance = 1.2 + q.r * 1.1;
  });
  fillWorld(S.main, fill);
  S.renderer.render(S.scene, c);
  return S.canvas;
}

// ───────────── мастерская (TZ-A13): деталь крупно на подиуме, перспектива, своё освещение ─────────────

function initStudio() {
  const scene = new T.Scene();
  scene.environment = S.scene.environment;
  const group = new T.Group();
  group.matrixAutoUpdate = false;
  group.matrix.copy(S.world.matrix); // то же зеркало (x, y) → (y, x), что у мира
  scene.add(group);
  const key = new T.DirectionalLight('#fff4ee', 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.01;
  group.add(key, key.target);
  const rim = new T.DirectionalLight('#9d8cff', 2.6);
  group.add(rim, rim.target);
  const coral = new T.PointLight('#ff7a90', 5, 9, 2);
  group.add(coral);
  const hemi = new T.HemisphereLight('#b9b0ff', '#2a2440', 1.3);
  hemi.position.set(0, 0, 1);
  group.add(hemi);
  // подиум: лаковый диск, светящаяся кромка, кольца с рисками — приборный вид постеров
  const ped = new T.Group();
  const top = new T.Mesh(new T.CylinderGeometry(1, 1, 0.16, 96).rotateX(Math.PI / 2), new T.MeshPhysicalMaterial({
    color: '#151225', roughness: 0.62, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.45,
  }));
  top.position.z = -0.08;
  top.receiveShadow = true;
  ped.add(top);
  const lav = new T.MeshBasicMaterial({ color: '#a99bff', toneMapped: false });
  const lavDim = new T.MeshBasicMaterial({ color: '#5d51a8', toneMapped: false });
  const rimRing = new T.Mesh(new T.TorusGeometry(1, 0.008, 6, 128), lav);
  ped.add(rimRing);
  for (const r of [0.66, 0.33]) {
    const ring = new T.Mesh(new T.TorusGeometry(r, 0.003, 4, 96), lavDim);
    ring.position.z = 0.002;
    ped.add(ring);
  }
  const tick = new T.BoxGeometry(0.004, 0.05, 0.004);
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const m = new T.Mesh(tick, i % 6 === 0 ? lav : lavDim);
    m.position.set(Math.cos(a) * 0.94, Math.sin(a) * 0.94, 0.003);
    m.rotation.z = a + Math.PI / 2;
    m.scale.y = i % 6 === 0 ? 1.6 : 1;
    ped.add(m);
  }
  group.add(ped);
  const camera = new T.PerspectiveCamera(28, 1, 0.05, 200);
  camera.up.set(0, 0, 1);
  S.studio = { scene, world: makeWorld(group), key, rim, coral, ped, camera };
}

/**
 * Нарисовать мастерскую. view: { target: [x, y, z] (мир), radius (клетки), yaw, pitch, dist }.
 * @returns холст или null
 */
export function renderStudio(w, h, fill, view) {
  if (!S) return null;
  if (!S.studio) initStudio();
  const st = S.studio;
  const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
  if (S.W !== w || S.H !== h || S.dpr !== dpr) {
    S.renderer.setPixelRatio(dpr);
    S.renderer.setSize(w, h, false);
    S.W = w;
    S.H = h;
    S.dpr = dpr;
  }
  if (!S.renderer.shadowMap.enabled) S.renderer.shadowMap.enabled = true;
  const [tx, ty, tz] = view.target;
  const R = view.radius;
  st.ped.position.set(tx, ty, 0);
  st.ped.scale.set(R, R, 1);
  st.key.position.set(tx - 3, ty - 2, 5);
  st.key.target.position.set(tx, ty, 0);
  const sc = st.key.shadow.camera;
  sc.left = -R - 0.5; sc.right = R + 0.5; sc.top = R + 0.5; sc.bottom = -R - 0.5; sc.near = 0.5; sc.far = 20;
  sc.updateProjectionMatrix();
  st.rim.position.set(tx + 3, ty - 4, 3);
  st.rim.target.position.set(tx, ty, 0);
  st.coral.position.set(tx - 2.2, ty + 1.8, 1.4);
  const c = st.camera;
  c.aspect = w / h;
  c.updateProjectionMatrix();
  // в пространстве three цель — (y, x, z) из-за зеркала мира
  const d = view.dist;
  const cp = Math.cos(view.pitch);
  c.position.set(ty + d * cp * Math.cos(view.yaw), tx + d * cp * Math.sin(view.yaw), tz + d * Math.sin(view.pitch));
  c.lookAt(ty, tx, tz);
  fillWorld(st.world, fill);
  S.renderer.render(st.scene, c);
  return S.canvas;
}

/** three.js (после загрузки) — для других 3D-картинок (ракета). */
export function three() {
  return S ? T : null;
}

/**
 * Нарисовать чужую сцену тем же рендерером (окружение студии подставляется) в холст w×h css-пикселей.
 * Следующий кадр уровня сам вернёт свой размер.
 */
export function renderScene(scene, camera, w, h) {
  if (!S) return null;
  const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
  if (S.W !== w || S.H !== h || S.dpr !== dpr) {
    S.renderer.setPixelRatio(dpr);
    S.renderer.setSize(w, h, false);
    S.W = w;
    S.H = h;
    S.dpr = dpr;
  }
  if (!scene.environment) scene.environment = S.scene.environment;
  S.renderer.render(scene, camera);
  return S.canvas;
}

/**
 * Значок детали size×size в ctx: та же сцена, своя камера на клетку (0, 0), кадр — в углу холста.
 * Раскладка значка (центр клетки на высоте 0,72·size) — как у 2D drawIcon.
 */
export function renderIcon(ctx, size, fill, height = 1.5) {
  if (!S) return false;
  const r = S.renderer;
  if (!S.W) {
    const dpr = Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);
    r.setPixelRatio(dpr);
    r.setSize(256, 256, false);
    S.W = 256;
    S.H = 256;
    S.dpr = dpr;
  }
  fillWorld(S.main, fill);
  // кадр по высоте модели: ромб клетки 64·z px в ширину, модель (32 + 16·h)·z в высоту — вписать в 88 %
  const z = (0.88 * size) / Math.max(64, 32 + 16 * height);
  const ay = 0.5 + (8 * height * z) / size; // центр земли ниже середины на половину высоты модели
  const cam = S.iconCam || (S.iconCam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 400));
  cam.up.set(0, 0, 1);
  cam.left = -size / (2 * KX * z);
  cam.right = size / (2 * KX * z);
  cam.top = (ay * size) / (KY * z);
  cam.bottom = -((1 - ay) * size) / (KY * z);
  cam.updateProjectionMatrix();
  cam.position.set(0.5 + 100, 0.5 + 100, 100);
  cam.lookAt(0.5, 0.5, 0);
  for (const L of S.points) L.intensity = 0;
  const catcher = S.catcher.visible;
  S.catcher.visible = false;
  r.setScissorTest(true);
  r.setScissor(0, 0, size, size);
  r.setViewport(0, 0, size, size);
  r.render(S.scene, cam);
  r.setScissorTest(false);
  r.setViewport(0, 0, S.W, S.H);
  S.catcher.visible = catcher;
  const px = size * S.dpr;
  ctx.drawImage(S.canvas, 0, S.canvas.height - px, px, px, 0, 0, size, size);
  return true;
}

export { primsToInstances };
