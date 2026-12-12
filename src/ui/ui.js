// Интерфейс уровня: панель, цель, инспектор, уведомления, векторы (TZ-A2). Владелец — TZ-A2.
import { initHud, updateHud } from './hud.js';
import { initGoals, updateGoals } from './goals.js';
import { initInspector, updateInspector } from './inspector.js';
import { initToasts, updateToasts } from './toasts.js';
import { initOverlay } from '../render/overlay.js';
import { initPvDiagram } from './pvDiagram.js';

const IDS = ['hud', 'goals', 'inspector', 'toasts'];

export function initUI(state) {
  if (typeof document === 'undefined') return;
  initHud(state);
  initGoals(state);
  initInspector(state);
  initToasts(state);
  initOverlay(state);
  initPvDiagram();
}

/** Каждый кадр на сцене уровня. */
export function update(state) {
  if (typeof document === 'undefined') return;
  const show = state.scene === 'level' && !!state.level;
  for (const id of IDS) {
    const e = document.getElementById(id);
    if (e && id !== 'inspector') e.style.display = show ? '' : 'none';
  }
  if (!show) return;
  updateHud(state);
  updateGoals(state);
  updateInspector(state);
  updateToasts(state);
}
