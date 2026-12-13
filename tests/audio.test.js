// Звук (TZ-A3): карта событий → звуков, лимит повторов, гул.
import { test, eq, ok, close } from './lib.js';
import { soundForEvent, allow, humTarget, initAudio, play, update } from '../src/audio/audio.js';

test('звук: события → звуки по таблице ТЗ', () => {
  eq(soundForEvent({ type: 'placed', tileType: 'shaft' }), { name: 'place', freq: 440 });
  eq(soundForEvent({ type: 'placed', tileType: 'crank' }), { name: 'place', freq: 520 });
  eq(soundForEvent({ type: 'placed', tileType: 'storage' }), { name: 'place', freq: 260 });
  eq(soundForEvent({ type: 'goal_progress', ratio: 0.5 }).name, 'progress');
  eq(soundForEvent({ type: 'goal_progress', ratio: 0.75 }).freq, 784);
  eq(soundForEvent({ type: 'formula_unlocked', id: 'lever' }).name, 'formula');
  eq(soundForEvent({ type: 'param_changed' }), null);
  eq(soundForEvent({ type: 'orbit' }).name, 'win');
  eq(soundForEvent({ type: 'coal_limited' }).name, 'warn');
});

test('звук: события B8 и B4 — поломки, нагрев, взрыв, ремонт, муфта', () => {
  eq(soundForEvent({ type: 'break' }).name, 'snap');
  eq(soundForEvent({ type: 'burst' }).name, 'crash');
  eq(soundForEvent({ type: 'explode' }).name, 'boom');
  eq(soundForEvent({ type: 'seize' }).name, 'grind');
  eq(soundForEvent({ type: 'overheat' }).name, 'hiss');
  eq(soundForEvent({ type: 'overload' }).name, 'warn');
  eq(soundForEvent({ type: 'repair' }).name, 'repair');
  eq(soundForEvent({ type: 'slip' }).name, 'clank');
});

test('звук: один звук не чаще раза в 150 мс (TZ-A23)', () => {
  const last = {};
  ok(allow(last, 'place', 1.0));
  ok(!allow(last, 'place', 1.02));
  ok(allow(last, 'select', 1.02));
  ok(!allow(last, 'place', 1.1));
  ok(allow(last, 'place', 1.151));
});

test('звук: гул убран — всегда тишина, частота по-прежнему от ω', () => {
  const sim = { networks: [{ status: 'ok', omega: 5, Psource: 1000 }, { status: 'stalled', omega: 0, Psource: 0 }] };
  const h = humTarget({ scene: 'level', paused: false, sim });
  close(h.freq, 80);
  eq(h.gain, 0); // гул убран 13.12 по просьбе человека
  eq(humTarget({ scene: 'level', paused: true, sim }).gain, 0);
  eq(humTarget({ scene: 'menu', paused: false, sim }).gain, 0);
  eq(humTarget({ scene: 'level', paused: false, sim: { networks: [] } }).gain, 0);
  close(humTarget({ scene: 'level', paused: false, sim: { networks: [{ status: 'ok', omega: 100, Psource: 1e9 }] } }).freq, 160);
});

test('звук: без initAudio всё — тихий no-op', () => {
  play('place', { freq: 440 });
  update({ events: [{ type: 'placed', tileType: 'shaft' }], settings: { volume: 1 }, scene: 'level', sim: { networks: [] } }, 0.016);
  initAudio(); // в Node нет AudioContext — тоже молча
  initAudio();
  ok(true);
});

// TZ-A23: фоновая музыка
import { musicGain } from '../src/audio/music.js';
import { TRACKS } from '../src/assets/music/index.js';
import { existsSync } from 'node:fs';
test('A23: музыка тише на паузе и в диалоге, молчит без звука; файлы треков на месте', () => {
  const st = (extra = {}) => ({ scene: 'level', paused: false, settings: { volume: 1, music: 1 }, ui: {}, ...extra });
  const g = musicGain(st());
  ok(g > 0 && g < 0.5, `громкость ${g}`);
  ok(musicGain(st({ paused: true })) < g);
  ok(musicGain(st({ ui: { dialog: {} } })) < musicGain(st({ paused: true })));
  eq(musicGain(st({ settings: { muted: true } })), 0);
  for (const t of TRACKS) ok(existsSync(new URL(`../src/assets/music/${t.file}`, import.meta.url)), t.file);
});

test('A23: в эффектах нет пилы и квадрата (мягкий звук)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/audio/audio.js', import.meta.url), 'utf8');
  const synth = src.slice(src.indexOf('const SYNTH = {'), src.indexOf('};', src.indexOf('const SYNTH = {')));
  ok(!/'square'|'sawtooth'/.test(synth), 'остались резкие волны');
});

test('звук: 20 установок за секунду — не больше 7; «встал» — раз в 3 с на весь завод', () => {
  const last = {};
  let n = 0;
  for (let i = 0; i < 20; i++) if (allow(last, 'place', i * 0.05)) n++;
  ok(n <= 7, `прозвучало ${n}`);
  const l2 = {};
  let m = 0;
  for (let i = 0; i < 60; i++) if (allow(l2, 'stall', i * 0.1)) m++;
  eq(m, 2); // 0 с и 3 с
});
