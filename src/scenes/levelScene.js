// Сцена уровня: конвейер кадра (docs/ARCHITECTURE.md §9). Владелец — TZ-00.
import { formatGoal } from '../ui/goals.js';
import { loadLevel, getLevel } from '../levels/levels.js';
import * as progression from '../levels/progression.js';
import * as sim from '../sim/sim.js';
import * as input from '../input/input.js';
import * as ui from '../ui/ui.js';
import * as effects from '../render/effects.js';
import * as audio from '../audio/audio.js';
import * as renderer from '../render/renderer.js';
import { hideAll, showIntro, showWin } from '../ui/modals.js';
import { enterLab, exitLab } from '../ui/lab.js';
import { closeWorkshop, isOpen as isWorkshopOpen } from '../ui/workshop.js';
import { syncSteps, openDialog } from '../ui/tutorial.js';
import { hideMinimap } from '../ui/minimap.js';
import { lastFreeSeed, parseSeed, readSandbox, restoreSandbox, saveSandbox } from '../sandboxSave.js';
import { markCompleted } from '../save.js';
import { setScene } from './sceneManager.js';

let winShown = false;

export function enter(state, request) {
  winShown = false;
  const levelId = typeof request === 'string' ? request : request.id;
  const explicit = parseSeed(typeof request === 'string' ? null : request.seed);
  const seed = levelId === 'free' ? (explicit ?? lastFreeSeed() ?? ((Math.random() * 0x100000000) >>> 0)) : undefined;
  loadLevel(state, levelId, { seed });
  if (state.level.sandbox && restoreSandbox(state, readSandbox(levelId, seed))) return;
  if (state.level.lab) {
    enterLab(state);
    return;
  }
  state.paused = true;
  showIntro(state.level, () => {
    state.paused = false;
    // 13.12: в начале главы Кассандра говорит сама — вступление и первый шаг; дальше только по щелчку
    if (!state.level.freeBuild && state.settings.hints !== false) {
      syncSteps(state);
      openDialog(state);
    }
  });
}

export function exit(state) {
  saveSandbox(state);
  hideMinimap(); // миникарта живёт в DOM — на космодроме и в меню её быть не должно
  hideAll();
  if (state.level && state.level.lab) exitLab(state); // лаборатория Codex
  if (isWorkshopOpen(state)) closeWorkshop(state);
}

export function update(state, dt) {
  input.update(state);
  const gdt = state.paused ? 0 : dt * state.speed;
  state.time += gdt;
  sim.step(state, gdt);
  progression.update(state, gdt);
  ui.update(state);
  effects.update(state, dt);
  audio.update(state, dt);
  if (state.level.sandbox) {
    state.ui.saveElapsed = (state.ui.saveElapsed || 0) + dt;
    if (state.ui.saveElapsed >= 5) {
      state.ui.saveElapsed = 0;
      saveSandbox(state);
    }
  }

  if (!winShown && state.events.some((e) => e.type === 'level_complete')) {
    winShown = true;
    const level = state.level;
    markCompleted(state, level.id);
    showWin(level, winStats(state), () => goNext(state, level), () => {});
  }
}

export function draw(ctx, state) {
  renderer.draw(ctx, state);
}

/** Статистика для окна победы (единицы — как в цели главы: formatGoal; TZ-A14, аудит). */
export function winStats(state) {
  const g = state.goals[0];
  let achieved = '';
  if (g) achieved = formatGoal(g).current;
  return { achieved, time: state.time, formulas: state.unlockedFormulas.size };
}

/** Следующий уровень, ракета или меню, если следующего ещё нет. */
function goNext(state, level) {
  const next = level.next;
  if (next === 'rocket') setScene(state, 'rocket');
  else if (next && getLevel(next)) setScene(state, 'level', next);
  else setScene(state, 'menu');
}
