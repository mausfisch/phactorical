// Вид улучшений на модели (TZ-A13): кольца подшипников у портов, закалённые пояса стали 40Х,
// рёбра охлаждения вдоль оси. Примитивы — в локальной системе клетки (u вперёд, v вправо, z вверх).
import { COMPONENTS } from '../../components.js';
import { modsOf } from '../../upgrades.js';

const AXIS_Z = 0.3; // ось валов (kit.RZ)
const SIDE = { F: [1, 0, 'u'], B: [-1, 0, 'u'], R: [0, 1, 'v'], L: [0, -1, 'v'] };

/** Примитивы улучшений детали (пусто, если улучшений нет). */
export function upgradePrims(tile) {
  const mods = modsOf(tile);
  if (!mods.length) return [];
  const def = COMPONENTS[tile.type];
  const sides = def && def.mech ? Object.keys(def.mech.ports) : [];
  const main = SIDE[sides[0]] || SIDE.F;
  const out = [];
  const along = (t) => (main[2] === 'u' ? [t, 0, AXIS_Z] : [0, t, AXIS_Z]);
  for (const id of mods) {
    if (id === 'bearings') {
      for (const s of sides) {
        const [du, dv, plane] = SIDE[s];
        out.push({ k: 'ring', c: [du * 0.4, dv * 0.4, AXIS_Z], r: 0.105, w: 0.03, plane, mat: 'e+1' });
        out.push({ k: 'ring', c: [du * 0.4, dv * 0.4, AXIS_Z], r: 0.075, w: 0.018, plane, mat: 'e+2' });
      }
    } else if (id === 'alloy') {
      for (const t of [-0.16, 0.16]) out.push({ k: 'ring', c: along(t), r: 0.09, w: 0.03, plane: main[2], mat: 'metal' });
    } else if (id === 'fins') {
      for (let i = 0; i < 5; i++) out.push({ k: 'disc', c: along(-0.22 + i * 0.11), r: 0.145, h: 0.014, plane: main[2], mat: 'e' });
    } else if (id === 'carbide') {
      // твёрдосплавные зубья: тёмные кольца на коронке бура
      for (const z of [0.12, 0.2]) out.push({ k: 'ring', c: [0, 0, z], r: 0.13, w: 0.025, plane: 'z', mat: 'e+2' });
    } else if (id === 'buckets') {
      // ковши: светлый обод колеса
      out.push({ k: 'ring', c: [0, 0, 0.45], r: 0.36, w: 0.03, plane: 'u', mat: 'e+1' });
    } else if (id === 'airfoil') {
      // профиль: обтекатель ступицы
      out.push({ k: 'disc', c: [0, 0, 0.7], r: 0.09, h: 0.06, plane: 'u', mat: 'e+1' });
    }
  }
  return out;
}
