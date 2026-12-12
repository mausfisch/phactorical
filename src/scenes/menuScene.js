// STUB: заменит TZ-A4
// Меню. Заглушка сразу открывает уровень из адреса (?level=ch2 | rocket) или ch1.
import { setScene } from './sceneManager.js';

export function enter(state) {
  let id = 'ch1';
  try {
    id = new URLSearchParams(globalThis.location ? location.search : '').get('level') || 'ch1';
  } catch {
    id = 'ch1';
  }
  if (id === 'rocket') setScene(state, 'rocket');
  else setScene(state, 'level', id);
}

export function exit(state) {}

export function update(state, dt) {}

export function draw(ctx, state) {}
