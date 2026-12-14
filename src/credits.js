// Авторы (14.12, просьба Skav: отдельно указать авторов музыки и кошки). Одно место для меню и itch.
// Пустое поле — строка не показывается.
import { TRACKS } from './assets/music/index.js';

export const CREDITS = {
  team: 'MissMadina',
  cassandra: '', // художник Кассандры (Skav просил себя не указывать)
  cat: '', // автор 3D-модели кошки (CATblenton.blend) — впиши имя
  catLicense: '',
};

/** Строки «Авторы»: [заголовок, текст]. */
export function creditLines() {
  const out = [['Команда', CREDITS.team]];
  if (CREDITS.cassandra) out.push(['Кассандра, рисунок', CREDITS.cassandra]);
  if (CREDITS.cat) out.push(['Модель кошки', CREDITS.cat + (CREDITS.catLicense ? ` (${CREDITS.catLicense})` : '')]);
  for (const t of TRACKS) out.push(['Музыка', `${t.author} — «${t.title}», Pixabay`]);
  out.push(['Значки', 'Lucide (ISC), Game-icons.net (CC BY 3.0)']);
  out.push(['Шрифты', 'Unbounded, IBM Plex Sans, STIX Two (OFL)']);
  out.push(['3D', 'three.js (MIT)']);
  return out;
}

/** Авторы группами: [заголовок, [строки]]. */
export function creditGroups() {
  const g = [['Команда', [CREDITS.team]]];
  if (CREDITS.cassandra) g.push(['Кассандра, рисунок', [CREDITS.cassandra]]);
  if (CREDITS.cat) g.push(['Модель кошки', [CREDITS.cat + (CREDITS.catLicense ? ` (${CREDITS.catLicense})` : '')]]);
  g.push(['Музыка (Pixabay)', TRACKS.map((t) => `${t.author} — ${t.title}`)]);
  g.push(['Значки, шрифты, 3D', ['Lucide (ISC), Game-icons.net (CC BY 3.0)', 'Unbounded, IBM Plex Sans, STIX Two (OFL)', 'three.js (MIT)']]);
  return g;
}
