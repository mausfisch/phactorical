// Логика наставницы (TZ-A22): очередь реплик и диалог. Чистые функции — без DOM, тестируются в Node.
// Кассандра сама не появляется: новое кладётся в очередь, «!» в верхней панели зовёт; щелчок открывает диалог.
import { TUTORIAL } from '../levels/tutorialSteps.js';
import { INTRO, REACTIONS, IDLE_LINE } from '../levels/dialogues.js';
import { partTalk } from '../levels/partTalk.js';
import { getTile } from '../state.js';

const COOLDOWN = 20; // с между реакциями

/** Состояние наставницы в state.ui; сбрасывается при смене уровня (вступление встаёт в очередь). */
export function mascotState(state) {
  const lv = state.level?.id;
  const intro = INTRO[lv === 'free' ? 'sandbox' : lv] || [];
  let m = state.ui.mascot;
  if (!m || m.level !== lv) {
    m = state.ui.mascot = { level: lv, queue: [...intro.map((l) => ({ ...l, kind: 'intro' }))], seenStep: -1, said: new Set(), lastReact: -1e9 };
  }
  return m;
}

const off = (state) => !state.level || (state.settings && state.settings.hints === false);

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

/** Новый шаг обучения — в очередь (один раз). */
export function syncSteps(state) {
  if (off(state)) return;
  const m = mascotState(state);
  const cur = currentStep(state);
  if (!cur || !cur.step || cur.index <= m.seenStep) return;
  m.seenStep = cur.index;
  m.queue = m.queue.filter((l) => l.kind !== 'step'); // устаревший шаг больше не нужен
  m.queue.push({ say: cur.step.say, en: cur.step.en, kk: cur.step.kk, kind: 'step', step: cur.index + 1, total: cur.total, focus: cur.step.focus });
}

/** Реакция на события кадра — в очередь (или ничего). */
export function pickReaction(state, events, t) {
  if (off(state)) return null;
  const m = mascotState(state);
  if (t - m.lastReact < COOLDOWN) return null;
  for (const ev of events || []) {
    const r = REACTIONS.find((q) => q.on === ev.type);
    if (!r || (r.once && m.said.has(r.on))) continue;
    m.said.add(r.on);
    m.lastReact = t;
    const line = { say: r.say, en: r.en, kk: r.kk, kind: 'react' };
    m.queue.push(line);
    return line;
  }
  return null;
}

/** Сколько непрочитанного — число у «!» в верхней панели. */
export function unread(state) {
  return off(state) ? 0 : mascotState(state).queue.length;
}

/** Открыть диалог: всё непрочитанное; если пусто — текущий шаг или «всё в порядке». Игра на паузе. */
export function openDialog(state) {
  if (!state.level) return;
  const m = mascotState(state);
  let lines = m.queue.splice(0);
  if (!lines.length) {
    const cur = currentStep(state);
    lines = [cur && cur.step ? { say: cur.step.say, en: cur.step.en, kk: cur.step.kk, kind: 'step', step: cur.index + 1, total: cur.total, focus: cur.step.focus } : { ...IDLE_LINE, kind: 'idle' }];
  }
  state.ui.dialog = { lines, i: 0, typed: 0, wasPaused: !!state.paused };
  state.paused = true;
}

export function closeDialog(state) {
  const d = state.ui.dialog;
  if (!d) return;
  state.paused = d.wasPaused;
  state.ui.dialog = null;
}

/** Щелчок, Пробел или Enter: дописать строку, затем следующая; после последней — закрыть. */
export function dialogNext(state) {
  const d = state.ui.dialog;
  if (!d) return;
  const line = d.lines[d.i];
  if (line && d.typed < line.say.length) {
    d.typed = line.say.length;
    return;
  }
  d.i++;
  d.typed = 0;
  if (d.i >= d.lines.length) closeDialog(state);
}

/**
 * Рассказ о детали в клетке (x, y): открыть диалог сразу (это ответ на щелчок игрока).
 * auto — первое открытие инспектора в главе: только если подсказки включены и про этот тип ещё не говорили.
 */
export function talkAbout(state, x, y, auto = false) {
  const tile = getTile(state, x, y);
  if (!tile || !state.level) return false;
  const m = mascotState(state);
  const kind = tile.type.startsWith('tpp_') ? 'tpp' : tile.type;
  if (auto) {
    if (off(state) || state.level.sandbox || m.said.has(`part:${kind}`)) return false;
  }
  const res = state.sim && state.sim.tiles ? state.sim.tiles[`${x},${y}`] : null;
  const lines = partTalk(tile.type, { tile, res, state });
  if (!lines) return false;
  m.said.add(`part:${kind}`);
  state.ui.dialog = { lines: lines.map((l) => ({ ...l, kind: 'part' })), i: 0, typed: 0, wasPaused: !!state.paused };
  state.paused = true;
  return true;
}
