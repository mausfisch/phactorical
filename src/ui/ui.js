// Интерфейс уровня: панель, цель, инспектор, уведомления, векторы (TZ-A2). Владелец — TZ-A2.
import { initHud, updateHud } from './hud.js';
import { initGoals, updateGoals } from './goals.js';
import { initInspector, updateInspector } from './inspector.js';
import { initToasts, updateToasts } from './toasts.js';
import { initOverlay } from '../render/overlay.js';
import { initPvDiagram } from './pvDiagram.js';
import { initTooltips } from './tooltip.js';
import { initBlueprints, updateBlueprints } from './blueprintsPanel.js';
import { initStats, updateStats } from './statsPanel.js';
import { updateWorkshop, isOpen as workshopOpen, closeWorkshop } from './workshop.js';

const IDS = ['hud', 'goals', 'inspector', 'toasts'];

export function initUI(state) {
  if (typeof document === 'undefined') return;
  initHud(state);
  initGoals(state);
  initInspector(state);
  initToasts(state);
  initOverlay(state);
  initPvDiagram();
  initTooltips();
  initBlueprints(state);
  initStats(state);
}

/** Каждый кадр на сцене уровня. */
let lastNow = 0;

export function update(state) {
  if (typeof document === 'undefined') return;
  const now = performance.now();
  const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0;
  lastNow = now;
  const show = state.scene === 'level' && !!state.level;
  const lab = show && state.level.lab;
  for (const id of IDS) {
    const e = document.getElementById(id);
    if (!e) continue;
    if (lab && id !== 'hud') e.style.display = 'none';
    else if (id !== 'inspector') e.style.display = show ? '' : 'none';
  }
  if (!show) {
    if (workshopOpen(state)) closeWorkshop(state);
    updateBlueprints(state);
    updateStats(state, 0);
    return;
  }
  updateHud(state);
  if (lab) return;
  updateGoals(state);
  updateInspector(state);
  updateToasts(state);
  updateBlueprints(state);
  updateStats(state, state.paused ? 0 : dt);
  updateWorkshop(state);
}
