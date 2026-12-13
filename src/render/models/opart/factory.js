// Модели завода (TZ-B9): печь, электролизёр, прокатный и волочильный станы, сборщик, генератор,
// опора ЛЭП, блоки ТЭЦ. Язык «Оп-арта»: капсулы, диски, кольца, риски, точки-узлы.
import { RZ, rod, port, lamp } from './kit.js';

const TAU = Math.PI * 2;
const on = (ctx) => ctx && ctx.res && (ctx.res.status === 'ok' || ctx.res.status === 'starved' || ctx.res.status === 'low_power');
const base = (r = 0.12, mat = 'e-2') => ({ k: 'slab', u: [-0.42, 0.42], v: [-0.42, 0.42], z: [0, 0.08], r, mat, outline: 'e' });

export const smelter = {
  height: 2.2,
  prims(p, a, ctx) {
    const hot = on(ctx);
    const out = [
      base(),
      ...rod('B', 0.32),
      { k: 'ring', plane: 'u', c: [-0.3, 0, RZ], r: 0.16, w: 0.05, ticks: 8, phase: a.phase, mat: 'e+1' }, // воздуходувка
      { k: 'disc', c: [0.04, 0, 1.5], r: 0.3, h: 1.4, plane: 'h', mat: 'e-1' }, // шахта печи
      { k: 'ring', c: [0.04, 0, 0.55], r: 0.31, w: 0.035, plane: 'h', mat: 'e' },
      { k: 'ring', c: [0.04, 0, 1.0], r: 0.31, w: 0.035, plane: 'h', mat: 'e' },
      { k: 'ring', c: [0.04, 0, 1.45], r: 0.31, w: 0.035, plane: 'h', mat: 'e+1' },
      { k: 'disc', c: [0.04, 0, 1.62], r: 0.2, h: 0.12, plane: 'h', mat: 'e' },
      { k: 'capsule', a: [0.04, 0, 1.6], b: [0.04, 0, 2.15], w: 0.1, mat: 'e-1' }, // труба
      { k: 'capsule', a: [-0.26, 0, RZ], b: [-0.12, 0, 0.6], w: 0.07, mat: 'e' }, // фурма
      { k: 'capsule', a: [0.3, 0, 0.42], b: [0.5, 0, 0.16], w: 0.07, mat: 'e' }, // лоток
      port('L', 0.16, 'e+1'),
      port('R', 0.16, 'e+1'),
    ];
    // окно лётки: горит, когда идёт плавка (пульс с временем)
    const k = hot ? 0.06 + 0.015 * Math.sin((a.t || 0) * 5) : 0.045;
    out.push({ k: 'dot', c: [0.34, 0, 0.5], r: k, mat: hot ? 'e+2' : 'e-1' }, ...lamp(-0.3, 0.3, 0.1, ctx, a));
    return out;
  },
  anchors: () => ({ top: [0, 0, 2.2] }),
};

export const electrolyzer = {
  height: 1.3,
  prims(p, a, ctx) {
    const live = on(ctx);
    const out = [
      { k: 'slab', u: [-0.42, 0.42], v: [-0.38, 0.38], z: [0, 0.55], r: 0.08, mat: 'e-1', outline: 'e+1' }, // ванна
    ];
    for (let i = -1; i <= 1; i++) {
      out.push({ k: 'capsule', a: [i * 0.22, -0.13, 0.45], b: [i * 0.22, -0.13, 1.0], w: 0.07, mat: 'e' }); // анод
      out.push({ k: 'capsule', a: [i * 0.22, 0.13, 0.45], b: [i * 0.22, 0.13, 1.0], w: 0.05, mat: 'e+1' }); // катод
    }
    out.push({ k: 'capsule', a: [-0.36, -0.13, 1.02], b: [0.36, -0.13, 1.02], w: 0.05, mat: 'e+2' }); // шины
    out.push({ k: 'capsule', a: [-0.36, 0.13, 1.02], b: [0.36, 0.13, 1.02], w: 0.05, mat: 'e+2' });
    if (live) {
      // пузырьки у электродов: поднимаются с периодом 1,2 с
      for (let i = 0; i < 6; i++) {
        const f = ((a.t || 0) / 1.2 + i / 6) % 1;
        out.push({ k: 'dot', c: [-0.3 + (i % 3) * 0.3, (i < 3 ? -1 : 1) * 0.06, 0.55 + f * 0.12], r: 0.025, mat: 'e+2' });
      }
    }
    out.push(port('L', 0.08, 'e+1'), port('R', 0.08, 'e+1'), port('B', 0.08, 'e+1'), ...lamp(0.35, 0.32, 0.6, ctx, a));
    return out;
  },
  anchors: () => ({ top: [0, 0, 1.3] }),
};

export const rollmill = {
  height: 1.2,
  prims(p, a) {
    const out = [
      base(0.08),
      ...rod('B', 0.3),
      { k: 'slab', u: [-0.18, 0.18], v: [-0.44, -0.34], z: [0.08, 0.9], r: 0.04, mat: 'e-1', outline: 'e' }, // станины
      { k: 'slab', u: [-0.18, 0.18], v: [0.34, 0.44], z: [0.08, 0.9], r: 0.04, mat: 'e-1', outline: 'e' },
      { k: 'capsule', a: [0, -0.34, 0.66], b: [0, 0.34, 0.66], w: 0.22, mat: 'e' }, // верхний валок
      { k: 'capsule', a: [0, -0.34, 0.32], b: [0, 0.34, 0.32], w: 0.22, mat: 'e' }, // нижний валок
      { k: 'ring', plane: 'v', c: [0, 0.35, 0.66], r: 0.1, w: 0.025, ticks: 6, phase: -a.phase, mat: 'e+1' },
      { k: 'ring', plane: 'v', c: [0, 0.35, 0.32], r: 0.1, w: 0.025, ticks: 6, phase: a.phase, mat: 'e+1' },
      { k: 'capsule', a: [0.12, -0.2, 0.49], b: [0.5, -0.2, 0.49], w: 0.03, mat: 'e+2' }, // лист выходит
      { k: 'capsule', a: [0.12, 0.2, 0.49], b: [0.5, 0.2, 0.49], w: 0.03, mat: 'e+2' },
      port('L', 0.1, 'e+1'),
      port('R', 0.1, 'e+1'),
    ];
    return out;
  },
  anchors: () => ({ top: [0, 0, 1.2] }),
};

export const wiredraw = {
  height: 1.0,
  prims(p, a) {
    const out = [
      base(0.1),
      ...rod('B', 0.28),
      { k: 'disc', c: [0.08, 0, 0.82], r: 0.26, h: 0.5, plane: 'h', mat: 'e-1' }, // тяговый барабан
      { k: 'ring', c: [0.08, 0, 0.83], r: 0.2, w: 0.03, ticks: 10, phase: a.phase, plane: 'h', mat: 'e+1' },
      { k: 'slab', u: [-0.4, -0.22], v: [-0.12, 0.12], z: [0.08, 0.5], r: 0.04, mat: 'e', outline: 'e+1' }, // фильера
    ];
    for (let i = 0; i < 3; i++) out.push({ k: 'ring', c: [0.08, 0, 0.42 + i * 0.12], r: 0.27, w: 0.018, plane: 'h', mat: 'e+2' }); // витки провода
    out.push({ k: 'path', pts: [[-0.3, 0, 0.42], [-0.05, -0.2, 0.42]], w: 0.018, mat: 'e+2', smooth: false });
    out.push(port('L', 0.1, 'e+1'), port('R', 0.1, 'e+1'));
    return out;
  },
  anchors: () => ({ top: [0, 0, 1.0] }),
};

export const assembler = {
  height: 1.6,
  prims(p, a, ctx) {
    const live = on(ctx);
    const out = [base(0.12)];
    for (const [u, v] of [[-0.36, -0.32], [0.36, -0.32], [0.36, 0.32], [-0.36, 0.32]]) out.push({ k: 'capsule', a: [u, v, 0.08], b: [u, v, 1.4], w: 0.05, mat: 'e-1' });
    out.push({ k: 'capsule', a: [-0.36, -0.32, 1.4], b: [0.36, -0.32, 1.4], w: 0.05, mat: 'e' });
    out.push({ k: 'capsule', a: [-0.36, 0.32, 1.4], b: [0.36, 0.32, 1.4], w: 0.05, mat: 'e' });
    out.push({ k: 'slab', u: [-0.2, 0.2], v: [-0.16, 0.16], z: [0.08, 0.36], r: 0.05, mat: 'e', outline: 'e+1' }); // стол
    // манипулятор: колонна, плечо, кисть — качается, пока есть работа и ток
    const t = live ? (a.t || 0) * 1.6 : 0.6;
    const yaw = Math.sin(t) * 1.1;
    const lift = 0.9 + 0.12 * Math.sin(t * 2);
    const elbow = [Math.cos(yaw) * 0.2, Math.sin(yaw) * 0.2, lift + 0.2];
    const hand = [Math.cos(yaw) * 0.05, Math.sin(yaw) * 0.05, 0.5 + 0.08 * Math.sin(t * 2)];
    out.push({ k: 'capsule', a: [0, 0, 1.4], b: [0, 0, lift + 0.2], w: 0.08, mat: 'e' });
    out.push({ k: 'capsule', a: [0, 0, lift + 0.2], b: elbow, w: 0.07, mat: 'e' });
    out.push({ k: 'capsule', a: elbow, b: hand, w: 0.05, mat: 'e' });
    out.push({ k: 'dot', c: hand, r: 0.05, mat: live ? 'e+2' : 'e-1' });
    out.push(port('L', 0.1, 'e+1'), port('R', 0.1, 'e+1'), port('B', 0.1, 'e+1'), ...lamp(0.3, 0.26, 0.12, ctx, a));
    return out;
  },
  anchors: () => ({ top: [0, 0, 1.6] }),
};

export const generator = {
  height: 1.1,
  prims(p, a, ctx) {
    return [
      base(0.1),
      ...rod('B', 0.3),
      { k: 'disc', c: [0.32, 0, 0.42], r: 0.3, h: 0.62, plane: 'u', mat: 'e-1' }, // статор
      { k: 'ring', c: [0.1, 0, 0.42], r: 0.31, w: 0.03, plane: 'u', mat: 'e' },
      { k: 'ring', c: [-0.1, 0, 0.42], r: 0.31, w: 0.03, plane: 'u', mat: 'e' },
      { k: 'ring', c: [0.33, 0, 0.42], r: 0.2, w: 0.03, ticks: 12, phase: a.phase, plane: 'u', mat: 'e+1' }, // ротор
      { k: 'slab', u: [-0.1, 0.12], v: [-0.12, 0.12], z: [0.72, 0.9], r: 0.04, mat: 'e', outline: 'e+1' }, // клеммная коробка
      { k: 'dot', c: [0.01, -0.08, 0.95], r: 0.04, mat: 'e+2' },
      { k: 'dot', c: [0.01, 0.08, 0.95], r: 0.04, mat: 'e+2' },
      ...lamp(-0.3, 0.3, 0.1, ctx, a),
    ];
  },
  anchors: () => ({ top: [0, 0, 1.1] }),
};

export const POLE_TOP = 2.35; // высота подвеса проводов (единицы модели)
export const pole = {
  height: 2.6,
  prims() {
    const out = [{ k: 'disc', c: [0, 0, 0.05], r: 0.2, h: 0.05, plane: 'h', mat: 'e-2' }];
    for (const [u, v] of [[-0.16, -0.16], [0.16, -0.16], [0.16, 0.16], [-0.16, 0.16]]) out.push({ k: 'capsule', a: [u, v, 0.05], b: [0, 0, 2.2], w: 0.04, mat: 'e-1' });
    out.push({ k: 'ring', c: [0, 0, 0.8], r: 0.1, w: 0.02, plane: 'h', mat: 'e' });
    out.push({ k: 'ring', c: [0, 0, 1.5], r: 0.05, w: 0.02, plane: 'h', mat: 'e' });
    out.push({ k: 'capsule', a: [-0.3, 0, POLE_TOP], b: [0.3, 0, POLE_TOP], w: 0.05, mat: 'e' }); // траверса
    out.push({ k: 'capsule', a: [0, -0.3, POLE_TOP], b: [0, 0.3, POLE_TOP], w: 0.05, mat: 'e' });
    for (const [u, v] of [[-0.3, 0], [0.3, 0], [0, -0.3], [0, 0.3]]) out.push({ k: 'dot', c: [u, v, POLE_TOP - 0.06], r: 0.035, mat: 'e+2' }); // изоляторы
    return out;
  },
  anchors: () => ({ top: [0, 0, 2.6] }),
};

export const tpp_boiler = {
  height: 2.6,
  prims(p, a, ctx) {
    const live = on(ctx);
    const out = [
      base(0.12),
      { k: 'disc', c: [0, 0, 2.1], r: 0.34, h: 2.0, plane: 'h', mat: 'e-1' }, // топка и экранные трубы
      { k: 'ring', c: [0, 0, 0.7], r: 0.35, w: 0.035, plane: 'h', mat: 'e' },
      { k: 'ring', c: [0, 0, 1.3], r: 0.35, w: 0.035, plane: 'h', mat: 'e' },
      { k: 'ring', c: [0, 0, 1.9], r: 0.35, w: 0.035, plane: 'h', mat: 'e+1' },
      { k: 'capsule', a: [0, -0.32, 2.3], b: [0, 0.32, 2.3], w: 0.2, mat: 'e' }, // барабан
      { k: 'capsule', a: [0.25, 0.1, 2.2], b: [0.5, 0.1, 0.7], w: 0.06, mat: 'e+1' }, // паропровод к турбине
      { k: 'dot', c: [0.34, -0.12, 0.35], r: live ? 0.07 + 0.015 * Math.sin((a.t || 0) * 6) : 0.05, mat: live ? 'e+2' : 'e-1' }, // глазок топки
      port('L', 0.08, 'e+1'),
      port('R', 0.08, 'e+1'),
      port('B', 0.08, 'e+1'),
    ];
    return out;
  },
  anchors: () => ({ top: [0, 0, 2.6] }),
};

export const tpp_turbine = {
  height: 1.4,
  prims(p, a) {
    const out = [base(0.1)];
    // ступени: цилиндр высокого давления меньше, низкого — больше (пар расширяется)
    const st = [[-0.32, 0.17], [-0.12, 0.23], [0.1, 0.29], [0.3, 0.33]];
    for (const [u, r] of st) {
      out.push({ k: 'disc', c: [u + 0.09, 0, 0.5], r, h: 0.18, plane: 'u', mat: 'e-1' });
      out.push({ k: 'ring', c: [u + 0.1, 0, 0.5], r: r * 0.7, w: 0.02, ticks: 14, phase: a.phase * (1 + u), plane: 'u', mat: 'e+1' });
    }
    out.push({ k: 'capsule', a: [-0.5, 0, 0.5], b: [0.5, 0, 0.5], w: 0.06, mat: 'e+2' }); // вал насквозь
    out.push({ k: 'capsule', a: [-0.3, 0, 0.72], b: [-0.3, 0, 1.1], w: 0.08, mat: 'e' }); // ввод пара
    out.push(port('F', 0.5, 'e+1'), port('B', 0.5, 'e+1'));
    return out;
  },
  anchors: () => ({ top: [0, 0, 1.4] }),
};

export const tpp_gen = {
  height: 1.3,
  prims(p, a, ctx) {
    return [
      base(0.1),
      { k: 'capsule', a: [-0.5, 0, 0.5], b: [-0.3, 0, 0.5], w: 0.06, mat: 'e+2' },
      { k: 'disc', c: [0.34, 0, 0.52], r: 0.32, h: 0.66, plane: 'u', mat: 'e-1' },
      { k: 'ring', c: [0.12, 0, 0.52], r: 0.33, w: 0.03, plane: 'u', mat: 'e' },
      { k: 'ring', c: [-0.08, 0, 0.52], r: 0.33, w: 0.03, plane: 'u', mat: 'e' },
      { k: 'ring', c: [0.35, 0, 0.52], r: 0.22, w: 0.03, ticks: 16, phase: a.phase, plane: 'u', mat: 'e+1' },
      { k: 'capsule', a: [0, -0.2, 0.9], b: [0, -0.2, 1.2], w: 0.05, mat: 'e' }, // выводы
      { k: 'capsule', a: [0, 0, 0.9], b: [0, 0, 1.2], w: 0.05, mat: 'e' },
      { k: 'capsule', a: [0, 0.2, 0.9], b: [0, 0.2, 1.2], w: 0.05, mat: 'e' },
      { k: 'dot', c: [0, -0.2, 1.22], r: 0.04, mat: 'e+2' },
      { k: 'dot', c: [0, 0, 1.22], r: 0.04, mat: 'e+2' },
      { k: 'dot', c: [0, 0.2, 1.22], r: 0.04, mat: 'e+2' },
      ...lamp(0.35, 0.32, 0.1, ctx, a),
    ];
  },
  anchors: () => ({ top: [0, 0, 1.3] }),
};

export const tpp_tower = {
  height: 3.4,
  prims(p, a, ctx) {
    const live = ctx && ctx.res && ctx.res.status === 'ok';
    const out = [{ k: 'disc', c: [0, 0, 0.06], r: 0.46, h: 0.06, plane: 'h', mat: 'e-2' }];
    // гиперболоид из колец: r(z) = r₀·√(1 + ((z − z₀)/c)²) — как настоящая градирня, только «каркасом»
    for (let i = 0; i <= 12; i++) {
      const z = 0.15 + (i / 12) * 3.0;
      const r = 0.24 * Math.sqrt(1 + ((z - 2.1) / 0.9) ** 2);
      out.push({ k: 'ring', c: [0, 0, z], r: Math.min(0.46, r), w: i % 4 === 0 ? 0.035 : 0.018, plane: 'h', mat: i % 4 === 0 ? 'e' : 'e-1' });
    }
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * TAU;
      out.push({ k: 'path', pts: [[Math.cos(t) * 0.44, Math.sin(t) * 0.44, 0.15], [Math.cos(t + 0.9) * 0.27, Math.sin(t + 0.9) * 0.27, 2.1], [Math.cos(t + 1.8) * 0.33, Math.sin(t + 1.8) * 0.33, 3.15]], w: 0.015, mat: 'e-1', smooth: true });
    }
    out.push({ k: 'ring', c: [0, 0, 3.15], r: 0.33, w: 0.04, plane: 'h', mat: 'e+1' });
    out.push({ k: 'dot', c: [0.44, 0, 0.12], r: 0.05, mat: 'e+1' }); // ввод конденсата
    if (live) {
      // пар над градирней
      for (let i = 0; i < 5; i++) {
        const f = ((a.t || 0) / 3 + i / 5) % 1;
        out.push({ k: 'dot', c: [Math.sin(i * 2.1) * 0.1, Math.cos(i * 1.7) * 0.1, 3.3 + f * 1.1], r: 0.02 + f * 0.03, mat: 'e+1' });
      }
    }
    return out;
  },
  anchors: () => ({ top: [0, 0, 3.4] }),
};

/** Классические темы: простой брусок нужной высоты. */
function block(height) {
  return {
    height,
    prims: () => [{ k: 'box', u: [-0.4, 0.4], v: [-0.4, 0.4], z: [0, height * 0.6], mat: 'body' }],
    anchors: () => ({ top: [0, 0, height] }),
  };
}

export const FACTORY_OPART = { smelter, electrolyzer, rollmill, wiredraw, assembler, generator, pole, tpp_boiler, tpp_turbine, tpp_gen, tpp_tower };
export const FACTORY_CLASSIC = Object.fromEntries(Object.entries(FACTORY_OPART).map(([k, m]) => [k, block(m.height)]));
