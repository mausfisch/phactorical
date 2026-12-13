// Сцена уровня: конвейер кадра (docs/ARCHITECTURE.md §9). Владелец — TZ-00.
import { loadLevel, getLevel } from '../levels/levels.js';
import * as progression from '../levels/progression.js';
import * as sim from '../sim/sim.js';
import * as input from '../input/input.js';
import * as ui from '../ui/ui.js';
import * as effects from '../render/effects.js';
import * as audio from '../audio/audio.js';
import * as renderer from '../render/renderer.js';
import { hideAll, showIntro, showWin } from '../ui/modals.js';
import { markCompleted } from '../save.js';
import { setScene } from './sceneManager.js';
import { formatGoal } from '../ui/goals.js';
import { enterLab, exitLab } from '../ui/lab.js';
import { applyCampaignStarter, CAMPAIGN_HELP } from '../levels/campaignHelp.js';
import { closeWorkshop, isOpen as isWorkshopOpen } from '../ui/workshop.js';

let winShown = false;

export function enter(state, levelId) {
  winShown = false;
  loadLevel(state, levelId);
  if (state.level.lab) {
    enterLab(state);
    return;
  }
  state.paused = true;
  showIntro(state.level, () => {
    state.paused = false;
  }, CAMPAIGN_HELP[levelId]?.starter ? () => {
    applyCampaignStarter(state);
    state.paused = false;
  } : undefined);
}

export function exit(state) {
  hideAll();
  if (state.level?.lab) exitLab(state);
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

/** Статистика для окна победы. */
function winStats(state) {
  const g = state.goals[0];
  const achieved = g ? formatGoal(g).current : '';
  return { achieved, time: state.time, formulas: state.unlockedFormulas.size };
}

/** Следующий уровень, ракета или меню, если следующего ещё нет. */
function goNext(state, level) {
  const next = level.next;
  if (next === 'rocket') setScene(state, 'rocket');
  else if (next && getLevel(next)) setScene(state, 'level', next);
  else setScene(state, 'menu');
}
