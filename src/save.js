// STUB: заменит TZ-A4
// Сохранение прогресса в localStorage.

export function loadProgress(storage) {
  return { completed: [], volume: 0.8 };
}

export function saveProgress(progress, storage) {}

export function markCompleted(state, levelId, storage) {}

export function isUnlocked(progress, levelId, order) {
  return true;
}
