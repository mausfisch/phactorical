// Панель «Чертежи» (клавиша B, TZ-A8 T4): сохранённые машины игрока, строка для обмена.
import { isPanelOpen, togglePanel } from './panels.js';
import { makeSide, showSide, el } from './sidePanel.js';
import { toBlueprint, clipOf, encodeBlueprint, decodeBlueprint, loadBlueprints, saveBlueprints, PRESET_BLUEPRINTS } from '../edit/blueprints.js';
import { drawTile } from '../render/drawComponents.js';
import { themeVersion } from '../render/theme.js';

let root = null;
let body = null;
let builtKey = '';
let message = '';

export function initBlueprints() {
  if (typeof document === 'undefined') return;
  root = makeSide('blueprints', 'Чертежи');
  body = root.querySelector('.side-body');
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

function build(state) {
  body.innerHTML = '';
  const list = loadBlueprints();
  body.append(el('div', 'side-hint', 'Shift + перетаскивание выделяет область, Ctrl+S сохраняет её чертежом.'));
  if (state.blueprintDraft && state.blueprintDraft.tiles.length) {
    const form = el('div', 'bp-form');
    const name = el('input', 'bp-input');
    name.placeholder = 'Название чертежа';
    name.value = `Машина ${list.length + 1}`;
    const save = el('button', 'bp-btn on', 'Сохранить');
    const cancel = el('button', 'bp-btn', 'Отмена');
    save.addEventListener('click', () => {
      list.unshift(toBlueprint(state.blueprintDraft, name.value.trim() || `Машина ${list.length + 1}`));
      saveBlueprints(list);
      state.blueprintDraft = null;
      state.editSel = null;
      message = 'Чертёж сохранён';
      builtKey = '';
    });
    cancel.addEventListener('click', () => {
      state.blueprintDraft = null;
      builtKey = '';
    });
    name.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') save.click();
    });
    form.append(name, save, cancel);
    body.append(form);
    setTimeout(() => name.select(), 0);
  }
  const imp = el('div', 'bp-form');
  const field = el('input', 'bp-input');
  field.placeholder = 'Вставьте строку PHX1:…';
  field.addEventListener('keydown', (e) => e.stopPropagation());
  const add = el('button', 'bp-btn', 'Добавить');
  add.addEventListener('click', () => {
    const r = decodeBlueprint(field.value);
    message = r.ok ? `Добавлен «${r.bp.name}»` : r.error;
    if (r.ok) {
      list.unshift(r.bp);
      saveBlueprints(list);
    }
    builtKey = '';
  });
  imp.append(field, add);
  body.append(imp);
  if (message) body.append(el('div', 'side-msg', message));
  // образцы узлов завода (TZ-B9): ставить можно, удалять — нет
  body.append(el('div', 'bp-section', 'Образцы'));
  for (const bp of PRESET_BLUEPRINTS) {
    const row = el('div', 'bp-row');
    row.append(thumb(bp));
    const info = el('div', 'bp-info');
    info.append(el('div', 'bp-name', bp.name), el('div', 'side-hint', bp.note));
    const acts = el('div', 'bp-acts');
    const put = el('button', 'bp-btn on', 'Поставить');
    put.addEventListener('click', () => {
      state.tool = null;
      state.paste = { clip: clipOf(bp) };
    });
    acts.append(put);
    info.append(acts);
    row.append(info);
    body.append(row);
  }
  body.append(el('div', 'bp-section', 'Мои чертежи'));
  if (!list.length) body.append(el('div', 'side-hint', 'Пока пусто. Соберите машину, выделите её и нажмите Ctrl+S.'));
  list.forEach((bp, i) => {
    const row = el('div', 'bp-row');
    row.append(thumb(bp));
    const info = el('div', 'bp-info');
    info.append(el('div', 'bp-name', bp.name), el('div', 'side-hint', `${bp.w}×${bp.h}, деталей: ${bp.tiles.length}`));
    const acts = el('div', 'bp-acts');
    const mk = (label, fn) => {
      const b = el('button', 'bp-btn', label);
      b.addEventListener('click', fn);
      acts.append(b);
    };
    mk('Поставить', () => {
      state.tool = null;
      state.paste = { clip: clipOf(bp) };
    });
    mk('Строка', () => {
      const str = encodeBlueprint(bp);
      try {
        navigator.clipboard.writeText(str);
        message = 'Строка скопирована';
      } catch {
        message = str;
      }
      builtKey = '';
    });
    mk('Имя', () => {
      const n = el('input', 'bp-input');
      n.value = bp.name;
      n.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          list[i] = { ...bp, name: n.value.trim() || bp.name };
          saveBlueprints(list);
          builtKey = '';
        }
      });
      info.querySelector('.bp-name').replaceWith(n);
      n.focus();
    });
    mk('Удалить', () => {
      list.splice(i, 1);
      saveBlueprints(list);
      message = `Удалён «${bp.name}»`;
      builtKey = '';
    });
    info.append(acts);
    row.append(info);
    body.append(row);
  });
  const close = el('button', 'bp-btn', 'Закрыть  B');
  close.addEventListener('click', () => togglePanel('blueprints', false));
  body.append(close);
}

export function updateBlueprints(state) {
  if (!root) return;
  const open = isPanelOpen('blueprints') && state.scene === 'level';
  showSide(root, open);
  if (!open) return;
  const key = `${themeVersion()}|${state.blueprintDraft ? 'd' : ''}|${loadBlueprints().length}|${message}`;
  if (key !== builtKey) {
    builtKey = key;
    build(state);
  }
}
