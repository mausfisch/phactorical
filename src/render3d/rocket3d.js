// 3D-ракета космодрома (TZ-A12): тот же язык, что у деталей — фиолетовый лак с переливом,
// полосы двигателей в три ступени цвета (коралл → лаванда → мята по топливу), коралловый обтекатель.
// Рисуется рендерером scene3d в его холст; rocketScene кладёт картинку в свой 2D-кадр.
// Геометрия пересобирается, только когда меняется набор ступеней.

import * as scene3d from './scene3d.js';

const IRIS = ['#ff7a90', '#b28bff', '#6ee7d8'];
const ENGINE_IRIS = { solid: 0, kerolox: 1, hydrolox: 2 };
export const PX = 10; // единица сцены = 10 px чертежа
const ZOOM = 2.1; // во сколько раз 3D-ракета крупнее 2D-чертежа

/** Размеры ступеней в единицах сцены (как у 2D-чертежа: высота от топлива, ступени сужаются). */
export function stageDims(stages, from = 0) {
  return stages.slice(from).map((s, k) => ({ h: (30 + 0.6 * s.fuel) / PX, r: ((22 - k * 3) / 2 / PX) * 0.72, engine: s.engine }));
}

let R = null;

function build(T, stages, from) {
  const key = `${from}|${stages.map((s) => `${s.engine}:${s.fuel}`).join(',')}`;
  if (R && R.key === key) return R;
  if (R) R.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  const scene = R ? R.scene : new T.Scene();
  if (R) scene.remove(R.group);
  const group = new T.Group();
  const lacquer = new T.MeshPhysicalMaterial({
    color: '#3a3366', roughness: 0.28, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08,
    iridescence: 1, iridescenceIOR: 1.45, iridescenceThicknessMinimum: 240, iridescenceThicknessMaximum: 640, envMapIntensity: 2.2,
  });
  const dark = new T.MeshPhysicalMaterial({ color: '#1a1730', roughness: 0.4, metalness: 0.6, clearcoat: 0.6, envMapIntensity: 1.6 });
  const coral = new T.MeshPhysicalMaterial({ color: '#e8566a', roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.2, iridescence: 0.5, envMapIntensity: 0.9 });
  const glowOf = (c) => new T.MeshStandardMaterial({ color: '#000000', emissive: c, emissiveIntensity: 0.85, toneMapped: false });
  const hair = glowOf('#a99bff');
  hair.emissiveIntensity = 0.32;
  let y = 0;
  const dims = stageDims(stages, from);
  dims.forEach((d, i) => {
    // сопло-колокол
    const bell = new T.LatheGeometry([new T.Vector2(d.r * 0.32, 0), new T.Vector2(d.r * 0.5, -0.25), new T.Vector2(d.r * 0.72, -0.6)], 32);
    const noz = new T.Mesh(bell, dark);
    noz.position.y = y;
    group.add(noz);
    // корпус
    const body = new T.Mesh(new T.CylinderGeometry(d.r, d.r, d.h, 48, 1), lacquer);
    body.position.y = y + d.h / 2;
    group.add(body);
    // полосы двигателя: три кольца жёсткими ступенями
    const c0 = ENGINE_IRIS[d.engine] ?? 1;
    for (let k = 0; k < 3; k++) {
      const ring = new T.Mesh(new T.CylinderGeometry(d.r * 1.012, d.r * 1.012, 0.16, 48, 1, true), glowOf(IRIS[(c0 + k) % 3]));
      ring.position.y = y + 0.22 + k * 0.17;
      group.add(ring);
    }
    // риски баков: волосяные кольца
    const n = Math.max(2, Math.round(d.h / 2.2));
    for (let k = 1; k < n; k++) {
      const t = new T.Mesh(new T.TorusGeometry(d.r * 1.004, 0.012, 6, 48), hair);
      t.rotation.x = Math.PI / 2;
      t.position.y = y + 0.8 + ((d.h - 1.0) * k) / n;
      group.add(t);
    }
    // кабельный короб вдоль корпуса и панельные швы — масштаб и «инженерность»
    const race = new T.Mesh(new T.BoxGeometry(0.09, d.h * 0.78, 0.07), dark);
    race.position.set(0, y + d.h * 0.52, d.r + 0.03);
    group.add(race);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      const seam = new T.Mesh(new T.BoxGeometry(0.012, d.h * 0.86, 0.012), hair);
      seam.position.set(Math.sin(a) * d.r * 1.003, y + d.h * 0.52, Math.cos(a) * d.r * 1.003);
      group.add(seam);
    }
    // двигатели управления у верха ступени: четыре коробочки с коралловыми точками
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const box = new T.Mesh(new T.BoxGeometry(0.16, 0.18, 0.12), dark);
      box.position.set(Math.sin(a) * (d.r + 0.05), y + d.h - 0.35, Math.cos(a) * (d.r + 0.05));
      box.rotation.y = a;
      group.add(box);
    }
    // стабилизаторы у нижней ступени
    if (i === 0) {
      for (let k = 0; k < 4; k++) {
        const fin = new T.Mesh(new T.BoxGeometry(0.05, 1.3, 0.5), dark);
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        fin.position.set(Math.cos(a) * (d.r + 0.22), y + 0.6, Math.sin(a) * (d.r + 0.22));
        fin.rotation.y = -a;
        group.add(fin);
      }
    }
    y += d.h;
    // переходник к следующей (более узкой) ступени
    const next = dims[i + 1];
    const rTop = next ? next.r : d.r * 0.92;
    const cone = new T.Mesh(new T.CylinderGeometry(rTop, d.r, 0.3, 48, 1), dark);
    cone.position.y = y + 0.15;
    group.add(cone);
    y += 0.3;
  });
  // обтекатель: огива
  const rr = dims.length ? dims[dims.length - 1].r * 0.92 : 1;
  const pts = [];
  for (let k = 0; k <= 16; k++) {
    const t = k / 16;
    pts.push(new T.Vector2(rr * Math.sqrt(1 - t * t * 0.98), t * 3.2));
  }
  const nose = new T.Mesh(new T.LatheGeometry(pts, 48), coral);
  nose.position.y = y;
  group.add(nose);
  // шов створок обтекателя и кольцо стыка
  const seam = new T.Mesh(new T.TorusGeometry(rr * 1.01, 0.02, 6, 48), hair);
  seam.rotation.x = Math.PI / 2;
  seam.position.y = y + 0.05;
  group.add(seam);
  const split = new T.Mesh(new T.BoxGeometry(0.015, 2.6, rr * 2.02), dark);
  split.position.y = y + 1.2;
  group.add(split);
  y += 3.2;
  scene.add(group);
  if (!R) {
    const key1 = new T.DirectionalLight('#fff4ee', 2.6);
    key1.position.set(-4, 6, 6);
    const rim = new T.DirectionalLight('#9d8cff', 2.4);
    rim.position.set(5, 2, -4);
    const fill = new T.HemisphereLight('#b9b0ff', '#0b0912', 0.7);
    scene.add(key1, rim, fill);
  }
  const cam = R ? R.cam : new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  R = { key, scene, group, cam, height: y, width: (dims.length ? dims[0].r : 1) * 2 + 1.4 };
  return R;
}

/**
 * Картинка ракеты: холст и якорь — точка низа (середина нижнего сопла) в css-пикселях холста.
 * @returns {{ canvas, w, h, ax, ay } | null}
 */
export function renderRocket(stages, from, t) {
  const T = scene3d.three();
  if (!T || !stages.length) return null;
  const r = build(T, stages, from);
  const K = PX * ZOOM;
  const w = Math.ceil(r.width * K + 24);
  const h = Math.ceil((r.height + 1.2) * K + 16);
  const cam = r.cam;
  // вид сбоку чуть сверху; ракета медленно вращается вокруг оси — играет перелив лака
  cam.left = -w / 2 / K;
  cam.right = w / 2 / K;
  cam.top = (h - 8) / K - 0.8;
  cam.bottom = -0.8 - 8 / K;
  cam.updateProjectionMatrix();
  cam.position.set(0, 3, 30);
  cam.lookAt(0, 0, 0);
  r.group.rotation.y = t * 0.5;
  const canvas = scene3d.renderScene(r.scene, cam, w, h);
  if (!canvas) return null;
  return { canvas, w, h, ax: w / 2, ay: h - 8 - 0.8 * K };
}
