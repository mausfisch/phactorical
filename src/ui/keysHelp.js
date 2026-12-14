// Шпаргалка клавиш (TZ-A17 T3): «?» открывает и закрывает. Игра идёт, окно не модальное.
// Список — единственный источник; tests/keysHelp.test.js сверяет его с docs/UI.md §4.

export const KEYS = [
  ['Мышь', 'ЛКМ', 'поставить, выбрать'],
  ['Мышь', 'ПКМ', 'снести, с протяжкой — по пути'],
  ['Мышь', 'Shift + мышь', 'выделить область'],
  ['Стройка', 'R / Shift+R', 'повернуть'],
  ['Стройка', 'Q', 'убрать из руки / пипетка'],
  ['Стройка', 'O', 'куда выходит продукт'],
  ['Стройка', 'Shift+ПКМ / Shift+ЛКМ', 'запомнить / применить настройки'],
  ['Стройка', '1…0', 'деталь на панели'],
  ['Стройка', 'Tab', 'вкладка панели'],
  ['Стройка', '/', 'поиск детали'],
  ['Стройка', 'Delete', 'снести выбранное'],
  ['Правка', 'Ctrl+Z / Y', 'отменить, повторить'],
  ['Правка', 'Ctrl+C / X / V', 'копировать, вырезать, вставить'],
  ['Правка', 'Ctrl+S', 'сохранить выделенное чертежом'],
  ['Окна', 'E', 'мастерская детали'],
  ['Окна', 'B', 'чертежи'],
  ['Окна', 'T', 'статистика'],
  ['Окна', 'Esc', 'шаг назад, потом меню'],
  ['Вид', 'WASD', 'двигать карту'],
  ['Вид', 'H', 'к складу'],
  ['Вид', 'N', 'миникарта'],
  ['Вид', 'Ctrl+F', 'найти деталь на карте'],
  ['Вид', 'Alt', 'что выдаёт каждая машина'],
  ['Вид', 'Shift+1…4 / Alt+1…4', 'запомнить / вернуть вид'],
  ['Вид', 'F', 'векторы и потоки'],
  ['Вид', 'L', 'свечение'],
  ['Игра', 'Пробел', 'пауза'],
  ['Игра', 'M', 'звук'],
  ['Игра', 'P', 'замер кадра'],
];

let root = null;

export function toggleKeysHelp(state, force) {
  state.ui.keysOpen = force ?? !state.ui.keysOpen;
}

export function initKeysHelp(state) {
  if (typeof document === 'undefined') return;
  root = document.createElement('div');
  root.id = 'keys-help';
  const groups = [...new Set(KEYS.map((k) => k[0]))];
  root.innerHTML = `<div class="kh-head"><span>Клавиши</span><kbd>?</kbd></div><div class="kh-cols">${groups.map((g) => `<section><h3>${g}</h3>${KEYS.filter((k) => k[0] === g).map((k) => `<div class="kh-row"><kbd>${k[1]}</kbd><span>${k[2]}</span></div>`).join('')}</section>`).join('')}</div>`;
  root.addEventListener('click', () => toggleKeysHelp(state, false));
  document.getElementById('ui').append(root);
}

export function updateKeysHelp(state) {
  if (root) root.classList.toggle('open', !!state.ui.keysOpen && state.scene === 'level');
}
