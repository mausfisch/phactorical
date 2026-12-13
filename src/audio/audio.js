// Синтезированный звук (WebAudio, без файлов). Владелец — TZ-A3.
// AudioContext — только в initAudio() по первому жесту; до этого всё — тихий no-op.
import { COMPONENTS } from '../components.js';

const CAT_FREQ = { source: 520, transmission: 440, consumer: 330, logistics: 600, storage: 260 };
const NOTES = { 0.25: 523, 0.5: 659, 0.75: 784 }; // C5, E5, G5
const MIN_GAP = 0.15;
/** Сдвиг высоты слога по гласной: «и» выше, «у» ниже — речь звучит живее. */
export const VOWEL = { а: 0, a: 0, о: -0.05, o: -0.05, у: -0.08, u: -0.08, ы: -0.03, э: 0.03, е: 0.04, e: 0.04, и: 0.08, i: 0.08, я: 0.02, ё: -0.02, ю: -0.05, y: 0.05 }; // с: один и тот же звук не чаще (TZ-A23: было 0,05 — дребезжало)

/** Событие → звук. Чистая функция. */
export function soundForEvent(ev) {
  switch (ev && ev.type) {
    case 'placed': {
      const def = COMPONENTS[ev.tileType];
      return { name: 'place', freq: CAT_FREQ[def && def.category] || 440 };
    }
    case 'rotated': return { name: 'rotate' };
    case 'removed': return { name: 'remove' };
    case 'place_denied': return { name: 'deny' };
    case 'selected': return { name: 'select' };
    case 'ui_click': return { name: 'click' };
    case 'stalled': return { name: 'stall' };
    case 'started': return { name: 'start' };
    case 'jammed': return { name: 'jam' };
    case 'overloaded': case 'coal_limited': case 'overload': return { name: 'warn' };
    case 'goal_progress': return { name: 'progress', freq: NOTES[ev.ratio] || 523 };
    case 'level_complete': case 'orbit': return { name: 'win' };
    case 'formula_unlocked': return { name: 'formula' };
    case 'rocket_launch': return { name: 'launch' };
    case 'stage_sep': case 'slip': return { name: 'clank' };
    case 'crash': case 'burst': return { name: 'crash' };
    // TZ-B8 / TZ-B4: поломки, нагрев, ремонт
    case 'break': return { name: 'snap' };
    case 'explode': return { name: 'boom' };
    case 'seize': return { name: 'grind' };
    case 'overheat': return { name: 'hiss' };
    case 'repair': return { name: 'repair' };
    case 'voice': return { name: 'voice', ch: ev.ch };
    case 'plot_bought': case 'research_done': case 'figurine_bought': return { name: 'repair' };
    case 'sold': return { name: 'select' };
    default: return null;
  }
}

/** Лимит повторов: true — можно играть name в момент t (с), и t запоминается. */
// тревожные звуки — не чаще раза в 3 с на весь завод (TZ-A21 T1): десять вставших машин — один сигнал
export const EVENT_GAP = { stall: 3, jam: 3, warn: 3, hiss: 3, grind: 3 };

export function allow(last, name, t) {
  const gap = EVENT_GAP[name] || MIN_GAP;
  if (last[name] != null && t - last[name] < gap - 1e-9) return false;
  last[name] = t;
  return true;
}

/** Цель гула: ω̄ по рабочим сетям, P — сумма мощностей источников. Вне уровня и на паузе — тишина. */
export function humTarget(state) {
  if (state.scene !== 'level' || state.paused) return { freq: 40, gain: 0 };
  const nets = ((state.sim && state.sim.networks) || []).filter((n) => n.status === 'ok' && n.omega > 0);
  if (!nets.length) return { freq: 40, gain: 0 };
  const w = nets.reduce((s, n) => s + n.omega, 0) / nets.length;
  const P = nets.reduce((s, n) => s + (n.Psource || 0), 0);
  const freq = Math.min(160, Math.max(40, 40 + 8 * w));
  // гул убран по просьбе человека (13.12: «бьёт по ушам»); частота остаётся для тестов и будущего
  void P;
  return { freq, gain: 0 };
}

// ───────────────────────── WebAudio ─────────────────────────

let ac = null;
let master = null;
let echo = null;
let hum = null;
let noiseBuf = null;
const last = {};
let volume = 0.8;
let muted = false;

export function initAudio() {
  if (ac) return;
  const AC = typeof globalThis !== 'undefined' && (globalThis.AudioContext || globalThis.webkitAudioContext);
  if (!AC) return;
  try {
    ac = new AC();
  } catch {
    ac = null;
    return;
  }
  master = ac.createGain();
  master.gain.value = muted ? 0 : volume;
  master.connect(ac.destination);
  // эхо для победы: DelayNode 0,18 с, обратная связь 0,3
  echo = ac.createDelay(1);
  echo.delayTime.value = 0.18;
  const fb = ac.createGain();
  fb.gain.value = 0.3;
  echo.connect(fb).connect(echo);
  echo.connect(master);
  // белый шум на 1 с
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // гул: пила + синус на октаву ниже → ФНЧ 600 Гц → гейн
  const g = ac.createGain();
  g.gain.value = 0;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 300; // TZ-A23: гул ниже и мягче
  const o1 = ac.createOscillator();
  o1.type = 'triangle';
  o1.frequency.value = 40;
  const o2 = ac.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = 20;
  const g2 = ac.createGain();
  g2.gain.value = 0.6;
  o1.connect(lp);
  o2.connect(g2).connect(lp);
  lp.connect(g).connect(master);
  o1.start();
  o2.start();
  hum = { g, o1, o2 };
}

/** Тон с огибающей: f0 → f1 за dur, атака a. */
function tone(type, f0, f1, dur, gain = 0.2, a = 0.005, at = 0, dest = master, filter = null) {
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (filter) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filter;
    node = o.connect(f);
  }
  node.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Шум с огибающей; lp — [от, до] частоты среза ФНЧ. */
function noise(dur, gain = 0.2, lp = null, at = 0, a = 0.003) {
  const t = ac.currentTime + at;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = dur > 1;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = src;
  if (lp) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(lp[0], t);
    f.frequency.exponentialRampToValueAtTime(lp[1], t + dur);
    node = src.connect(f);
  }
  node.connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

// Мягкие звуки (TZ-A23 T1): только синус и треугольник, атака ≥ 8 мс, шум — через ФНЧ, всё тише прежнего (−12 дБ ≈ ×0,25).
const Q = 0.25; // общий множитель громкости эффектов
const SYNTH = {
  place: (o) => { const f = Math.min(260, Math.max(180, (o.freq || 440) / 2)); tone('sine', f, f * 0.9, 0.12, 0.5 * Q, 0.008); tone('triangle', f * 2, f * 1.8, 0.06, 0.12 * Q, 0.008); },
  rotate: () => tone('sine', 700, 760, 0.05, 0.16 * Q, 0.008),
  remove: () => { tone('sine', 160, 90, 0.18, 0.5 * Q, 0.01); noise(0.12, 0.08 * Q, [1400, 400], 0, 0.01); },
  deny: () => { tone('sine', 196, 196, 0.09, 0.3 * Q, 0.01); tone('sine', 165, 165, 0.12, 0.3 * Q, 0.01, 0.1); },
  select: () => tone('sine', 660, 660, 0.05, 0.14 * Q, 0.008),
  click: () => tone('sine', 1100, 1100, 0.025, 0.1 * Q, 0.008),
  stall: () => tone('triangle', 150, 80, 0.5, 0.3 * Q, 0.02, 0, master, 600),
  start: () => tone('sine', 196, 294, 0.35, 0.35 * Q, 0.02),
  jam: () => { for (const f of [294, 311]) tone('triangle', f, f * 0.94, 0.35, 0.18 * Q, 0.01, 0, master, 1500); },
  warn: () => { tone('sine', 523, 523, 0.1, 0.25 * Q, 0.01); tone('sine', 440, 440, 0.12, 0.25 * Q, 0.01, 0.13); },
  progress: (o) => tone('sine', o.freq || 523, o.freq || 523, 0.4, 0.3 * Q, 0.02),
  win: () => [392, 494, 587, 784].forEach((f, i) => { tone('sine', f, f, 0.9, 0.35 * Q, 0.03, i * 0.11); tone('sine', f, f, 0.9, 0.12 * Q, 0.03, i * 0.11, echo); }),
  formula: () => { tone('sine', 880, 880, 1.0, 0.22 * Q, 0.01); tone('sine', 1320, 1320, 1.0, 0.08 * Q, 0.01, 0.06); },
  launch: () => noise(4, 0.6 * Q, [200, 1200], 0, 0.4),
  clank: () => { noise(0.05, 0.25 * Q, [2000, 600], 0, 0.008); tone('triangle', 220, 200, 0.1, 0.2 * Q, 0.008); },
  crash: () => noise(0.6, 0.8 * Q, [1800, 150], 0, 0.01),
  // поломки и нагрев (TZ-B8), взрыв котла (TZ-B4)
  snap: () => { noise(0.06, 0.5 * Q, [2500, 500], 0, 0.008); tone('triangle', 420, 140, 0.14, 0.25 * Q, 0.008); },
  boom: () => { noise(1.2, 1.0 * Q, [900, 50], 0, 0.01); tone('sine', 70, 30, 0.9, 0.9 * Q, 0.01); },
  grind: () => tone('triangle', 80, 60, 0.5, 0.3 * Q, 0.03, 0, master, 400),
  hiss: () => noise(0.7, 0.12 * Q, [3000, 1500], 0, 0.06),
  // голос Кассандры (13.12): короткий мягкий слог; высота — от гласной и чуть случайная, чтобы не звучало пулемётом
  voice: (o) => {
    const f = 400 * (1 + (VOWEL[o.ch] || 0) + (Math.random() - 0.5) * 0.07);
    const d = 0.05 + Math.random() * 0.03;
    tone('triangle', f, f * 0.96, d, 0.22 * Q, 0.01, 0, master, 1300);
    tone('sine', f * 2, f * 1.9, d * 0.8, 0.05 * Q, 0.01);
  },
  repair: () => { tone('sine', 523, 523, 0.1, 0.25 * Q, 0.01); tone('sine', 784, 784, 0.16, 0.25 * Q, 0.01, 0.1); },
};

export function play(name, opts = {}) {
  if (!ac || !SYNTH[name]) return;
  if (!allow(last, name, ac.currentTime)) return;
  try {
    SYNTH[name](opts);
  } catch {
    // звук не должен ронять игру
  }
}

export function update(state, dt) {
  if (!ac) return;
  const s = state.settings || {};
  const v = muted ? 0 : s.volume ?? volume; // muted — флаг модуля (toggleMute), settings.muted — для иконки
  master.gain.setTargetAtTime(v, ac.currentTime, 0.05);
  for (const ev of state.events || []) {
    const snd = soundForEvent(ev);
    if (snd) play(snd.name, snd);
  }
  const h = humTarget(state);
  if (h.gain > 0) {
    hum.o1.frequency.setTargetAtTime(h.freq, ac.currentTime, 0.2);
    hum.o2.frequency.setTargetAtTime(h.freq / 2, ac.currentTime, 0.2);
    hum.g.gain.setTargetAtTime(h.gain, ac.currentTime, 0.2);
  } else {
    hum.g.gain.setTargetAtTime(0, ac.currentTime, 0.1); // ≈ 0,3 с до тишины
  }
}

export function setVolume(v) {
  volume = Math.min(1, Math.max(0, v));
  if (master && !muted) master.gain.setTargetAtTime(volume, ac.currentTime, 0.05);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ac.currentTime, 0.05);
  return muted;
}
