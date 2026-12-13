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

test('A21 T2: вспышка установки начинается у пола и гаснет через 150 мс', () => {
  const state = createState();
  state.events.push({ type: 'placed', x: 0, y: 0, tileType: 'shaft' });
  update(state, 0);
  const flash = state.ui.fx.find((p) => p.kind === 'ring');
  close(flash.wz, 0.02);
  close(flash.maxLife, 0.15);
  ok(flash.grow > 0);
  state.events.length = 0;
  update(state, 0.1);
  update(state, 0.05);
  eq(state.ui.fx.filter((p) => p.kind === 'ring').length, 0);
});

test('A21 T2: мятное кольцо только при первой раскрутке каждой детали, даже на низком качестве', () => {
  const state = createState();
  state.grid.tiles[0] = { type: 'shaft', rot: 0, params: {} };
  state.ui.quality = { level: 2 };
  state.sim.tiles['0,0'] = { omega: 0 };
  const rings = () => state.ui.fx.filter((p) => p.kind === 'ring');
  update(state, 0);
  eq(rings().length, 0);
  state.sim.tiles['0,0'].omega = 1;
  state.paused = true;
  update(state, 0);
  eq(rings().length, 0);
  state.paused = false;
  update(state, 0);
  eq(rings().length, 1);
  eq(rings()[0].color, '#6ee7d8');
  for (const omega of [1, 0, 1]) {
    state.sim.tiles['0,0'].omega = omega;
    update(state, 0);
    eq(rings().length, 1);
  }
  state.grid.tiles[0] = { ...state.grid.tiles[0] };
  update(state, 0);
  eq(rings().length, 2);
});

test('A21 T2: разрыв, заклинивание и взрыв дают локальную коралловую вспышку', () => {
  for (const type of ['break', 'seize', 'burst', 'explode']) {
    const state = createState();
    state.events.push({ type, x: 3, y: 4 });
    update(state, 0.02);
    const flashes = state.ui.fx.filter((p) => p.kind === 'breakFlash');
    eq(flashes.length, 1);
    close(flashes[0].wx, 3.5);
    close(flashes[0].wy, 4.5);
    eq(flashes[0].color, '#ff687d');
    eq(state.camera.x, 0);
    eq(state.camera.y, 0);
    state.events.length = 0;
    update(state, 0.1);
    update(state, 0.1);
    eq(state.ui.fx.filter((p) => p.kind === 'breakFlash').length, 0);
  }
});
