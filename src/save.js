// Сохранение прогресса в localStorage (TZ-A4). Владелец — TZ-A4.
// Любой доступ к хранилищу — в try/catch: itch.io в iframe и приватный режим могут его запрещать.

import { supportedLang } from './i18n.js';

const KEY = 'phactorical.progress';
const DEFAULT = () => ({ completed: [], volume: 0.8, settings: {} });

// Настройки игрока (TZ-A14, [contract]): только известные ключи и допустимые значения.
const SETTINGS = {
  hints: (v) => typeof v === 'boolean',
  minimap: (v) => typeof v === 'boolean',
  uiScale: (v) => [0.9, 1, 1.15].includes(v),
  quality: (v) => ['auto', 'high', 'medium', 'low'].includes(v),
  music: (v) => typeof v === 'number' && v >= 0 && v <= 1,
  lang: supportedLang,
};

/** Чистит объект настроек: лишние ключи и плохие значения отбрасываются. */
export function cleanSettings(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, ok] of Object.entries(SETTINGS)) if (ok(raw[k])) out[k] = raw[k];
  return out;
}

function store(storage) {
  if (storage !== undefined) return storage;
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Прогресс из хранилища; при любой ошибке — чистый. */
export function loadProgress(storage) {
  const s = store(storage);
  try {
    const raw = s && s.getItem(KEY);
    if (!raw) return DEFAULT();
    const p = JSON.parse(raw);
    return {
      completed: Array.isArray(p.completed) ? p.completed.filter((x) => typeof x === 'string') : [],
      volume: typeof p.volume === 'number' ? Math.max(0, Math.min(1, p.volume)) : 0.8,
      settings: cleanSettings(p.settings),
    };
  } catch {
    return DEFAULT();
  }
}

/** Записать прогресс; ошибки хранилища молча игнорируются. */
export function saveProgress(progress, storage) {
  const s = store(storage);
  try {
    if (s) s.setItem(KEY, JSON.stringify({ completed: progress.completed || [], volume: progress.volume ?? 0.8, settings: cleanSettings(progress.settings) }));
  } catch {
    /* без сохранения — игра всё равно работает */
  }
}

/** Отметить уровень пройденным (без повторов) и сохранить. */
export function markCompleted(state, levelId, storage) {
  if (!state.progress) state.progress = DEFAULT();
  if (!state.progress.completed.includes(levelId)) state.progress.completed.push(levelId);
  saveProgress(state.progress, storage);
}

/** Порядок прохождения: главы по порядку LEVELS (null — глава-заглушка, id по номеру), затем ракета. */
export function levelOrder(levels) {
  return [...levels.map((l, i) => (l ? l.id : `ch${i + 1}`)), 'rocket'];
}

/**
 * Открыт ли уровень: первый — всегда, следующий — если пройден предыдущий.
 * Песочница — после главы 1. unlockAll (?unlockall=1) открывает всё.
 */
export function isUnlocked(progress, levelId, order, unlockAll = false) {
  if (unlockAll) return true;
  const done = (progress && progress.completed) || [];
  if (levelId === 'sandbox') return done.includes(order[0]);
  const i = order.indexOf(levelId);
  if (i <= 0) return i === 0;
  return done.includes(order[i - 1]);
}
