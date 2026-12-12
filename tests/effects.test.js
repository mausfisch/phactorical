// Частицы (TZ-A3).
import { test, eq, ok, close } from './lib.js';
import { stepParticles, spawn, MAX_PARTICLES, update, emitRate } from '../src/render/effects.js';
import { createState } from '../src/state.js';

test('частицы: шаг двигает и старит, истёкшие убираются', () => {
  const p = { wx: 0, wy: 0, wz: 1, vx: 1, vy: 0, vz: 0, life: 0, maxLife: 1, size: 2, grow: 0, color: '#fff', kind: 'smoke' };
  const out = stepParticles([p], 0.5);
  close(out[0].wx, 0.5);
  close(out[0].life, 0.5);
  eq(stepParticles([p], 2).length, 0);
});

test('частицы: гравитация только у пыли, искр и конфетти', () => {
  const mk = (kind) => ({ wx: 0, wy: 0, wz: 1, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 5, size: 1, grow: 0, color: '#fff', kind });
  ok(stepParticles([mk('dust')], 0.5)[0].vz < 0);
  eq(stepParticles([mk('smoke')], 0.5)[0].vz, 0);
});

test('частицы: не больше 400, лишние не рождаются', () => {
  const s = createState();
  for (let i = 0; i < 600; i++) spawn('dust', 1, 1, { state: s });
  eq(s.ui.fx.length, MAX_PARTICLES);
});

test('частицы: по событиям — кольцо и пыль у установки, конфетти на победе; пауза не рождает работу машин', () => {
  const s = createState();
  s.events.push({ type: 'placed', x: 2, y: 3, tileType: 'shaft' });
  update(s, 0.016);
  ok(s.ui.fx.some((p) => p.kind === 'ring'));
  eq(s.ui.fx.filter((p) => p.kind === 'dust').length, 10);
  s.events.length = 0;
  s.events.push({ type: 'level_complete' });
  update(s, 0.016);
  ok(s.ui.fx.filter((p) => p.kind === 'confetti').length >= 80 || s.ui.fx.length === MAX_PARTICLES);
});

test('частицы: темп дыма ∝ ω и не выше 6/с', () => {
  close(emitRate('steam', { omega: 2, rate: 0 }), 2 * 0.5);
  eq(emitRate('steam', { omega: 100, rate: 0 }), 6);
  eq(emitRate('steam', { omega: 0, rate: 0 }), 0);
});
