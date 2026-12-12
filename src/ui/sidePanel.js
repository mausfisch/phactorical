// Общая боковая панель песочницы (TZ-A8): левая колонка под целью. Колонка уведомлений
// сдвигается ниже открытой панели через CSS-переменную --side-bottom.

/** Создать (один раз) контейнер панели с заголовком. */
export function makeSide(id, title) {
  let root = document.getElementById(id);
  if (root) return root;
  root = document.createElement('div');
  root.id = id;
  root.className = 'side-panel';
  root.style.display = 'none';
  const h = document.createElement('div');
  h.className = 'side-title';
  h.textContent = title;
  const body = document.createElement('div');
  body.className = 'side-body';
  root.append(h, body);
  document.getElementById('ui').append(root);
  return root;
}

let lastBottom = -1;

/** Показать/скрыть и обновить --side-bottom. */
export function showSide(root, show) {
  root.style.display = show ? 'block' : 'none';
  const anyOpen = [...document.querySelectorAll('.side-panel')].find((e) => e.style.display === 'block');
  const bottom = anyOpen ? Math.round(anyOpen.getBoundingClientRect().bottom) : 0;
  if (bottom !== lastBottom) {
    lastBottom = bottom;
    document.documentElement.style.setProperty('--side-bottom', `${bottom}px`);
  }
}

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
