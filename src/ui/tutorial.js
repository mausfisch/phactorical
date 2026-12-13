// Логика наставницы (TZ-A22): что она сейчас говорит. Чистые функции — без DOM, тестируются в Node.
import { TUTORIAL } from '../levels/tutorialSteps.js';
import { INTRO, REACTIONS } from '../levels/dialogues.js';

const COOLDOWN = 20; // с между реакциями
const REACT_SHOW = 7; // с — сколько держится реакция

/** Состояние наставницы в state.ui; сбрасывается при смене уровня. */
export function mascotState(state) {
  const lv = state.level && state.level.id;
  let m = state.ui.mascot;
  if (!m || m.level !== lv) {
    m = state.ui.mascot = { level: lv, intro: 0, said: new Set(), react: null, until: 0, lastReact: -1e9, hidden: false };
  }
  return m;
}

/** Первый невыполненный шаг главы. */
export function currentStep(state) {
  const steps = (state.level && TUTORIAL[state.level.id]) || [];
  for (let i = 0; i < steps.length; i++) {
    let ok = false;
    try { ok = steps[i].done(state); } catch { ok = false; }
    if (!ok) return { index: i, total: steps.length, step: steps[i] };
  }
  return steps.length ? { index: steps.length, total: steps.length, step: null } : null;
}

/** Реакция на события кадра (или null). Помечает сказанное. */
export function pickReaction(state, events, t) {
  if (state.settings && state.settings.hints === false) return null;
  const m = mascotState(state);
  if (t - m.lastReact < COOLDOWN) return null;
  for (const ev of events || []) {
    const r = REACTIONS.find((q) => q.on === ev.type);
    if (!r || (r.once && m.said.has(r.on))) continue;
    m.said.add(r.on);
    m.lastReact = t;
    m.react = r;
    m.until = t + REACT_SHOW;
    return r;
  }
  return null;
}

/**
 * Что показать сейчас: { face, say, kind: 'intro'|'react'|'step'|'done', step?, total? } или null (молчит).
 * Вступление → реакция (пока не истекла) → текущий шаг.
 */
export function mascotLine(state, t) {
  if (!state.level || (state.settings && state.settings.hints === false)) return null;
  const m = mascotState(state);
  const intro = INTRO[state.level.id] || [];
  if (m.intro < intro.length) return { ...intro[m.intro], kind: 'intro' };
  if (m.react && t < m.until) return { face: m.react.face, say: m.react.say, kind: 'react' };
  const cur = currentStep(state);
  if (!cur) return null;
  if (!cur.step) return { face: 'proud', say: '', kind: 'done', step: cur.total, total: cur.total };
  return { face: cur.step.face, say: cur.step.say, kind: 'step', step: cur.index + 1, total: cur.total, focus: cur.step.focus };
}

/** Щелчок по пузырю: дальше по вступлению или закрыть реакцию. */
export function advance(state) {
  const m = mascotState(state);
  const intro = INTRO[state.level.id] || [];
  if (m.intro < intro.length) m.intro++;
  else m.react = null;
}
