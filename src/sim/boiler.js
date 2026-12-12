// Котёл паровой машины (TZ-B4 по модели TZ-B6 §7). Владелец — TZ-B4.
// Давление — состояние: уголь греет воду, пар в машину уносит тепло, клапан не пускает выше уставки.
// Состояние — температура воды tile.boilerT, К (живёт на тайле, как поломка в TZ-B8).
import { C, pSat, tSat, boilerStep, steamMassRate } from '../physics.js';
import { defaultParams } from '../components.js';

/**
 * Котёл на 40 кг воды, обечайка r = 0,5 м из листа t = 4 мм, клёпаный шов φ = 0,7, железо σ_т = 160 МПа.
 * Разрыв: σ = p·r/(t·φ) = σ_т → p = 8,96 бар. Паспорт = рабочее давление с запасом 1,5 → 6 бар.
 */
export const BOILER = {
  mw: 15, // кг: малый котёл — запас пара на ~15 с, обмануть цель им нельзя
  r: 0.5,
  t: 0.004,
  phi: 0.7,
  sigmaY: 160e6,
  pBurst: (160e6 * 0.004 * 0.7) / 0.5,
  pStart: 6e5, // растоплен до паспортного давления
  hA: 0, // потери топки и обмуровки уже в КПД котла C.BOILER_ETA
};

const valveOf = (tile) => ({ ...defaultParams('steam'), ...(tile.params || {}) }).pBar * 1e5;

/** Температура воды: если котёл ещё не считали — растоплен до min(клапан, паспорт). */
function tempOf(tile) {
  if (!(tile.boilerT > 0)) tile.boilerT = tSat(Math.min(valveOf(tile), BOILER.pStart));
  return tile.boilerT;
}

/** Давление в котле, Па: давление насыщения, но не выше уставки клапана. */
export function boilerPressure(tile) {
  return Math.min(pSat(tempOf(tile)), valveOf(tile));
}

/** Давления котлов всех паровых машин, бар: { 'x,y': p }. */
export function steamPressures(state) {
  const out = {};
  const { w, h, tiles } = state.grid;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = tiles[y * w + x];
    if (t && t.type === 'steam') out[`${x},${y}`] = boilerPressure(t) / 1e5;
  }
  return out;
}

/** Шаг котлов после решателя: тепло угля — внутрь, пар в машину на её ω — наружу. */
export function updateBoilers(state, next, dt) {
  const { w, h, tiles } = state.grid;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = tiles[y * w + x];
    if (!t || t.type !== 'steam') continue;
    const k = `${x},${y}`;
    const res = next.tiles[k];
    if (t.broken) { // разорванный котёл давления не держит
      t.boilerT = 373.15;
      continue;
    }
    const p = boilerPressure(t);
    const { cutoff } = { ...defaultParams('steam'), ...(t.params || {}) };
    const coal = res && res.info && Number.isFinite(res.info.coalIn) ? res.info.coalIn : 0;
    const mOut = p > C.P_EXHAUST ? steamMassRate(p / 1e5, cutoff, res ? res.omega : 0) : 0;
    const r = boilerStep({ mw: BOILER.mw, T: tempOf(t), hA: BOILER.hA, pMax: valveOf(t) }, coal * C.COAL_HEAT * C.BOILER_ETA, mOut, dt);
    t.boilerT = r.boiler.T;
    if (res) {
      res.info = res.info || {};
      res.info.pBoiler = boilerPressure(t) / 1e5;
      res.info.mSteam = mOut;
    }
  }
}
