// STUB: заменит TZ-A4
// Окна: карточка главы, победа, титры. Заглушка сразу вызывает колбэк.

export function showIntro(level, onStart) {
  if (onStart) onStart();
}

export function showWin(level, stats, onNext, onStay) {
  if (onNext) onNext();
}

export function showEnding(onMenu) {}

export function hideAll() {}
