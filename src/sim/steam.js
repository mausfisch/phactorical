// Характеристика паровой машины (docs/PHYSICS.md §5). Владелец — TZ-B2.
import {
  C, steamM0, steamWork, satSteam, thermalEfficiency, carnot, optimalCutoff, coalSpeedCap,
} from '../physics.js';
import { defaultParams } from '../components.js';

/**
 * Источник «паровая машина» при приходе угля coalIn (кг/с; Infinity — без ограничения).
 * @returns {{M0:number, w0:number, wCap:number, info:object}}
 */
export function steamSource(tile, coalIn) {
  const p = { ...defaultParams('steam'), ...(tile.params || {}) };
  const { pBar, cutoff } = p;
  const sat = satSteam(pBar);
  const W = steamWork(pBar, cutoff);
  const Q = sat.rho * Math.min(1, Math.max(0.1, cutoff)) * C.V_S * sat.q;
  const M0 = steamM0(pBar, cutoff);
  const wCap = coalIn === Infinity ? Infinity : coalSpeedCap(pBar, cutoff, coalIn);
  return {
    M0,
    w0: C.ENG_W0,
    wCap,
    info: {
      W,
      Q,
      eta: thermalEfficiency(pBar, cutoff),
      carnot: carnot(sat.T),
      cStar: optimalCutoff(pBar),
      coalIn,
      coalNeed: 0,
      pBar,
      cutoff,
      Tsat: sat.T,
    },
  };
}
