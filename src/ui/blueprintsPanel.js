// Панель «Чертежи» (клавиша B, TZ-A8 T4): сохранённые машины игрока, строка для обмена.
import { isPanelOpen, togglePanel } from './panels.js';
import { makeSide, showSide, el } from './sidePanel.js';
import { toBlueprint, clipOf, encodeBlueprint, decodeBlueprint, loadBlueprints, saveBlueprints } from '../edit/blueprints.js';
import { drawTile } from '../render/drawComponents.js';
import { themeVersion } from '../render/theme.js';
import { icon as uiIcon } from './icons.js';
import { logEvent } from './events.js';

let root = null;
let body = null;
let builtKey = '';

export function initBlueprints() {
  if (typeof document === 'undefined') return;
  root = makeSide('blueprints', 'Чертежи');
  body = root.querySelector('.side-body');
  const h = root.querySelector('.side-title');
  h.dataset.tip = 'Shift и мышь выделяют область, Ctrl+S сохраняет её чертежом.';
  const close = document.createElement('button');
  close.className = 'bp-ib side-close';
  close.innerHTML = uiIcon('x', 15);
  close.dataset.tip = 'Закрыть [B]';
  close.addEventListener('click', () => togglePanel('blueprints', false));
  h.append(close);
}

/** Миниатюра чертежа тем же художником, что и сцена. */
function thumb(bp, W = 72, H = 52) {
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  cv.style.width = `${W}px`;
  cv.style.height = `${H}px`;
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  const n = bp.w + bp.h;
  const z = Math.min(W / (n * 32), H / (n * 16 + 40));
  const view = {
    scale: z,
    pass: 'color',
    toScreen: (x, y, h) => ({ sx: W / 2 + (x - y - (bp.w - bp.h) / 2) * 32 * z, sy: H - 6 + ((x + y - n) * 16 - h * 16) * z }),
  };
  const tiles = [...bp.tiles].sort((a, b) => a.dx + a.dy - (b.dx + b.dy));
  for (const t of tiles) {
    drawTile(ctx, view, { type: t.type, rot: t.rot, params: t.params }, t.dx, t.dy, { status: 'ok', omega: 0, info: {} },
      { tile: true, angle: t.rot * (Math.PI / 2), phase: 0.6, belt: 0.2, strike: 0.2, t: 0, scale: 1, lift: 0, du: 0, dv: 0, es: 4 }, null);
  }
  return cv;
}

const iconBtn = (name, tip, fn) => {
  const b = el('button', 'bp-ib');
  b.innerHTML = uiIcon(name, 15);
  b.dataset.tip = tip;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    fn();
  });
  return b;
};

/** Карточка чертежа: миниатюра и имя; щелчок — взять в руку. Подробности — в подсказке. */
function card(state, bp, tip, extra) {
  const c = el('button', 'bp-card');
  c.dataset.tip = tip;
  c.append(thumb(bp, 120, 76), el('span', 'bp-name', bp.name));
  c.addEventListener('click', () => {
    state.tool = null;
    state.paste = { clip: clipOf(bp) };
  });
  if (extra) {
    const acts = el('span', 'bp-acts');
    for (const b of extra) acts.append(b);
    c.append(acts);
  }
  return c;
}

function build(state) {
  body.innerHTML = '';
  const list = loadBlueprints();
  if (state.blueprintDraft && state.blueprintDraft.tiles.length) {
    const form = el('div', 'bp-form');
    const name = el('input', 'bp-input');
    name.placeholder = 'Название';
    name.value = `Машина ${list.length + 1}`;
    const save = iconBtn('check', 'Сохранить [Enter]', () => {
      list.unshift(toBlueprint(state.blueprintDraft, name.value.trim() || `Машина ${list.length + 1}`));
      saveBlueprints(list);
      state.blueprintDraft = null;
      state.editSel = null;
      logEvent(state, { kind: 'bp_saved', text: 'Чертёж сохранён.', label: name.value.trim() || 'Чертёж', icon: 'layers' });
      builtKey = '';
    });
    save.classList.add('on');
    const cancel = iconBtn('x', 'Отмена [Esc]', () => {
      state.blueprintDraft = null;
      builtKey = '';
    });
    name.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') save.click();
      if (e.key === 'Escape') cancel.click();
    });
    form.append(name, save, cancel);
    body.append(form);
    setTimeout(() => name.select(), 0);
  }
  // только чертежи игрока: игра сама за игрока не строит (решение человека 13.12, образцы убраны)
  const grid = el('div', 'bp-grid');
  if (!list.length) {
    const empty = el('div', 'bp-empty');
    empty.innerHTML = uiIcon('layers', 28);
    empty.dataset.tip = 'Выдели машину Shift и мышью, потом нажми Ctrl+S.';
    grid.append(empty);
  }
  list.forEach((bp, i) => {
    const copy = iconBtn('copy', 'Скопировать строку чертежа', () => {
      const str = encodeBlueprint(bp);
      try {
        navigator.clipboard.writeText(str);
        logEvent(state, { kind: 'bp_copy', text: 'Строка чертежа скопирована.', label: bp.name, icon: 'copy' });
      } catch {
        prompt('Строка чертежа', str);
      }
    });
    const ren = iconBtn('pencil', 'Переименовать', () => {
      const n = prompt('Название', bp.name);
      if (n && n.trim()) {
        list[i] = { ...bp, name: n.trim() };
        saveBlueprints(list);
        builtKey = '';
      }
    });
    const del = iconBtn('trash-2', 'Удалить', () => {
      list.splice(i, 1);
      saveBlueprints(list);
      logEvent(state, { kind: 'bp_del', text: `Чертёж «${bp.name}» удалён.`, label: bp.name, icon: 'trash-2' });
      builtKey = '';
    });
    grid.append(card(state, bp, `${bp.w}×${bp.h}, ${bp.tiles.length} дет.`, [copy, ren, del]));
  });
  body.append(grid);
  // вставка строки чертежа — поле с кнопкой-значком
  const imp = el('div', 'bp-form');
  const field = el('input', 'bp-input');
  field.placeholder = 'PHX1:…';
  field.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') add.click();
  });
  const add = iconBtn('clipboard-paste', 'Добавить чертёж из строки', () => {
    const r = decodeBlueprint(field.value);
    if (r.ok) {
      list.unshift(r.bp);
      saveBlueprints(list);
      logEvent(state, { kind: 'bp_add', text: `Чертёж «${r.bp.name}» добавлен.`, label: r.bp.name, icon: 'layers' });
    } else logEvent(state, { kind: 'bp_bad', text: r.error, label: r.error, icon: 'ban', level: 'warn' });
    builtKey = '';
  });
  imp.append(field, add);
  body.append(imp);
}

export function updateBlueprints(state) {
  if (!root) return;
  const open = isPanelOpen('blueprints') && state.scene === 'level';
  showSide(root, open);
  if (!open) return;
  const key = `${themeVersion()}|${state.blueprintDraft ? 'd' : ''}|${JSON.stringify(loadBlueprints().map((b) => b.name))}`;
  if (key !== builtKey) {
    builtKey = key;
    build(state);
  }
}
