// Наставница в левом нижнем углу (TZ-A22). Портрет — рисунок человека (src/assets/mascot/<эмоция>.png,
// лента кадров 96×96: обычный, моргнула, рот открыт ×2) или векторный плейсхолдер, пока рисунка нет.
// Реплика печатается быстро, щелчок дописывает или листает. Выключается в настройках (подсказки обучения).
import { mascotLine, pickReaction, advance, mascotState } from './tutorial.js';
import { MASCOT } from '../levels/dialogues.js';
import { icon } from './icons.js';
import { focusCell } from '../render/camera.js';
import { READY } from '../assets/mascot/index.js';

const CPS = 40; // знаков в секунду
const FACES = ['neutral', 'happy', 'think', 'surprised', 'worried', 'proud'];

// ── плейсхолдер: голова, чёлка, хвостики; глаза и рот — по эмоции ──
const EYES = {
  neutral: '<ellipse cx="38" cy="50" rx="3.2" ry="4.6"/><ellipse cx="58" cy="50" rx="3.2" ry="4.6"/>',
  happy: '<path d="M34 51q4-6 8 0M54 51q4-6 8 0" fill="none" stroke="#14121c" stroke-width="2.6" stroke-linecap="round"/>',
  think: '<ellipse cx="40" cy="49" rx="3" ry="4.4"/><ellipse cx="60" cy="49" rx="3" ry="4.4"/><path d="M33 41l9-2M54 39l9 1" stroke="#5b4a8a" stroke-width="2" stroke-linecap="round"/>',
  surprised: '<circle cx="38" cy="50" r="5"/><circle cx="58" cy="50" r="5"/><circle cx="39.5" cy="48.5" r="1.6" fill="#fff"/><circle cx="59.5" cy="48.5" r="1.6" fill="#fff"/>',
  worried: '<ellipse cx="38" cy="51" rx="3" ry="4.2"/><ellipse cx="58" cy="51" rx="3" ry="4.2"/><path d="M33 42l9 3M63 42l-9 3" stroke="#5b4a8a" stroke-width="2" stroke-linecap="round"/>',
  proud: '<path d="M34 50q4 4 8 0M54 50q4 4 8 0" fill="none" stroke="#14121c" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="33" cy="58" rx="4" ry="2" fill="#ff9aa8" opacity=".7"/><ellipse cx="63" cy="58" rx="4" ry="2" fill="#ff9aa8" opacity=".7"/>',
};
const MOUTH = {
  neutral: ['<path d="M45 62h6" stroke="#14121c" stroke-width="2" stroke-linecap="round"/>', '<ellipse cx="48" cy="62.5" rx="3" ry="2.6" fill="#7a2f45"/>'],
  happy: ['<path d="M43 60q5 5 10 0" fill="none" stroke="#14121c" stroke-width="2" stroke-linecap="round"/>', '<path d="M43 60q5 7 10 0z" fill="#7a2f45"/>'],
  think: ['<path d="M47 63h6" stroke="#14121c" stroke-width="2" stroke-linecap="round"/>', '<ellipse cx="50" cy="63" rx="2.4" ry="2" fill="#7a2f45"/>'],
  surprised: ['<ellipse cx="48" cy="63" rx="2.6" ry="3.2" fill="#7a2f45"/>', '<ellipse cx="48" cy="63" rx="3.4" ry="4" fill="#7a2f45"/>'],
  worried: ['<path d="M44 63q4-3 8 0" fill="none" stroke="#14121c" stroke-width="2" stroke-linecap="round"/>', '<ellipse cx="48" cy="63" rx="3" ry="2.4" fill="#7a2f45"/>'],
  proud: ['<path d="M42 59q6 7 12 0" fill="none" stroke="#14121c" stroke-width="2" stroke-linecap="round"/>', '<path d="M42 59q6 9 12 0z" fill="#7a2f45"/>'],
};

/** SVG плейсхолдера наставницы (96×96). talk — рот открыт. */
export function placeholderSvg(face = 'neutral', talk = false) {
  const f = EYES[face] ? face : 'neutral';
  return `<svg viewBox="0 0 96 96" width="96" height="96" aria-hidden="true">
<path d="M14 40q-8 22 2 44l10-6q-6-18 0-36z" fill="#7d6bd9"/><path d="M82 40q8 22-2 44l-10-6q6-18 0-36z" fill="#7d6bd9"/>
<path d="M22 96q2-20 26-22q24 2 26 22z" fill="#2a2440"/><path d="M38 76l10 9l10-9" fill="none" stroke="#6ee7d8" stroke-width="3"/>
<rect x="42" y="66" width="12" height="10" fill="#f3d6c8"/>
<ellipse cx="48" cy="50" rx="24" ry="25" fill="#f3d6c8"/>
<path d="M22 50q-2-30 26-31q28 1 26 31q-4-12-10-16q-2 8-10 9q4-6 2-10q-6 9-18 10q6-5 6-10q-8 6-12 17z" fill="#9d8cff"/>
<circle cx="25" cy="30" r="5" fill="#ff7a86"/><circle cx="71" cy="30" r="5" fill="#6ee7d8"/>
<g fill="#14121c">${EYES[f]}</g>${MOUTH[f][talk ? 1 : 0]}
</svg>`;
}

// ── рисунок человека: есть ли PNG для эмоции ──
const sprite = {};
function loadSprite(face) {
  if (sprite[face] !== undefined || typeof Image === 'undefined') return;
  if (!READY.includes(face)) return; // нет рисунка — без лишнего запроса и ошибки 404
  sprite[face] = null;
  const img = new Image();
  img.onload = () => { sprite[face] = { src: img.src, frames: Math.max(1, Math.round(img.width / img.height)) }; };
  img.src = `src/assets/mascot/${face}.png`;
}

let root = null;
let els = null;
let shown = { key: '', len: 0, t0: 0 };

export function initMascot(state) {
  if (typeof document === 'undefined') return;
  FACES.forEach(loadSprite);
  root = document.createElement('div');
  root.id = 'mascot';
  const portrait = document.createElement('button');
  portrait.className = 'ms-portrait';
  portrait.dataset.tip = MASCOT.name;
  const bubble = document.createElement('div');
  bubble.className = 'ms-bubble';
  const name = document.createElement('div');
  name.className = 'ms-name';
  name.textContent = MASCOT.name;
  const text = document.createElement('div');
  text.className = 'ms-text';
  const foot = document.createElement('div');
  foot.className = 'ms-foot';
  const dots = document.createElement('span');
  dots.className = 'ms-dots';
  const show = document.createElement('button');
  show.className = 'ms-btn';
  show.innerHTML = icon('expand', 14);
  show.dataset.tip = 'Показать где';
  const hide = document.createElement('button');
  hide.className = 'ms-btn';
  hide.innerHTML = icon('chevron-down', 14);
  hide.dataset.tip = 'Свернуть';
  foot.append(dots, show, hide);
  bubble.append(name, text, foot);
  root.append(portrait, bubble);
  document.getElementById('ui').append(root);

  bubble.addEventListener('click', (e) => {
    if (e.target.closest('.ms-btn')) return;
    const full = els.line ? els.line.say.length : 0;
    if (shown.len < full) shown.len = full; // дописать сразу
    else advance(state);
    state.events.push({ type: 'ui_click' });
  });
  show.addEventListener('click', () => {
    const f = els.line && els.line.focus;
    if (f) focusCell(state.camera, f[0], f[1]);
  });
  hide.addEventListener('click', () => { mascotState(state).hidden = true; });
  portrait.addEventListener('click', () => {
    const m = mascotState(state);
    m.hidden = !m.hidden;
    state.events.push({ type: 'ui_click' });
  });
  els = { portrait, bubble, text, dots, show, line: null, face: '', talk: null };
}

function setPortrait(face, talk, blink) {
  const sp = sprite[face] || sprite.neutral;
  const key = `${face}:${talk}:${blink}:${sp ? 1 : 0}`;
  if (els.face === key) return;
  els.face = key;
  if (sp) {
    // кадры: 0 — обычный, 1 — моргнула, 2–3 — речь
    const frame = talk && sp.frames >= 4 ? 2 + (Math.floor(performance.now() / 120) % 2) : blink && sp.frames >= 2 ? 1 : 0;
    els.portrait.innerHTML = `<span class="ms-sprite" style="background-image:url(${sp.src});background-size:${sp.frames * 100}% 100%;background-position:${sp.frames > 1 ? (frame / (sp.frames - 1)) * 100 : 0}% 0"></span>`;
  } else els.portrait.innerHTML = placeholderSvg(face, talk);
}

export function updateMascot(state, visible) {
  if (!root) return;
  const t = performance.now() / 1000;
  if (visible) pickReaction(state, state.events, t);
  const line = visible ? mascotLine(state, t) : null;
  root.style.display = line ? '' : 'none';
  if (!line) return;
  const m = mascotState(state);
  const quiet = line.kind === 'done' || !line.say;
  root.classList.toggle('min', m.hidden || quiet);
  const key = `${line.kind}:${line.say}`;
  if (key !== shown.key) {
    shown = { key, len: 0, t0: t };
    if (m.hidden && line.kind === 'react') m.hidden = false; // реакция разворачивает
    root.classList.remove('new');
    void root.offsetWidth;
    root.classList.add('new');
  }
  els.line = line;
  const full = line.say || '';
  shown.len = Math.max(shown.len, Math.min(full.length, Math.floor((t - shown.t0) * CPS)));
  const txt = full.slice(0, shown.len);
  if (els.text.textContent !== txt) els.text.textContent = txt;
  const talking = shown.len < full.length && !m.hidden;
  const blink = (t % 4.2) < 0.12;
  setPortrait(line.face || 'neutral', talking && Math.floor(t * 8) % 2 === 0, blink);
  const dots = line.total ? `${line.step} / ${line.total}` : '';
  if (els.dots.textContent !== dots) els.dots.textContent = dots;
  els.show.style.display = line.focus ? '' : 'none';
}
