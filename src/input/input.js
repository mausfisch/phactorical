// Мышь и клавиатура (docs/GDD.md §6, TZ-A1 задача 5). Владелец — TZ-A1.
// Обработчики указателя вызываются по убыванию priority до первого true;
// встроенный обработчик установки — priority 0 (A2 ставит свои выше).
import { escapeChain } from '../ui/ui.js';
import { toggleKeysHelp } from '../ui/keysHelp.js';
import { toggleMinimap } from '../ui/minimap.js';
import { dialogNext, talkAbout } from '../ui/tutorial.js';
import { toGrid } from '../render/iso.js';
import { togglePerf } from '../ui/perfOverlay.js';
import { openFinder } from '../ui/finder.js';
import { panBy, zoomAt, clampCamera, fitCamera, rubberClamp, stepCamera, flyTo } from '../render/camera.js';
import { place, remove, rotate, lineCells, canPlace } from './placement.js';
import { getTile } from '../state.js';
import { cellOwned, plotKey, buyPlot, plots } from '../sandboxEco.js';
import { C } from '../physics.js';
import { COMPONENTS, outSides } from '../components.js';
import { touch as touchParam } from '../edit/history.js';
import { toggleMute } from '../audio/audio.js';
import { initPalette, updatePalette, selectTool, visibleTools, focusSearch, cycleGroup } from '../ui/palette.js';
import { begin, commit, flush, undo, redo } from '../edit/history.js';
import { copyRegion, rotateClip, canPaste, paste, removeArea, pasteOrigin } from '../edit/selection.js';
import { togglePanel } from '../ui/panels.js';
import { openWorkshop, closeWorkshop } from '../ui/workshop.js';
import { isModalOpen } from '../ui/modals.js';

const LINE_TYPES = new Set(['shaft', 'belt', 'pole']); // опоры ЛЭП тянутся через пролёт C.POLE_SPAN
const LAB_KEYS = new Set(['KeyF', 'KeyL', 'KeyM', 'KeyP', 'Space']); // лаборатория Codex: какие клавиши работают на стенде
const PAN_SPEED = 600; // px/с
const PAN_KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [1, 0], ArrowLeft: [1, 0],
  KeyD: [-1, 0], ArrowRight: [-1, 0],
};

const handlers = [];
const held = new Set();
let canvasRef = null;
let stateRef = null;
let drag = null;
let lastT = 0;
let fittedGrid = null;

/** Регистрирует обработчик указателя { priority, down, move, up }. */
export function addPointerHandler(handler) {
  handlers.push(handler);
  handlers.sort((a, b) => (b.priority || 0) - (a.priority || 0));
}

function screenSize() {
  return {
    W: (canvasRef && canvasRef.clientWidth) || window.innerWidth,
    H: (canvasRef && canvasRef.clientHeight) || window.innerHeight,
  };
}

function hitOf(ev) {
  const r = canvasRef.getBoundingClientRect();
  const sx = ev.clientX - r.left;
  const sy = ev.clientY - r.top;
  const { W, H } = screenSize();
  const g = toGrid(sx, sy, stateRef.camera, W, H);
  return { gx: g.x, gy: g.y, sx, sy };
}

function active() {
  return !!(stateRef && stateRef.scene === 'level' && stateRef.level && !isModalOpen());
}

/** Начать перетаскивание карты. */
function startPan(state, ev) {
  const c = state.camera;
  c.vx = 0;
  c.vy = 0;
  drag = { kind: 'pan', lastX: ev.clientX, lastY: ev.clientY, raw: { x: c.x, y: c.y, zoom: c.zoom }, samples: [[performance.now(), c.x, c.y]] };
}

/** Отпустили: камера получает скорость последних 100 мс и едет дальше (инерция stepCamera). */
function releasePan(state) {
  const s = drag.samples;
  const a = s[0];
  const b = s[s.length - 1];
  const dt = (b[0] - a[0]) / 1000;
  const fresh = performance.now() - b[0] < 80; // замер — только если мышь двигалась перед отпусканием
  state.camera.vx = dt > 0.01 && fresh ? (b[1] - a[1]) / dt : 0;
  state.camera.vy = dt > 0.01 && fresh ? (b[2] - a[2]) / dt : 0;
}

const builtin = {
  priority: 0,
  down(ev, state, hit) {
    if (state.level.lab) {
      if (ev.button === 0 || ev.button === 1) startPan(state, ev);
      return true;
    }
    if (ev.button === 1) {
      startPan(state, ev);
      return true;
    }
    if (ev.button === 2) {
      if (ev.shiftKey && getTile(state, hit.gx, hit.gy)) {
        copySettings(state, hit.gx, hit.gy); // Shift+ПКМ — запомнить настройки детали (как в Factorio)
        return true;
      }
      if (state.paste) {
        state.paste = null; // ПКМ отменяет вставку
        return true;
      }
      // ПКМ с протяжкой — снести всё по пути одним действием отмены (TZ-A15)
      begin(state, 'erase');
      remove(state, hit.gx, hit.gy);
      drag = { kind: 'erase', done: new Set([`${hit.gx},${hit.gy}`]) };
      return true;
    }
    if (ev.button !== 0) return false;
    // вставка буфера или чертежа: клик ставит, режим остаётся (можно штамповать)
    if (state.paste) {
      const o = pasteOrigin(state.paste.clip, hit.gx, hit.gy);
      if (!paste(state, state.paste.clip, o.x, o.y)) {
        const bad = canPaste(state, state.paste.clip, o.x, o.y).bad[0];
        state.events.push({ type: 'place_denied', x: hit.gx, y: hit.gy, reason: bad ? `Не встаёт: ${bad.reason.toLowerCase()}` : 'Буфер пуст' });
      }
      return true;
    }
    // Shift+ЛКМ по детали того же типа — применить запомненные настройки (TZ-A15)
    if (ev.shiftKey && !state.tool && pasteSettings(state, hit.gx, hit.gy)) return true;
    // Shift + перетаскивание — выделение области (TZ-A8)
    if (ev.shiftKey && !state.tool) {
      state.editSel = { x0: hit.gx, y0: hit.gy, x1: hit.gx, y1: hit.gy };
      drag = { kind: 'select' };
      return true;
    }
    if (state.tool) {
      const t = state.tool;
      if (LINE_TYPES.has(t.type)) begin(state, 'line'); // протягивание — одно действие истории
      const placed = place(state, t.type, hit.gx, hit.gy, t.rot);
      if (placed && t.params) {
        const nt = getTile(state, hit.gx, hit.gy);
        if (nt) nt.params = { ...nt.params, ...t.params }; // пипетка переносит настройки
      }
      if (LINE_TYPES.has(t.type)) {
        drag = { kind: 'line', type: t.type, start: { x: hit.gx, y: hit.gy }, startPlaced: placed, rotated: false, done: new Set([`${hit.gx},${hit.gy}`]) };
      }
      return true;
    }
    // песочница (13.12): щелчок по чужому участку — купить его
    if (!cellOwned(state, hit.gx, hit.gy) && hit.gx >= 0 && hit.gy >= 0 && hit.gx < state.grid.w && hit.gy < state.grid.h) {
      const key = plotKey(hit.gx, hit.gy);
      if (!buyPlot(state, key)) state.events.push({ type: 'place_denied', x: hit.gx, y: hit.gy, reason: plots(state).find((p) => p.key === key)?.buyable ? 'Не хватает жетонов: продай что-нибудь на рынке' : 'Сначала купи соседний участок' });
      return true;
    }
    if (getTile(state, hit.gx, hit.gy)) {
      state.selected = { x: hit.gx, y: hit.gy };
      state.events.push({ type: 'selected', x: hit.gx, y: hit.gy });
      talkAbout(state, hit.gx, hit.gy, true); // 13.12: в главах Кассандра один раз рассказывает о детали
    } else {
      state.selected = null;
      // Якоб/Постел (TZ-A10): тянуть пустое место левой кнопкой — двигать карту, как в любых картах
      startPan(state, ev);
    }
    return true;
  },
  move(ev, state, hit) {
    if (!drag) return false;
    if (drag.kind === 'pan') {
      // камера идёт за «сырой» точкой; за краем поля — резинка
      panBy(drag.raw, ev.clientX - drag.lastX, ev.clientY - drag.lastY);
      drag.lastX = ev.clientX;
      drag.lastY = ev.clientY;
      const c = state.camera;
      c.x = rubberClamp(drag.raw.x, 0, state.grid.w);
      c.y = rubberClamp(drag.raw.y, 0, state.grid.h);
      const t = performance.now();
      drag.samples.push([t, c.x, c.y]);
      while (drag.samples.length > 2 && t - drag.samples[0][0] > 100) drag.samples.shift();
      return true;
    }
    if (drag.kind === 'erase') {
      const k = `${hit.gx},${hit.gy}`;
      if (!drag.done.has(k)) {
        drag.done.add(k);
        if (getTile(state, hit.gx, hit.gy)) remove(state, hit.gx, hit.gy);
      }
      return true;
    }
    if (drag.kind === 'select') {
      state.editSel.x1 = hit.gx;
      state.editSel.y1 = hit.gy;
      return true;
    }
    if (drag.kind === 'line') {
      const L = lineCells(drag.start.x, drag.start.y, hit.gx, hit.gy);
      if (drag.type === 'pole') {
        // опоры — через каждые C.POLE_SPAN клеток от первой, чтобы провод дотягивался
        L.cells.forEach((c, i) => {
          const k = `${c.x},${c.y}`;
          if (i % C.POLE_SPAN || drag.done.has(k)) return;
          drag.done.add(k);
          if (canPlace(state, 'pole', c.x, c.y, 0).ok) place(state, 'pole', c.x, c.y, 0);
        });
        return true;
      }
      if (L.cells.length > 1 && !drag.rotated) {
        // первая клетка линии разворачивается вдоль линии
        const st = getTile(state, drag.start.x, drag.start.y);
        if (drag.startPlaced && st && st.type === drag.type) st.rot = L.rot;
        if (state.tool) state.tool.rot = L.rot;
        drag.rotated = true;
      }
      for (const c of L.cells) {
        const k = `${c.x},${c.y}`;
        if (drag.done.has(k)) continue;
        drag.done.add(k);
        if (canPlace(state, drag.type, c.x, c.y, L.rot).ok) place(state, drag.type, c.x, c.y, L.rot);
      }
      return true;
    }
    return false;
  },
  up(ev, state) {
    const was = !!drag;
    if (drag && drag.kind === 'pan') releasePan(state);
    if (drag && (drag.kind === 'line' || drag.kind === 'erase')) commit(state);
    drag = null;
    return was;
  },
};

function dispatch(kind, ev) {
  if (!active()) return;
  const hit = hitOf(ev);
  for (const h of handlers) {
    if (h[kind] && h[kind](ev, stateRef, hit)) return;
  }
}

function onKeyDown(ev) {
  if (isModalOpen()) {
    held.clear();
    return;
  }
  // мастерская (TZ-A13): пока открыта, игра клавиш не слышит; Esc и E закрывают
  const S = stateRef;
  // диалог Кассандры (TZ-A22): Пробел и Enter листают, Esc закрывает; игра клавиш не слышит
  if (S && S.ui && S.ui.dialog) {
    if (ev.code === 'Escape') escapeChain(S);
    else if (ev.code === 'Space' || ev.code === 'Enter') dialogNext(S);
    ev.preventDefault();
    return;
  }
  if (ev.key === 'Alt' && S && S.ui && S.scene === 'level') {
    S.ui.altView = true; // режим Alt (TZ-A16 T2): что выдаёт каждая машина
    ev.preventDefault(); // иначе браузер уводит фокус в меню окна
    return;
  }
  if (S && S.ui && S.ui.workshop) {
    if (ev.code === 'Escape' || ev.code === 'KeyE') closeWorkshop(S);
    return;
  }
  if (ev.code === 'KeyE' && active() && S.selected && !S.level.lab && !(ev.target && /INPUT|TEXTAREA/.test(ev.target.tagName))) {
    openWorkshop(S, S.selected.x, S.selected.y);
    return;
  }
  if (!active()) return;
  const tag = ev.target && ev.target.tagName;
  const textInput = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || ev.target?.isContentEditable;
  const s = stateRef;
  const mapSearch = ev.code === 'KeyF' && ev.target?.classList?.contains('pal-search');
  if (textInput && !mapSearch) return;
  if (s.level.lab && !PAN_KEYS[ev.code] && !LAB_KEYS.has(ev.code)) return;
  if ((ev.ctrlKey || ev.metaKey) && editKey(ev, s)) {
    ev.preventDefault();
    return;
  }
  if (textInput) return;
  if (PAN_KEYS[ev.code]) {
    held.add(ev.code);
    if (ev.code.startsWith('Arrow')) ev.preventDefault();
    return;
  }
  switch (ev.code) {
    case 'KeyR':
      rotateTool(s, ev.shiftKey ? -1 : 1);
      break;
    case 'KeyQ':
      // как в Factorio: в руке что-то есть — Q убирает; рука пуста — пипетка
      if (!dropTool(s) && s.hover) pipette(s, s.hover.x, s.hover.y);
      break;
    case 'KeyO':
      cycleOut(s); // 13.12: куда выходит продукт — по кругу, стрелка показывает сторону
      break;
    case 'Tab':
      cycleGroup(s, ev.shiftKey ? -1 : 1);
      ev.preventDefault();
      break;
    case 'Escape':
      escapeChain(s); // TZ-A14: одна цепочка на всю игру (ui.js)
      break;
    case 'Delete':
    case 'Backspace':
      if (s.editSel) removeArea(s, s.editSel);
      else if (s.selected) remove(s, s.selected.x, s.selected.y);
      break;
    case 'KeyB':
      togglePanel('blueprints');
      break;
    case 'KeyT':
      togglePanel('stats');
      break;
    case 'Slash':
      if (ev.shiftKey || ev.key === '?') {
        toggleKeysHelp(s);
        break;
      }
      focusSearch(s);
      ev.preventDefault();
      break;
    case 'KeyF':
      s.physicsView = !s.physicsView;
      break;
    case 'KeyL':
      s.settings.lighting = s.settings.lighting === false;
      break;
    case 'Space':
      if (tag === 'BUTTON' || tag === 'SUMMARY') break;
      s.paused = !s.paused;
      ev.preventDefault();
      break;
    case 'KeyP':
      togglePerf(); // замеры кадра (TZ-A9)
      break;
    case 'KeyM':
      toggleMute();
      s.settings.muted = !s.settings.muted; // как кнопка в HUD: флаг для иконки
      break;
    case 'KeyN':
      toggleMinimap(s);
      break;
    case 'KeyH':
      goHome(s); // к складу главы или к центру поля
      break;
    default:
      if (/^Digit[1-4]$/.test(ev.code) && (ev.shiftKey || ev.altKey)) {
        // закладки вида (TZ-A18): Shift+1…4 — запомнить, Alt+1…4 — перелететь
        ev.preventDefault();
        const i = Number(ev.code.slice(5));
        if (ev.shiftKey) saveView(s, i);
        else loadView(s, i);
        break;
      }
      if (/^Digit[0-9]$/.test(ev.code)) {
        const n = Number(ev.code.slice(5));
        const type = visibleTools(s)[(n === 0 ? 10 : n) - 1];
        if (type) selectTool(s, type);
      }
  }
}

/** H — домой: к складу главы (первому), иначе к центру поля. */
export function goHome(s) {
  const g = s.grid;
  const start = s.level?.start;
  const firstLocked = g.tiles.findIndex((tile) => tile?.locked && tile.type === 'storage');
  const i = firstLocked < 0 ? g.tiles.findIndex((tile) => tile?.type === 'storage') : firstLocked;
  const at = start ? { x: start.x + 0.5, y: start.y + 0.5 }
    : i < 0 ? { x: g.w / 2, y: g.h / 2 } : { x: i % g.w + 0.5, y: Math.floor(i / g.w) + 0.5 };
  flyTo(s.camera, at.x, at.y, Math.max(s.camera.zoom, 1));
}

const viewsOf = (s) => {
  s.ui.views = s.ui.views || {};
  const id = (s.level && s.level.id) || '';
  return (s.ui.views[id] = s.ui.views[id] || {});
};

/** Shift+1…4: запомнить вид. */
export function saveView(s, i) {
  viewsOf(s)[i] = { x: s.camera.x, y: s.camera.y, zoom: s.camera.zoom };
  s.events.push({ type: 'view_saved', n: i }, { type: 'ui_click' });
}

/** Alt+1…4: перелететь к запомненному виду (false — пусто). */
export function loadView(s, i) {
  const v = viewsOf(s)[i];
  if (!v) return false;
  flyTo(s.camera, v.x, v.y, v.zoom);
  return true;
}

/** Убрать из руки инструмент или вставку (Q). true — было что убирать. */
export function dropTool(s) {
  if (!s.tool && !s.paste) return false;
  s.tool = null;
  s.paste = null;
  s.events.push({ type: 'ui_click' });
  return true;
}

/** Пипетка Q (TZ-A15): взять тип, поворот и параметры детали под курсором; над пустым — снять инструмент. */
export function pipette(s, x, y) {
  const t = getTile(s, x, y);
  if (!t || t.locked) {
    s.tool = null;
    return;
  }
  s.paste = null;
  const { mods, ...params } = t.params || {};
  s.tool = { type: t.type, rot: t.rot || 0, params };
}

/** Shift+ПКМ: запомнить настройки детали (без улучшений: они стоят денег). */
export function copySettings(s, x, y) {
  const t = getTile(s, x, y);
  if (!t) return false;
  const { mods, ...params } = t.params || {};
  s.settingsClip = { type: t.type, params };
  s.events.push({ type: 'settings_copied', x, y }, { type: 'ui_click' });
  return true;
}

/** Shift+ЛКМ: применить запомненные настройки к детали того же типа (одно действие отмены). */
export function pasteSettings(s, x, y) {
  const t = getTile(s, x, y);
  const c = s.settingsClip;
  if (!t || !c || t.type !== c.type || t.locked) return false;
  touchParam(s, x, y);
  const mods = t.params && t.params.mods;
  t.params = { ...c.params, ...(mods ? { mods } : {}) };
  s.events.push({ type: 'settings_pasted', x, y }, { type: 'param_changed', x, y, key: '*' }, { type: 'ui_click' });
  return true;
}

/**
 * O — следующая сторона выхода продукта: у инструмента (ставится уже так), иначе у детали под курсором или выбранной.
 * true — что-то поменялось.
 */
export function cycleOut(s) {
  const next = (type, cur) => {
    const sides = outSides(type);
    if (sides.length < 2) return null;
    const def0 = COMPONENTS[type].items.out;
    const i = sides.indexOf(cur || def0);
    const sd = sides[(i + 1) % sides.length];
    return sd === def0 ? undefined : sd;
  };
  if (s.tool) {
    if (outSides(s.tool.type).length < 2) return false;
    const sd = next(s.tool.type, s.tool.params && s.tool.params.out);
    s.tool.params = { ...(s.tool.params || {}), out: sd };
    if (sd === undefined) delete s.tool.params.out;
    s.events.push({ type: 'ui_click' });
    return true;
  }
  const at = s.hover && getTile(s, s.hover.x, s.hover.y) ? s.hover : s.selected;
  const tile = at && getTile(s, at.x, at.y);
  if (!tile || tile.locked || outSides(tile.type).length < 2) return false;
  const sd = next(tile.type, tile.params && tile.params.out);
  touchParam(s, at.x, at.y, `param:${at.x},${at.y}:out`);
  tile.params = { ...(tile.params || {}), out: sd };
  if (sd === undefined) delete tile.params.out;
  s.events.push({ type: 'param_changed', x: at.x, y: at.y, key: 'out', value: sd }, { type: 'ui_click' });
  return true;
}

/** R — по часовой, Shift+R — против (вставка, инструмент или выбранная деталь). */
export function rotateTool(s, dir = 1) {
  const turn = (r) => (((r || 0) + dir) % 4 + 4) % 4;
  if (s.paste) {
    let c = s.paste.clip;
    for (let i = 0; i < (dir > 0 ? 1 : 3); i++) c = rotateClip(c);
    s.paste.clip = c;
  } else if (s.tool) s.tool.rot = turn(s.tool.rot);
  else if (s.selected) for (let i = 0; i < (dir > 0 ? 1 : 3); i++) rotate(s, s.selected.x, s.selected.y);
}

/** Ctrl/Cmd-сочетания песочницы (TZ-A8): отмена, повтор, буфер, чертёж. true — обработано. */
function editKey(ev, s) {
  switch (ev.code) {
    case 'KeyF': openFinder(s); return true;
    case 'KeyZ':
      if (ev.shiftKey) redo(s);
      else undo(s);
      return true;
    case 'KeyY':
      redo(s);
      return true;
    case 'KeyC':
    case 'KeyX':
      if (!s.editSel) return false;
      s.clipboard = copyRegion(s, s.editSel);
      if (ev.code === 'KeyX') removeArea(s, s.editSel);
      s.editSel = null;
      return true;
    case 'KeyV':
      if (!s.clipboard || !s.clipboard.tiles.length) return false;
      s.tool = null;
      s.paste = { clip: s.clipboard };
      return true;
    case 'KeyS':
      if (!s.editSel) return false;
      s.blueprintDraft = copyRegion(s, s.editSel);
      togglePanel('blueprints', true);
      return true;
    default:
      return false;
  }
}

/** Подключает обработчики к канвасу и окну. */
export function initInput(canvas, state) {
  canvasRef = canvas;
  stateRef = state;
  addPointerHandler(builtin);
  initPalette(state);
  if (!canvas || typeof window === 'undefined') return;

  canvas.addEventListener('pointerdown', (ev) => {
    if (canvas.setPointerCapture) canvas.setPointerCapture(ev.pointerId);
    dispatch('down', ev);
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!active()) return;
    const hit = hitOf(ev);
    stateRef.hover = { x: hit.gx, y: hit.gy };
    dispatch('move', ev);
  });
  canvas.addEventListener('pointerup', (ev) => {
    if (canvas.releasePointerCapture) canvas.releasePointerCapture(ev.pointerId);
    dispatch('up', ev);
  });
  canvas.addEventListener('pointercancel', (ev) => dispatch('up', ev));
  canvas.addEventListener('pointerleave', () => {
    if (stateRef) stateRef.hover = null;
  });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  canvas.addEventListener('dblclick', () => {
    const s = stateRef;
    if (active() && !s.level.lab && s.selected && !s.tool && getTile(s, s.selected.x, s.selected.y)) openWorkshop(s, s.selected.x, s.selected.y);
  });
  canvas.addEventListener('wheel', (ev) => {
    if (!active()) return;
    ev.preventDefault();
    const hit = hitOf(ev);
    const { W, H } = screenSize();
    zoomAt(stateRef.camera, ev.deltaY < 0 ? 1.1 : 1 / 1.1, hit.sx, hit.sy, W, H);
    clampCamera(stateRef.camera, stateRef.grid);
  }, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', (ev) => {
    held.delete(ev.code);
    if (ev.key === 'Alt' && stateRef && stateRef.ui) stateRef.ui.altView = false; // режим Alt — пока зажат (TZ-A16)
  });
  window.addEventListener('blur', () => { if (stateRef && stateRef.ui) stateRef.ui.altView = false; });
  window.addEventListener('blur', () => held.clear());
  window.addEventListener('resize', () => { if (!stateRef?.level?.sandbox) fittedGrid = null; });
}

/** Каждый кадр: панорама с клавиш, вписывание нового уровня, палитра. */
export function update(state) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0;
  lastT = now;
  flush(state); // всё, что изменилось за кадр, — одно действие истории
  if (isModalOpen()) held.clear();
  if (state.scene === 'level' && state.level && canvasRef) {
    const { W, H } = screenSize();
    if (fittedGrid !== state.grid) {
      if (state.ui.resumeCamera) {
        Object.assign(state.camera, state.ui.resumeCamera);
        clampCamera(state.camera, state.grid);
        delete state.ui.resumeCamera;
      } else if (state.level.start) {
        Object.assign(state.camera, { x: state.level.start.x + 0.5, y: state.level.start.y + 0.5, zoom: 1 });
      } else fitCamera(state.camera, state.grid, W, H);
      fittedGrid = state.grid;
    }
    let dx = 0;
    let dy = 0;
    for (const k of held) {
      dx += PAN_KEYS[k][0];
      dy += PAN_KEYS[k][1];
    }
    if (dx || dy) {
      panBy(state.camera, dx * PAN_SPEED * dt, dy * PAN_SPEED * dt);
      clampCamera(state.camera, state.grid);
    }
    // инерция и возврат из-за края, пока карту не держат
    if (!(drag && drag.kind === 'pan')) stepCamera(state.camera, state.grid, dt);
  }
  updatePalette(state);
}
