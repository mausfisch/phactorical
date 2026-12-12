// Характеристика паровой машины (docs/PHYSICS.md §5). Владелец — TZ-B2.
import {
  C, steamM0, steamWork, satSteam, thermalEfficiency, carnot, optimalCutoff, coalSpeedCap,
} from '../physics.js';
import { defaultParams } from '../components.js';

/**
 * Источник «паровая машина» при приходе угля coalIn (кг/с; Infinity — без ограничения).
 * @returns {{M0:number, w0:number, wCap:number, info:object}}
 */
export function steamSource(tile, coalIn, pBoiler) {
  const p = { ...defaultParams('steam'), ...(tile.params || {}) };
  const { cutoff } = p;
  // в динамике давление даёт котёл (TZ-B4), уголь ограничивает его, а не скорость
  const boiler = Number.isFinite(pBoiler);
  const pBar = boiler ? pBoiler : p.pBar;
  const sat = satSteam(pBar);
  const W = steamWork(pBar, cutoff);
  const Q = sat.rho * Math.min(1, Math.max(0.1, cutoff)) * C.V_S * sat.q;
  const M0 = steamM0(pBar, cutoff);
  const wCap = boiler || coalIn === Infinity ? Infinity : coalSpeedCap(pBar, cutoff, coalIn);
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
      pValve: p.pBar,
      pBoiler: boiler ? pBoiler : p.pBar,
      cutoff,
      Tsat: sat.T,
    },
  };
}
