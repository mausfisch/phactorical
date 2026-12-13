// Уведомления (TZ-A2 → TZ-A14). Всплывающие карточки посреди экрана убраны (docs/UI.md §1, правило 2):
// всё, что раньше всплывало, — строка в ленте событий справа снизу (src/ui/events.js).
// Отказ установки по-прежнему трясёт клетку (renderer.js) и звучит (audio.js).
import { eventsFromSim } from './events.js';

export function initToasts() {
  if (typeof document === 'undefined') return;
  const old = document.getElementById('toasts');
  if (old) old.style.display = 'none';
}

/** Каждый кадр: события кадра → строки ленты. */
export function updateToasts(state) {
  eventsFromSim(state);
}
