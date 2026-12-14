// Свободная игра (TZ-B14) и полигон (TZ-B13 T3) поверх текущей песочницы.
import sandbox from './sandbox.js';
import { generateWorld } from './worldgen.js';

export const free = {
  ...sandbox,
  id: 'free',
  title: 'Свободная игра',
  subtitle: 'Большая карта с участками',
  intro: 'У старта есть руда и склад. Продавай излишки на рынке за жетоны, покупай соседние участки и исследуй улучшения. Игра сохраняется автоматически.',
};

export const polygon = {
  ...sandbox,
  id: 'polygon',
  title: 'Полигон',
  subtitle: 'Испытание схем',
  intro: 'Все детали и участки доступны. Здесь можно проверять схемы без затрат материалов.',
  freeBuild: true,
};

/** Карта свободной игры из сохранённого или выбранного зерна. */
export function freeLevel(seed) {
  return { ...free, ...generateWorld(seed), seed };
}
