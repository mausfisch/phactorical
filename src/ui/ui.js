// Интерфейс уровня: остров, цель, инспектор, лента событий, векторы (TZ-A2 → TZ-A14).
// Раскладка экрана — docs/UI.md §2. Esc — одна цепочка escapeChain (docs/UI.md §4).
import { initHud, updateHud, setMenuOpen } from './hud.js';
import { initGoals, updateGoals } from './goals.js';
import { initInspector, updateInspector } from './inspector.js';
import { initToasts, updateToasts } from './toasts.js';
import { initEvents, updateEvents } from './events.js';
import { initMascot, updateMascot } from './mascot.js';
import { initMinimap, updateMinimap } from './minimap.js';
import { initMarket, updateMarket } from './market.js';
import { closeDialog, dialogNext } from './tutorial.js';
import { initKeysHelp, updateKeysHelp } from './keysHelp.js';
import { initSettings, updateSettings, openSettings } from './settings.js';
import { initOverlay } from '../render/overlay.js';
import { initPvDiagram } from './pvDiagram.js';
import { initTooltips } from './tooltip.js';
import { initBlueprints, updateBlueprints } from './blueprintsPanel.js';
import { initStats, updateStats } from './statsPanel.js';
import { updateWorkshop, isOpen as workshopOpen, closeWorkshop } from './workshop.js';
import { isPanelOpen, togglePanel } from './panels.js';
import { focusCell } from '../render/camera.js';

const IDS = ['hud', 'goals', 'inspector'];
const SIDE = ['blueprints', 'stats'];

/**
 * Esc: каждое нажатие делает ровно один шаг (docs/UI.md §4).
 * настройки → меню ☰ → вставка/рамка/инструмент → мастерская → боковая панель → выделение → открыть меню.
 * @returns {string} что сделано (для тестов)
 */
export function escapeChain(state) {
  const ui = state.ui || (state.ui = {});
  if (ui.dialog) {
    closeDialog(state);
    return 'close_dialog';
  }
  if (ui.keysOpen) {
    ui.keysOpen = false;
    return 'close_keys';
  }
  if (ui.settingsOpen) {
    ui.settingsOpen = false;
    return 'close_settings';
  }
  if (ui.menuOpen) {
    setMenuOpen(state, false);
    return 'close_menu';
  }
  if (ui.marketOpen) {
    ui.marketOpen = false;
    return 'close_market';
  }
  if (ui.storeOpen) {
    ui.storeOpen = false;
    return 'close_store';
  }
  if (state.paste) {
    state.paste = null;
    return 'paste';
  }
  if (state.editSel) {
    state.editSel = null;
    return 'selection';
  }
  if (state.tool) {
    state.tool = null;
    return 'tool';
  }
  if (ui.workshop) {
    closeWorkshop(state);
    return 'workshop';
  }
  for (const id of SIDE) {
    if (isPanelOpen(id)) {
      togglePanel(id, false);
      return 'panel';
    }
  }
  if (state.selected) {
    state.selected = null;
    return 'deselect';
  }
  setMenuOpen(state, true);
  return 'menu';
}

export function initUI(state) {
  if (typeof document === 'undefined') return;
  initSettings(state);
  initHud(state, { openSettings: () => openSettings(state) });
  initGoals(state);
  initInspector(state);
  initToasts(state);
  initEvents(state, (x, y) => focusCell(state.camera, x, y));
  initMascot(state);
  initMinimap(state);
  initMarket(state);
  initKeysHelp(state);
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
  updateSettings(state);
  updateKeysHelp(state);
  updateMinimap(state);
  updateMarket(state);
  if (!show) {
    if (workshopOpen(state)) closeWorkshop(state);
    state.ui.menuOpen = false;
    updateEvents(state, false);
    updateMascot(state, false);
    updateBlueprints(state);
    updateStats(state, 0);
    return;
  }
  updateMascot(state, !state.ui.workshop); // до ленты: реакции на события этого кадра
  updateToasts(state); // переводит события кадра в ленту
  updateHud(state);
  if (lab) return;
  updateGoals(state);
  updateInspector(state);
  updateEvents(state, !state.ui.workshop);
  updateBlueprints(state);
  updateStats(state, state.paused ? 0 : dt);
  updateWorkshop(state);
}
