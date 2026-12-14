// Кассандра (TZ-A22, правки человека 13.12): андроид в три четверти, одна спокойная эмоция.
// Не сидит в углу и не выскакивает сама. В верхней панели — её кнопка; когда есть что сказать, на ней красный «!».
// Щелчок — она выскальзывает слева, за ней полутоновое затемнение, снизу диалоговое окно; игра на паузе.
// Рисунок человека: src/assets/mascot/cassandra.png — лента из 3 кадров (глаза открыты, моргнула, рот открыт).
import { syncSteps, pickReaction, unread, openDialog, closeDialog, dialogNext, mascotState } from './tutorial.js';
import { MASCOT } from '../levels/dialogues.js';
import { icon } from './icons.js';
import { focusCell } from '../render/camera.js';
import { READY, PIXEL, MIRROR } from '../assets/mascot/index.js';
import { tr, getLang } from '../i18n.js';

const CPS = 45; // знаков в секунду
const VOWELS = new Set('аоуыэеияёюaeiouy');

/** Плейсхолдер: девушка-андроид в три четверти, смотрит вправо. frame: 0 — глаза открыты, 1 — моргнула, 2 — рот открыт. */
export function placeholderSvg(frame = 0) {
  const eyes = frame === 1
    ? '<path d="M118 112q7 3 14 0" stroke="#2a2440" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M145 110q5 2 9 0" stroke="#2a2440" stroke-width="2" fill="none" stroke-linecap="round"/>'
    : '<ellipse cx="125" cy="111" rx="7" ry="8.5" fill="#1a1626"/><ellipse cx="126" cy="111" rx="4.6" ry="6" fill="#6ee7d8"/><circle cx="127.5" cy="108.5" r="1.8" fill="#fff"/>'
      + '<ellipse cx="149" cy="110" rx="4.6" ry="7.6" fill="#1a1626"/><ellipse cx="150" cy="110" rx="3" ry="5.2" fill="#6ee7d8"/><circle cx="151" cy="108" r="1.3" fill="#fff"/>';
  const mouth = frame === 2
    ? '<path d="M134 138q6 6 12 0q-6 2-12 0z" fill="#7a3550"/>'
    : '<path d="M134 138q6 2 11 0" stroke="#a05068" stroke-width="2" fill="none" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 192 256" aria-hidden="true">
<defs><linearGradient id="cs-suit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c2545"/><stop offset="1" stop-color="#16121f"/></linearGradient>
<linearGradient id="cs-hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d2ff"/><stop offset="1" stop-color="#8f84d6"/></linearGradient></defs>
<path d="M30 256q4-58 50-74l22-8h34l26 12q34 16 34 70z" fill="url(#cs-suit)"/>
<path d="M82 184l28 30l30-34" fill="none" stroke="#9d8cff" stroke-width="2.5"/><path d="M110 214v42" stroke="#9d8cff" stroke-width="1.5" opacity=".6"/>
<path d="M56 214q20-10 40-6M150 196q16 8 22 26" stroke="#6ee7d8" stroke-width="2" fill="none" opacity=".7"/>
<rect x="104" y="148" width="30" height="34" rx="6" fill="#ddd2dc"/><path d="M104 160h30M104 170h30" stroke="#b7a9bd" stroke-width="1.5"/>
<path d="M88 176q30-10 62 4v10q-30-10-62 0z" fill="#221c38"/><path d="M90 184q30-8 58 4" stroke="#6ee7d8" stroke-width="2" fill="none"/>
<path d="M92 104q-4 40 22 50q20 6 38-12q10-14 8-40q-4-34-36-36q-30 0-32 38z" fill="#ece2ea"/>
<path d="M156 128l8-2" stroke="#b7a9bd" stroke-width="1.2"/><path d="M104 132q-2 10 6 18" stroke="#c9bccb" stroke-width="1.2" fill="none"/>
<circle cx="100" cy="114" r="11" fill="#2a2440"/><circle cx="100" cy="114" r="7" fill="none" stroke="#6ee7d8" stroke-width="2.2"/><circle cx="100" cy="114" r="2.4" fill="#6ee7d8"/>
${eyes}<path d="M116 98q9-4 17 0M143 97q6-2 11 1" stroke="#7d72bf" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<path d="M139 116q3 10-2 14" stroke="#cdb9c8" stroke-width="1.5" fill="none"/>${mouth}
<path d="M88 112q-8-50 34-58q40-6 50 30q4 18-2 34q-4-24-14-30q-8 12-30 14q14-8 16-18q-20 18-44 14q8-4 10-10q-14 10-20 24z" fill="url(#cs-hair)"/>
<path d="M88 112q-6 30 4 50l8-4q-8-20-4-44z" fill="#9b90dd"/>
<rect x="136" y="64" width="22" height="5" rx="2.5" fill="#ff7a86" transform="rotate(14 147 66)"/>
</svg>`;
}

let btn = null;
let root = null;
let els = null;
let shown = '';
let spriteFrames = 0;
let lastT = 0;

function sprite() {
  return READY.includes('cassandra') ? 'src/assets/mascot/cassandra.png' : null;
}

export function initMascot(state) {
  if (typeof document === 'undefined') return;
  // кнопка в верхней панели: маленький портрет и красный «!», когда есть что сказать
  const sys = document.querySelector('#hud .hud-sys');
  btn = document.createElement('button');
  btn.className = 'hud-btn cs-call';
  btn.dataset.tip = MASCOT.name;
  btn.innerHTML = sprite()
    ? `<span class="cs-face" style="background:#1d1830 url(${sprite()}) -18px -12px / auto 72px no-repeat;image-rendering:pixelated"></span><b class="cs-bang">!</b>`
    : `<span class="cs-face">${placeholderSvg(0)}</span><b class="cs-bang">!</b>`;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.ui.dialog) closeDialog(state);
    else openDialog(state);
    state.events.push({ type: 'ui_click' });
  });
  if (sys) sys.prepend(btn);

  root = document.createElement('div');
  root.id = 'cassandra';
  root.innerHTML = `<div class="cs-shade"></div><div class="cs-portrait"></div>
<div class="cs-box"><div class="cs-name">${MASCOT.name}</div><div class="cs-text"></div>
<div class="cs-foot"><span class="cs-step"></span><button class="cs-ib cs-show" data-tip="Показать где">${icon('expand', 15)}</button>
<button class="cs-ib cs-close" data-tip="Закрыть [Esc]">${icon('x', 15)}</button><span class="cs-more">${icon('chevron-down', 18)}</span></div></div>`;
  document.getElementById('ui').append(root);
  root.addEventListener('click', (e) => {
    if (e.target.closest('.cs-close')) closeDialog(state);
    else if (e.target.closest('.cs-show')) {
      const l = state.ui.dialog && state.ui.dialog.lines[state.ui.dialog.i];
      if (l && l.focus) focusCell(state.camera, l.focus[0], l.focus[1]);
      closeDialog(state);
    } else dialogNext(state);
    state.events.push({ type: 'ui_click' });
  });
  els = { portrait: root.querySelector('.cs-portrait'), text: root.querySelector('.cs-text'), step: root.querySelector('.cs-step'), show: root.querySelector('.cs-show'), more: root.querySelector('.cs-more') };
}

let portraitKey = '';
function setPortrait(frame) {
  const src = sprite();
  const key = `${src ? 's' : 'p'}${frame}`;
  if (key === portraitKey) return;
  portraitKey = key;
  if (src && !spriteFrames) {
    // число кадров — по пропорциям картинки (кадр 3:4); один кадр — статичный портрет
    const im = new Image();
    im.onload = () => { spriteFrames = Math.max(1, Math.round(im.width / (im.height * 0.75))); portraitKey = ''; };
    im.src = src;
  }
  const n = spriteFrames || 1;
  const f = Math.min(frame, n - 1);
  els.portrait.innerHTML = src
    ? `<span class="cs-sprite${PIXEL ? ' pixel' : ''}${MIRROR ? ' mirror' : ''}" style="background-image:url(${src});background-size:auto 100%;background-position:${n > 1 ? (f * 100) / (n - 1) : 50}% 100%"></span>`
    : placeholderSvg(frame);
}

export function updateMascot(state, visible) {
  if (!btn) return;
  const now = performance.now() / 1000;
  const dt = lastT ? Math.min(0.1, now - lastT) : 0;
  lastT = now;
  const on = visible && !!state.level && !(state.settings && state.settings.hints === false);
  btn.style.display = on ? '' : 'none';
  if (on) {
    mascotState(state);
    syncSteps(state);
    pickReaction(state, state.events, now);
  }
  btn.classList.toggle('unread', on && unread(state) > 0);
  const d = on ? state.ui.dialog : null;
  root.classList.toggle('open', !!d);
  if (!d) {
    shown = '';
    return;
  }
  const line = d.lines[d.i];
  if (!line) return;
  if (!line.shown) line.shown = line[getLang()] || tr(line.say); // перевод до печати: поле en/kk у реплики, иначе словарь
  d.typed = Math.min(line.say.length, d.typed + dt * CPS);
  const txt = line.shown.slice(0, Math.floor((d.typed / line.say.length) * line.shown.length));
  if (txt !== shown) {
    // голос: слог на каждую новую гласную (частоту режет audio: не чаще 0,15 с)
    if (txt.length > shown.length && txt.startsWith(shown)) {
      const fresh = txt.slice(shown.length).toLowerCase();
      for (const ch of fresh) if (VOWELS.has(ch)) { state.events.push({ type: 'voice', ch }); break; }
    }
    shown = txt;
    els.text.textContent = txt;
  }
  const talking = d.typed < line.say.length;
  const frame = talking && Math.floor(now * 9) % 2 === 0 ? 2 : now % 4.3 < 0.13 ? 1 : 0;
  setPortrait(frame);
  els.step.textContent = line.total ? `${line.step} / ${line.total}` : '';
  els.show.style.display = line.focus ? '' : 'none';
  els.more.style.visibility = talking ? 'hidden' : 'visible';
}
