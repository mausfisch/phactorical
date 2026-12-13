import { eq, ok, test } from './lib.js';
import { liquidReach } from '../src/render/overlay.js';

test('A26: жидкая кромка детерминирована, дышит и остаётся связной', () => {
  for (let i = 0; i < 60; i++) {
    const reach = liquidReach(i / 2, 0, 9);
    eq(liquidReach(i / 2, 0, 9), reach);
    ok(reach >= 0.29 && reach <= 1.03);
  }
  ok(liquidReach(1, 0, 0) !== liquidReach(1, 0, 1));
});
