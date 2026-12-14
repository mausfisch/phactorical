// Песочница (TZ-A8 T1): большая карта, все детали, целей нет. Владелец — TZ-A8.
import { COMPONENTS } from '../components.js';

const W = 48;
const H = 32;

/** Карта строится детерминированно: две реки, три месторождения, пристань угля, гряды скал. */
function buildMap() {
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const set = (x, y, c) => {
    if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = c;
  };
  // река 1: с запада на восток с плавным изгибом
  for (let x = 0; x < W; x++) {
    const y0 = 3 + Math.round(1.5 * Math.sin(x / 7));
    set(x, y0, '~');
    set(x, y0 + 1, '~');
  }
  // река 2: с севера на юг у восточного края
  for (let y = 6; y < H; y++) {
    const x0 = 40 + Math.round(Math.sin(y / 5));
    set(x0, y, '~');
    set(x0 + 1, y, '~');
  }
  // три месторождения руды
  for (const [cx, cy, r] of [[9, 13, 2.6], [22, 24, 3.1], [31, 11, 2.4]]) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) set(x, y, 'o');
      }
    }
  }
  // завод (TZ-B9): медь, бокситы и угольный пласт — к западу и югу, вдали от стресс-карты
  for (const [cx, cy, r, c] of [[6, 27, 2.2, 'c'], [13, 29, 1.8, 'b'], [33, 26, 2.0, 'k'], [45, 29, 1.6, 'c']]) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && g[y] && g[y][x] === '.') set(x, y, c);
      }
    }
  }
  // пристань угля у первой реки
  for (let x = 12; x <= 15; x++) set(x, 3 + Math.round(1.5 * Math.sin(x / 7)) + 2, 'D');
  set(13, 3 + Math.round(1.5 * Math.sin(13 / 7)) + 2, 'C');
  // гряды скал с проходами — повод для логистики
  for (let y = 9; y <= 21; y++) if (y !== 15 && y !== 16) set(17, y, '#');
  for (let x = 26; x <= 35; x++) if (x !== 30) set(x, 18, '#');
  for (const [x, y] of [[5, 22], [6, 22], [5, 23], [35, 27], [36, 27], [44, 4], [3, 8]]) set(x, y, '#');
  // 13.12: у каждого участка 12×8 своё лицо — озёра, россыпи руды, скальные кольца
  const blob = (cx, cy, r, c, only = '.') => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if ((x - cx) ** 2 + ((y - cy) * 1.3) ** 2 <= r * r && g[y] && g[y][x] === only) set(x, y, c);
      }
    }
  };
  blob(4, 12, 2.2, '~'); // озеро на западе
  blob(46, 13, 1.6, 'k'); // уголь за восточной рекой
  blob(8, 5, 1.8, 'c'); // медь у северной реки
  blob(28, 30, 1.6, 'b'); // бокситы на юге
  blob(15, 20, 1.5, 'o'); // маленькая жила за скалой
  blob(37, 21, 2.0, 'o'); // руда в долине у реки
  blob(20, 6, 1.4, 'k'); // уголь у пристани
  for (const [cx, cy] of [[3, 17], [45, 21], [21, 30], [33, 6]]) {
    for (let a = 0; a < 6.28; a += 0.5) set(Math.round(cx + 2.2 * Math.cos(a)), Math.round(cy + 1.6 * Math.sin(a)), '#');
  }
  for (const [x, y] of [[29, 13], [27, 9], [20, 12], [11, 18], [38, 12], [24, 26], [16, 26]]) set(x, y, '#');
  // склад в центре
  set(24, 15, 'S');
  return g.map((r) => r.join(''));
}

export default {
  id: 'sandbox',
  index: 4, // все формулы глав 1–3 уже известны
  title: 'Песочница',
  subtitle: 'Свободное строительство',
  intro:
    'Детали строятся из того, что лежит на складе, на старте там 60 кг руды и 30 деталей. Лишнее продаётся на рынке за жетоны, а на жетоны покупаются новые участки, исследования и фигурка. Клавиша ? покажет все клавиши.',
  map: buildMap(),
  preplaced: [],
  palette: Object.keys(COMPONENTS).filter((t) => COMPONENTS[t].placeable || t === 'storage'),
  formulasAtStart: [],
  goal: null,
  sandbox: true,
  next: null,
};
