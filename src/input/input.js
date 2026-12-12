// Мышь и клавиатура (docs/GDD.md §6, TZ-A1 задача 5). Владелец — TZ-A1.
// Обработчики указателя вызываются по убыванию priority до первого true;
// встроенный обработчик установки — priority 0 (A2 ставит свои выше).
import { toGrid } from '../render/iso.js';
import { panBy, zoomAt, clampCamera, fitCamera } from '../render/camera.js';
import { place, remove, rotate, lineCells, canPlace } from './placement.js';
import { getTile } from '../state.js';
import { toggleMute } from '../audio/audio.js';
import { initPalette, updatePalette, selectTool } from '../ui/palette.js';

const LINE_TYPES = new Set(['shaft', 'belt']);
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
  return !!(stateRef && stateRef.scene === 'level' && stateRef.level);
}

const builtin = {
  priority: 0,
  down(ev, state, hit) {
    if (ev.button === 1) {
      drag = { kind: 'pan', lastX: ev.clientX, lastY: ev.clientY };
      return true;
    }
    if (ev.button === 2) {
      remove(state, hit.gx, hit.gy);
      return true;
    }
    if (ev.button !== 0) return false;
    if (state.tool) {
      const t = state.tool;
      const placed = place(state, t.type, hit.gx, hit.gy, t.rot);
      if (LINE_TYPES.has(t.type)) {
        drag = { kind: 'line', type: t.type, start: { x: hit.gx, y: hit.gy }, startPlaced: placed, rotated: false, done: new Set([`${hit.gx},${hit.gy}`]) };
      }
      return true;
    }
    if (getTile(state, hit.gx, hit.gy)) {
      state.selected = { x: hit.gx, y: hit.gy };
      state.events.push({ type: 'selected', x: hit.gx, y: hit.gy });
    } else {
      state.selected = null;
    }
    return true;
  },
  move(ev, state, hit) {
    if (!drag) return false;
    if (drag.kind === 'pan') {
      panBy(state.camera, ev.clientX - drag.lastX, ev.clientY - drag.lastY);
      drag.lastX = ev.clientX;
      drag.lastY = ev.clientY;
      clampCamera(state.camera, state.grid);
      return true;
    }
    if (drag.kind === 'line') {
      const L = lineCells(drag.start.x, drag.start.y, hit.gx, hit.gy);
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
  up() {
    const was = !!drag;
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
  if (!active()) return;
  const tag = ev.target && ev.target.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  const s = stateRef;
  if (PAN_KEYS[ev.code]) {
    held.add(ev.code);
    if (ev.code.startsWith('Arrow')) ev.preventDefault();
    return;
  }
  switch (ev.code) {
    case 'KeyR':
      if (s.tool) s.tool.rot = (s.tool.rot + 1) % 4;
      else if (s.selected) rotate(s, s.selected.x, s.selected.y);
      break;
    case 'Escape':
      if (s.tool) s.tool = null;
      else s.selected = null;
      break;
    case 'Delete':
    case 'Backspace':
      if (s.selected) remove(s, s.selected.x, s.selected.y);
      break;
    case 'KeyF':
      s.physicsView = !s.physicsView;
      break;
    case 'KeyL':
      s.settings.lighting = s.settings.lighting === false;
      break;
    case 'Space':
      s.paused = !s.paused;
      ev.preventDefault();
      break;
    case 'KeyM':
      toggleMute();
      break;
    default:
      if (/^Digit[1-9]$/.test(ev.code)) {
        const type = s.level.palette[Number(ev.code.slice(5)) - 1];
        if (type) selectTool(s, type);
      }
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
  canvas.addEventListener('pointerleave', () => {
    if (stateRef) stateRef.hover = null;
  });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  canvas.addEventListener('wheel', (ev) => {
    if (!active()) return;
    ev.preventDefault();
    const hit = hitOf(ev);
    const { W, H } = screenSize();
    zoomAt(stateRef.camera, ev.deltaY < 0 ? 1.1 : 1 / 1.1, hit.sx, hit.sy, W, H);
    clampCamera(stateRef.camera, stateRef.grid);
  }, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', (ev) => held.delete(ev.code));
  window.addEventListener('blur', () => held.clear());
}

/** Каждый кадр: панорама с клавиш, вписывание нового уровня, палитра. */
export function update(state) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0;
  lastT = now;
  if (state.scene === 'level' && state.level && canvasRef) {
    const { W, H } = screenSize();
    if (fittedGrid !== state.grid) {
      fitCamera(state.camera, state.grid, W, H);
      fittedGrid = state.grid;
    }
    let dx = 0;
    let dy = 0;
    for (const k of held) {
      dx += PAN_KEYS[k][0];
      dy += PAN_KEYS[k][1];
    }
    if (dx || dy) panBy(state.camera, dx * PAN_SPEED * dt, dy * PAN_SPEED * dt);
    clampCamera(state.camera, state.grid);
  }
  updatePalette(state);
}
