// Прогоны валов (TZ-A7 §2.3): соседние соосные валы — одна капсула, угловой редуктор — дуга.
// Модели «Оп-арта» рисуют вал во всю клетку со скруглёнными концами, поэтому соседние
// клетки сливаются в непрерывную форму без отдельного прохода; эта функция описывает
// прогоны для тестов и инструментов (подсветка всей линии, подписи).
import { key } from '../state.js';

const STRAIGHT = new Set(['shaft']);
const CORNER = new Set(['bevel']);

/** Список прогонов: { kind: 'capsule', axis: 0|1, tiles: ['x,y'…] } | { kind: 'arc', tiles: ['x,y'] }. */
export function shaftRuns(state) {
  const { w, h, tiles } = state.grid;
  const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? tiles[y * w + x] : null);
  const out = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = at(x, y);
      if (!t) continue;
      if (CORNER.has(t.type)) {
        out.push({ kind: 'arc', tiles: [key(x, y)] });
        continue;
      }
      if (!STRAIGHT.has(t.type)) continue;
      const axis = t.rot % 2;
      const [dx, dy] = axis === 0 ? [1, 0] : [0, 1];
      const prev = at(x - dx, y - dy);
      if (prev && STRAIGHT.has(prev.type) && prev.rot % 2 === axis) continue; // не начало прогона
      const run = [];
      let cx = x;
      let cy = y;
      for (let c = at(cx, cy); c && STRAIGHT.has(c.type) && c.rot % 2 === axis; c = at(cx, cy)) {
        run.push(key(cx, cy));
        cx += dx;
        cy += dy;
      }
      out.push({ kind: 'capsule', axis, tiles: run });
    }
  }
  return out;
}
