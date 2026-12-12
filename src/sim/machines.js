// Машины из модулей (TZ-B7 §3, §5). Владелец — TZ-B7.
import { parseKey } from '../state.js';
// Машина = рабочая головка + цепочка штоков до преобразователя (кривошип, кулачок, винт).
// Резец — головка прямо на валу. Рецепт — физический порог (recipes.js).
//
// Модель (docs/PHYSICS.md §15): за рабочий угол φ сеть может отдать работу
//   W_дост = [(M₀_c − M̄_c)·φ + 0,75·½·J_c·ω_c²]·η_преобр,
// где M₀_c — момент трогания источника, приведённый к преобразователю, M̄_c — средняя нагрузка
// сети там же, J_c — приведённая инерция (маховик!), 0,75 — маховик отдаёт энергию, пока
// скорость падает вдвое. Средняя нагрузка преобразователя: M̄ = W·(операций за оборот)/(2π·η).
import { defaultParams, tileParams } from '../components.js';
import { C, crankWorkAngle, screwEta } from '../physics.js';
import { recipeFor } from '../recipes.js';
import { fmt } from '../fmt.js';

const CONVERTERS = new Set(['crankslider', 'cam', 'screw']);
const LIN_HEADS = new Set(['ram', 'hammerhead']);
const ETA_CONV = { crankslider: 0.95, cam: 0.9 };
const SCREW_D = 0.05; // диаметр винта, м
const SCREW_MU = 0.1; // трение в резьбе (сталь по бронзе со смазкой)
const FLY_SHARE = 0.75; // доля энергии маховика при падении скорости вдвое: 1 − 0,5²

const params = (t) => tileParams(t);
const at = (state, k) => {
  const [x, y] = parseKey(k);
  return state.grid.tiles[y * state.grid.w + x];
};

function convEta(conv) {
  if (conv.type === 'screw') return screwEta(params(conv).p, SCREW_D, SCREW_MU);
  return ETA_CONV[conv.type] || 1;
}

/**
 * Требования головки к преобразователю при скорости ω_c (кинематика, без силы).
 * @returns {{W:number, phi:number|null, ops:number, E?:number, sNeed?:number, sHave?:number}} W — работа на операцию,
 *   phi — рабочий угол, ops — операций за оборот вала преобразователя
 */
function demand(m, w) {
  const cp = params(m.convTile);
  const hp = params(m.headTile);
  const G = m.G;
  const rec = m.recipe;
  if (m.headTile.type === 'ram') {
    const sws = rec.needs.s_w * G; // ход ползуна до головки через рычаги
    if (m.convTile.type === 'crankslider') return { W: rec.workJ, phi: crankWorkAngle(sws, cp.r), ops: 1, sNeed: sws, sHave: 2 * cp.r };
    if (m.convTile.type === 'cam') return { W: rec.workJ, phi: sws <= cp.h ? (Math.PI * sws) / cp.h : null, ops: 1, sNeed: sws, sHave: cp.h };
    // винт: φ = 2π·s/p; рабочий ход и возврат — ops = p/(2·s)
    return { W: rec.workJ, phi: (2 * Math.PI * sws) / cp.p, ops: cp.p / (2 * sws) };
  }
  // боёк: кулачок поднимает и отпускает (E = m·g·h), кривошип разгоняет (E = ½·m·v²)
  let E = 0;
  if (m.convTile.type === 'cam') E = hp.m * C.G * (cp.h / G);
  else if (m.convTile.type === 'crankslider') E = 0.5 * hp.m * ((w * cp.r) / G) ** 2;
  else E = 0.5 * hp.m * ((w * cp.p) / (2 * Math.PI * G)) ** 2;
  return { W: E, phi: Math.PI, ops: 1, E };
}

/** Найти машины (статично, по сетке). */
export function findMachines(state, linGraph) {
  const out = [];
  const { w, h, tiles } = state.grid;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = tiles[y * w + x];
      if (!t) continue;
      const k = `${x},${y}`;
      if (t.type === 'bit') {
        const recipe = recipeFor('bit', params(t));
        out.push({ id: k, head: k, headTile: t, conv: k, convTile: t, tiles: [k], G: 1, recipe, kind: 'rot' });
        continue;
      }
      if (!LIN_HEADS.has(t.type)) continue;
      // идём по штокам назад до преобразователя, собирая рычаги
      const chain = [k];
      let G = 1;
      let cur = linGraph.into.get(k);
      let conv = null;
      while (cur && !chain.includes(cur)) {
        chain.push(cur);
        const ct = at(state, cur);
        if (CONVERTERS.has(ct.type)) {
          conv = cur;
          break;
        }
        if (ct.type === 'lever2') {
          const lp = params(ct);
          G *= lp.a / lp.b;
        }
        cur = linGraph.into.get(cur);
      }
      const recipe = recipeFor(t.type, params(t));
      out.push({ id: k, head: k, headTile: t, conv, convTile: conv ? at(state, conv) : null, tiles: chain, G, recipe, kind: 'lin' });
    }
  }
  return out;
}

/** Средние моменты нагрузки преобразователей и резцов для решателя валов: { key: Н·м }. */
export function machineLoads(machines, omegaGuess = () => 0, idle = new Set()) {
  const loads = {};
  for (const m of machines) {
    if (!m.recipe || !m.conv) continue;
    if (idle.has(m.conv)) continue; // головка ждёт: маховик копит энергию на удар
    if (m.kind === 'rot') {
      loads[m.conv] = (loads[m.conv] || 0) + m.recipe.needs.M_min;
      continue;
    }
    const d = demand(m, omegaGuess(m.conv));
    if (d.phi == null) continue; // ход не достаёт — головка не работает, нагрузки нет
    loads[m.conv] = (loads[m.conv] || 0) + (d.W * d.ops) / (2 * Math.PI * convEta(m.convTile));
  }
  return loads;
}

/**
 * Оценить машины по решению валов. mechTiles — TileResult механики (omega, k, eta, net),
 * networks — NetworkResult (M0, w0, Mref, J, status).
 */
export function evaluateMachines(machines, mechTiles, networks) {
  const netById = new Map(networks.map((n) => [n.id, n]));
  return machines.map((m) => {
    const res = { id: m.id, tiles: m.tiles, head: m.head, conv: m.conv, recipes: [], rate: 0, bottleneck: '', delivers: {} };
    const rec = m.recipe;
    if (!rec) return { ...res, bottleneck: 'recipe' };
    const fail = (bottleneck, limit) => ({ ...res, bottleneck, recipes: [{ id: rec.id, ok: false, margin: 0, limit }] });
    if (!m.conv) return fail('drive', 'Нет привода: поставьте кривошип, кулачок или винт за штоком');
    const r = mechTiles[m.conv];
    const net = r && netById.get(r.net);
    const w = r ? r.omega : 0;
    if (!net || !(net.M0 > 0)) return fail('drive', 'Нет вращения: подключите источник');
    const k = r.k || 1;
    const eta = r.eta || 1;
    const M0c = (net.M0 * eta) / k;
    const Mavg = ((net.Mref || 0) * eta) / k;
    const Jc = (net.J || 0) / (k * k);
    res.delivers.omega = w;

    if (m.kind === 'rot') {
      const { M_min: Mn, omega_min: wn } = rec.needs;
      res.delivers.M = Mn;
      res.delivers.P = Mn * w;
      if (net.status === 'stalled' || w <= 0) return { ...fail('torque', `Источник не тянет резец: нужно ${fmt(Mn, 'Н·м')} на резце, у источника ${fmt(M0c, 'Н·м')}`), delivers: res.delivers };
      if (w < wn) return { ...fail('speed', `Мало скорости: нужно ω ≥ ${fmt(wn, 'рад/с')}, есть ${fmt(w, 'рад/с')}`), delivers: res.delivers };
      const rate = w / (2 * Math.PI) / rec.revs;
      return { ...res, rate, bottleneck: '', recipes: [{ id: rec.id, ok: true, margin: w / wn, limit: '' }], delivers: { ...res.delivers, f: rate } };
    }

    const d = demand(m, w);
    const etaC = convEta(m.convTile);
    if (d.phi == null) return fail('stroke', `Ход мал: нужно ${fmt(d.sNeed, 'м')}, механизм даёт ${fmt(d.sHave, 'м')}`);
    if (net.status === 'stalled' || w <= 0) {
      return fail('energy', `Источник не тянет: средний момент ${fmt(Mavg, 'Н·м')} больше момента трогания ${fmt(M0c, 'Н·м')}`);
    }
    const Wav = (Math.max(0, M0c - Mavg) * d.phi + FLY_SHARE * 0.5 * Jc * w * w) * etaC;
    const f = (w / (2 * Math.PI)) * d.ops;
    res.delivers.f = f;
    res.delivers.P = d.W * f;
    if (m.headTile.type === 'ram') {
      const F = Wav / rec.needs.s_w;
      res.delivers.F = F;
      res.delivers.s = rec.needs.s_w;
      if (F < rec.needs.F_min) return { ...fail('force', `Мало усилия: нужно ${fmt(rec.needs.F_min / 1000, 'кН')}, есть ${fmt(F / 1000, 'кН')}`), delivers: res.delivers };
      return { ...res, rate: f, recipes: [{ id: rec.id, ok: true, margin: F / rec.needs.F_min, limit: '' }] };
    }
    // боёк: удар E нужной силы и энергия на подъём/разгон за полоборота
    const E = d.E;
    res.delivers.E = Wav >= E ? E : 0;
    if (E < rec.needs.E_min) return { ...fail('energy', `Слабый удар: нужно ${fmt(rec.needs.E_min, 'Дж')}, боёк даёт ${fmt(E, 'Дж')}`), delivers: res.delivers };
    if (Wav < E) return { ...fail('energy', `Не хватает энергии на ход: нужно ${fmt(E, 'Дж')}, есть ${fmt(Wav, 'Дж')} — помогут маховик или редуктор`), delivers: res.delivers };
    return { ...res, rate: f, recipes: [{ id: rec.id, ok: true, margin: Wav / E, limit: '' }] };
  });
}
