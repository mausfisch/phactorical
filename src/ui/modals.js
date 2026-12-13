// Окна: карточка главы, победа, титры (TZ-A4 T3). Владелец — TZ-A4.
import { goalNumbers } from './goals.js';
import { itemIcon, itemName, icon as uiIcon } from './icons.js';
import { fmt } from '../fmt.js';
import { COMPONENTS } from '../components.js';
import { drawIcon } from '../render/drawComponents.js';
import { formulaById, FORMULAS } from '../formulas.js';

let keyHandler = null;
let activeCard = null;
let returnFocus = null;
let blocked = [];

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
const txt = (tag, cls, text) => {
  const e = el(tag, cls);
  e.textContent = text;
  return e;
};

/** Закрыть все окна. */
export function hideAll() {
  if (typeof document === 'undefined') return;
  const root = document.getElementById('modals');
  if (root) root.innerHTML = '';
  if (keyHandler) {
    window.removeEventListener('keydown', keyHandler, true);
    keyHandler = null;
  }
  activeCard = null;
  for (const element of blocked) element.inert = false;
  blocked = [];
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  returnFocus = null;
}

/** Открыт ли блокирующий игровой ввод диалог. */
export function isModalOpen() {
  return activeCard !== null;
}

/** Открыть окно: затемнение + карточка; Enter нажимает главную кнопку. */
function open(card, primary) {
  hideAll();
  const root = document.getElementById('modals');
  activeCard = card;
  returnFocus = document.activeElement;
  blocked = [document.getElementById('game'), ...root.parentElement.children]
    .filter((element) => element && element !== root && !element.inert);
  for (const element of blocked) element.inert = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  const title = card.querySelector('h2');
  if (title) {
    title.id = 'game-dialog-title';
    card.setAttribute('aria-labelledby', title.id);
  }
  const back = el('div', 'modal-back');
  back.append(card);
  root.append(back);
  requestAnimationFrame(() => back.classList.add('in'));
  if (primary) {
    keyHandler = (e) => {
      if (e.key === 'Enter' && !card.contains(document.activeElement)) {
        e.preventDefault();
        e.stopPropagation();
        primary.click();
      }
    };
    window.addEventListener('keydown', keyHandler, true);
    primary.focus({ preventScroll: true });
  }
}

function button(label, cls, fn) {
  const b = txt('button', `modal-btn ${cls || ''}`, label);
  b.addEventListener('click', () => {
    hideAll();
    if (fn) fn();
  });
  return b;
}

function icon(type) {
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.round(48 * dpr);
  cv.style.width = cv.style.height = '48px';
  const c = cv.getContext('2d');
  c.scale(dpr, dpr);
  drawIcon(c, type, 48);
  return cv;
}

/** Карточка перед главой. */
export function showIntro(level, onStart, onStarter) {
  if (typeof document === 'undefined' || !level) {
    if (onStart) onStart();
    return;
  }
  const card = el('div', 'modal-card');
  const kick = txt('div', 'modal-kicker', level.sandbox ? 'Свободный режим' : `Глава ${level.index}`);
  if (!level.sandbox) kick.dataset.num = String(level.index).padStart(2, '0');
  card.append(kick);
  card.append(txt('h2', 'modal-title', level.title), txt('div', 'modal-sub', level.subtitle || ''));
  card.append(txt('p', 'modal-text', level.intro || ''));
  if (level.goal) {
    // требования — значком предмета и числом в минуту, как вехи Satisfactory
    const n = goalNumbers({ ...level.goal, target: level.goal.rate, current: 0 });
    const g = el('div', 'modal-req');
    const slot = el('span', 'rq-slot');
    slot.innerHTML = itemIcon(level.goal.item, 30);
    slot.dataset.tip = itemName(level.goal.item);
    const v = el('div', 'modal-req-v');
    v.innerHTML = `<b>${fmt(n.target, '')}</b> ${n.unit}<span>${uiIcon('timer', 14)} ${level.goal.hold} с</span>`;
    g.append(txt('div', 'modal-label', 'Требования'), slot, v);
    g.dataset.tip = `${level.goal.text}, держать ${level.goal.hold} секунд подряд.`;
    card.append(g);
  }
  if (!level.sandbox && level.palette && level.palette.length) {
    card.append(txt('div', 'modal-label', 'Детали'));
    const row = el('div', 'modal-icons');
    for (const type of level.palette) {
      const def = COMPONENTS[type];
      if (!def) continue;
      const it = el('div', 'modal-icon');
      it.append(icon(type));
      it.dataset.tip = def.name;
      row.append(it);
    }
    card.append(row);
  }
  const fs = (level.formulasAtStart || []).map(formulaById).filter(Boolean);
  if (fs.length) {
    card.append(txt('div', 'modal-label', 'Формулы'));
    for (const f of fs) {
      const r = el('div', 'modal-formula');
      r.append(txt('span', 'modal-formula-title', f.title), el('span', 'modal-formula-html math', f.html));
      card.append(r);
    }
  }
  const start = button('Начать', 'primary', onStart);
  const acts = el('div', 'modal-actions');
  acts.append(start);
  if (onStarter) acts.append(button('Настроить готовую схему', '', onStarter));
  card.append(acts);
  open(card, start);
}

const mmss = (s) => `${String(Math.floor((s || 0) / 60)).padStart(2, '0')}:${String(Math.floor((s || 0) % 60)).padStart(2, '0')}`;

/** Окно победы. */
export function showWin(level, stats, onNext, onStay) {
  if (typeof document === 'undefined') {
    if (onNext) onNext();
    return;
  }
  const card = el('div', 'modal-card win');
  const kick = txt('div', 'modal-kicker', `Глава ${level.index}`);
  kick.dataset.num = String(level.index).padStart(2, '0');
  card.append(kick, txt('h2', 'modal-title', 'Глава пройдена'));
  const grid = el('div', 'modal-stats');
  // значок + число; что это — в подсказке (переделка 13.12)
  const stat = (ic, v, tip) => {
    const s = el('div', 'modal-stat');
    const k = el('div', 'modal-stat-k');
    k.innerHTML = ic;
    s.append(txt('div', 'modal-stat-v', v), k);
    s.dataset.tip = tip;
    grid.append(s);
  };
  const goalItem = level.goal && level.goal.item;
  stat(goalItem ? itemIcon(goalItem, 22) : uiIcon('flag', 18), stats.achieved || '—', 'Сколько завод выдавал в конце.');
  stat(uiIcon('timer', 18), mmss(stats.time), 'Время на главу.');
  stat(uiIcon('sigma', 18), String(stats.formulas ?? 0), 'Открыто формул.');
  card.append(grid);
  const next = button(level.next === 'rocket' ? 'К космодрому' : 'Дальше', 'primary', onNext);
  const stay = button('Остаться на уровне', '', onStay);
  const acts = el('div', 'modal-actions');
  acts.append(next, stay);
  card.append(acts);
  open(card, next);
}

/** Финальные титры. */
export function showEnding(onMenu, { demo = false } = {}) {
  if (typeof document === 'undefined') return;
  const card = el('div', 'modal-card ending');
  const title = demo ? 'Лаборатория завершена' : 'Ты прошёл путь от рычага до орбиты';
  card.append(txt('div', 'modal-kicker', 'Финал'), txt('h2', 'modal-title', title));
  const summary = demo
    ? 'Подъёмник заработал, передачу настроили, ракета набрала нужный запас скорости. В кампании тебя ждут паровая машина и собственный завод.'
    : 'Каждая из этих формул работала у тебя на заводе:';
  card.append(txt('p', 'modal-text', summary));
  const list = el('div', 'modal-formulas');
  const formulas = demo ? ['lever', 'gear_ratio', 'tsiolkovsky'].map(formulaById) : FORMULAS;
  for (const f of formulas) {
    const r = el('div', 'modal-formula');
    r.append(txt('span', 'modal-formula-title', f.title), el('span', 'modal-formula-html math', f.html));
    list.append(r);
  }
  card.append(list, txt('p', 'modal-authors', 'Команда: MissMadina'));
  const menu = button('В меню', 'primary', onMenu);
  const acts = el('div', 'modal-actions');
  acts.append(menu);
  card.append(acts);
  open(card, menu);
}
