import { test, eq, ok, close } from './lib.js';
import { windmillChar, C } from '../src/physics.js';
import { createState, setTile } from '../src/state.js';
import { makeTile } from '../src/components.js';
import { solve } from '../src/sim/sim.js';

test('ветряк: P_max = Cp·½ρπR²v³, максимум при λ = 2 (ω = ω₀/2)', () => {
  const { M0, w0, Pmax } = windmillChar(4, 7);
  close(Pmax, 0.35 * 0.5 * 1.2 * Math.PI * 16 * 343, 1e-9);
  close((M0 * w0) / 4, Pmax, 1e-9);
  close((w0 / 2) * 4 / 7, C.TSR_WIND, 1e-9);
  // вдвое длиннее крылья — вчетверо больше мощности
  close(windmillChar(8, 7).Pmax / Pmax, 4, 1e-9);
});

function stand(Mb) {
  const s = createState();
  s.grid = { w: 3, h: 1, terrain: ['ground', 'ground', 'ground'], tiles: new Array(3).fill(null) };
  setTile(s, 0, 0, makeTile('windmill', 0, { R: 4 }));
  setTile(s, 1, 0, makeTile('shaft', 0));
  setTile(s, 2, 0, makeTile('brake', 0, { M: Mb }));
  return s;
}

test('тормоз Прони: вал крутится там, где M ветряка = M тормоза; P = M·ω', () => {
  const { M0, w0 } = windmillChar(4);
  const Mb = 0.5 * M0;
  const s = stand(Mb);
  const r = solve(s);
  const t = (r.tiles || s.sim.tiles)['2,0'];
  ok(t.omega > 0, 'крутится');
  // на источнике M = M0·(1 − ω/ω0) = Mb/η (вал 0,99) → ω ≈ ω0·(1 − Mb/(0,99·M0))
  const wSrc = (r.tiles || s.sim.tiles)['0,0'].omega;
  close(wSrc, w0 * (1 - Mb / (0.99 * M0)), 0.02);
});

test('тормоз сильнее ветра — встаёт', () => {
  const { M0 } = windmillChar(4);
  const s = stand(Math.min(5000, M0 * 1.5));
  const r = solve(s);
  const t = (r.tiles || s.sim.tiles)['2,0'];
  if (M0 * 1.5 <= 5000) eq(t.omega, 0);
  else ok(true);
});
