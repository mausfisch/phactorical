// Подсказки (TZ-A10): задержка только у первой; пока одна открыта (или закрыта < 600 мс назад) — следующие сразу.
// Источник текста — data-tip (и data-key для клавиши). Без DOM на верхнем уровне модуля.

export const FIRST_DELAY = 500; // мс
export const GRACE = 600; // мс после закрытия, в течение которых следующая подсказка — без задержки

/** Задержка показа: 0, если подсказка открыта или закрылась недавно, иначе FIRST_DELAY. */
export function tipDelay(now, lastHide, isOpen) {
  if (isOpen) return 0;
  return now - lastHide < GRACE ? 0 : FIRST_DELAY;
}

/** «Звук [M]» → { text: 'Звук', key: 'M' }. */
export function splitKey(s) {
  const m = /^(.*?)\s*\[([^\]]+)\]\s*$/.exec(s || '');
  return m ? { text: m[1], key: m[2] } : { text: s || '', key: '' };
}

let tip = null;
let timer = 0;
let open = false;
let lastHide = -1e9;
let current = null;

function place(target) {
  const r = target.getBoundingClientRect();
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  let x = r.left + r.width / 2 - w / 2;
  let y = r.top - h - 8; // над элементом
  if (y < 8) y = r.bottom + 8; // нет места сверху — снизу
  x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
  tip.style.left = `${Math.round(x)}px`;
  tip.style.top = `${Math.round(y)}px`;
}

function show(target) {
  const { text, key } = splitKey(target.dataset.tip);
  tip.textContent = text;
  const k = key || target.dataset.key;
  if (k) {
    const kb = document.createElement('kbd');
    kb.textContent = k;
    tip.append(kb);
  }
  place(target);
  tip.classList.add('in');
  open = true;
}

function hide() {
  clearTimeout(timer);
  if (open) lastHide = performance.now();
  open = false;
  current = null;
  if (tip) tip.classList.remove('in');
}

export function initTooltips() {
  if (typeof document === 'undefined' || tip) return;
  tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'tooltip');
  document.body.append(tip);
  document.addEventListener('pointerover', (ev) => {
    const t = ev.target.closest && ev.target.closest('[data-tip]');
    if (t === current) return;
    if (!t) {
      hide();
      return;
    }
    const wasOpen = open;
    hide();
    current = t;
    const d = tipDelay(performance.now(), wasOpen ? performance.now() : lastHide, false);
    timer = setTimeout(() => current === t && show(t), d);
  });
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('keydown', hide, true);
}
