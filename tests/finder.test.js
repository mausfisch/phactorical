import { eq, test } from './lib.js';
import { finderMatches, nextFinderCell } from '../src/ui/finder.js';
import { setLang } from '../src/i18n.js';

function sampleMap() {
  return {
    grid: { w: 3, tiles: [
      { type: 'assembler' }, null, { type: 'storage' },
      { type: 'drill' }, { type: 'assembler' }, { type: 'assembler' },
    ] },
    sim: { tiles: {
      '0,0': { status: 'ok' }, '1,1': { status: 'no_power' }, '2,1': { status: 'idle' },
    } },
  };
}

test('A18 T4: поиск находит экземпляры построенного типа и считает совпадения', () => {
  const [group] = finderMatches(sampleMap(), '  СБОРЩ  ');
  eq(group.type, 'assembler');
  eq(group.cells.length, 3);
  eq(group.cells[2].x, 2);
  eq(group.cells[2].y, 1);
  eq(finderMatches(sampleMap(), 'shaft').length, 0);
});

test('A18 T4: фильтр сохраняет только экземпляры со статусом, отличным от ok', () => {
  const [group] = finderMatches(sampleMap(), 'assembler', true);
  eq(group.cells.length, 2);
  eq(group.cells[0].x, 1);
  eq(group.cells[0].y, 1);
});

test('A18 T4: поиск по переведённому и по русскому имени на EN', () => {
  setLang('en');
  try {
    eq(finderMatches(sampleMap(), 'Assembler')[0].name, 'Assembler');
    eq(finderMatches(sampleMap(), 'сборщик')[0].type, 'assembler');
  } finally {
    setLang('ru');
  }
});

test('A18 T4: перебор зацикливается и переживает удаление текущей детали', () => {
  const { cells } = finderMatches(sampleMap(), 'assembler')[0];
  eq(nextFinderCell(cells, null), cells[0]);
  eq(nextFinderCell(cells, cells[0]), cells[1]);
  eq(nextFinderCell(cells, cells[2]), cells[0]);
  eq(nextFinderCell([cells[0], cells[2]], cells[1]), cells[2]);
  eq(nextFinderCell([], cells[1]), null);
});
