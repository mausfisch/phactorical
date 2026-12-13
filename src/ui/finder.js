// Поиск уже построенных деталей (TZ-A18 T4).
import { COMPONENTS } from '../components.js';
import { getLang, tr } from '../i18n.js';
import { flyTo } from '../render/camera.js';
import { drawIcon } from '../render/drawComponents.js';
import { key } from '../state.js';
import { icon } from './icons.js';

const QUERY_LABEL = 'Найти деталь на карте';
const STOPPED_LABEL = 'Показать только стоящие детали.';
const CLOSE_LABEL = 'Закрыть.';
const REFRESH_MS = 200;
const normalize = (text) => text.trim().toLowerCase().replaceAll('ё', 'е');

let active = null;

/**
 * Типы и клетки результатов поиска в порядке чтения карты.
 * @param {object} state Состояние уровня.
 * @param {string} query Часть имени или идентификатора детали.
 * @param {boolean} stoppedOnly Исключить детали со статусом ok.
 * @returns {{type:string, name:string, cells:{x:number,y:number}[]}[]}
 */
export function finderMatches(state, query = '', stoppedOnly = false) {
  const { w, tiles } = state.grid;
  const q = normalize(query);
  const groups = new Map();
  const names = new Map();
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const def = tile && COMPONENTS[tile.type];
    if (!def) continue;
    if (!names.has(tile.type)) {
      const name = tr(def.name);
      names.set(tile.type, [name, [normalize(name), normalize(def.name), tile.type].some((s) => s.includes(q))]);
    }
    const [name, matches] = names.get(tile.type);
    if (!matches) continue;
    const x = i % w;
    const y = Math.floor(i / w);
    if (stoppedOnly && state.sim?.tiles?.[key(x, y)]?.status === 'ok') continue;
    if (!groups.has(tile.type)) groups.set(tile.type, { type: tile.type, name, cells: [] });
    groups.get(tile.type).cells.push({ x, y });
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, getLang()));
}

/** Следующая клетка после последнего результата. Если карта изменилась, продолжаем с той же позиции. */
export function nextFinderCell(cells, previous) {
  return (previous && cells.find((cell) => cell.y > previous.y ||
    (cell.y === previous.y && cell.x > previous.x))) || cells[0] || null;
}

function choose(session, type) {
  refresh(session);
  const group = session.groups.find((entry) => entry.type === type);
  if (!group) return;
  const { state } = session;
  const cell = nextFinderCell(group.cells, session.visited.get(type));
  session.visited.set(type, cell);
  session.type = type;
  state.selected = { ...cell };
  flyTo(state.camera, cell.x + 0.5, cell.y + 0.5);
  markActive(session);
  session.input.focus({ preventScroll: true });
}

function markActive({ results, type, visited, groups }) {
  for (const row of results.children) {
    const selected = row.dataset.type === type;
    if (row.getAttribute('aria-pressed') !== String(selected)) row.setAttribute('aria-pressed', String(selected));
    row.classList.toggle('on', selected);
    const group = groups.find((entry) => entry.type === row.dataset.type);
    const last = visited.get(group.type);
    const index = last ? group.cells.findIndex((cell) => cell.x === last.x && cell.y === last.y) + 1 : 0;
    const count = selected && index ? `${index} / ${group.cells.length}` : String(group.cells.length);
    if (row.lastElementChild.textContent !== count) row.lastElementChild.textContent = count;
  }
}

function resultRow(session, group) {
  const row = document.createElement('button');
  row.type = 'button';
  row.dataset.type = group.type;
  row.dataset.tip = group.name;
  const part = document.createElement('canvas');
  const dpr = window.devicePixelRatio || 1;
  part.width = part.height = Math.round(28 * dpr);
  part.setAttribute('aria-hidden', 'true');
  const ctx = part.getContext('2d');
  ctx.scale(dpr, dpr);
  drawIcon(ctx, group.type, 28);
  row.append(part, document.createElement('span'), document.createElement('b'));
  row.children[1].textContent = group.name;
  row.addEventListener('click', () => choose(session, group.type));
  return row;
}

function refresh(session) {
  const { state, root, input, stopped, results } = session;
  session.groups = finderMatches(state, input.value, stopped.getAttribute('aria-pressed') === 'true');
  if (!session.groups.some((group) => group.type === session.type)) session.type = session.groups[0]?.type;
  const signature = session.groups.map(({ type, name }) => `${type}:${name}`).join('|');
  if (signature !== session.signature) {
    const focusedType = document.activeElement?.dataset.type;
    session.signature = signature;
    results.replaceChildren(...session.groups.map((group) => resultRow(session, group)));
    if (focusedType) {
      const row = [...results.children].find((button) => button.dataset.type === focusedType);
      (row || input).focus({ preventScroll: true });
    }
  }
  const count = String(session.groups.reduce((sum, group) => sum + group.cells.length, 0));
  const output = root.querySelector('output');
  if (output.textContent !== count) output.textContent = count;
  markActive(session);
}

function close(restoreFocus = false) {
  if (!active) return;
  const { root, previousFocus, timer, outside } = active;
  active = null;
  clearInterval(timer);
  document.removeEventListener('pointerdown', outside, true);
  root.remove();
  if (restoreFocus && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
}

function navigate(session, direction) {
  const { groups, results, type } = session;
  if (!groups.length) return;
  const i = groups.findIndex((group) => group.type === type);
  const next = (i + direction + groups.length) % groups.length;
  session.type = groups[next].type;
  markActive(session);
  results.children[next].scrollIntoView({ block: 'nearest' });
}

/** Открыть краевую панель поиска в текущем уровне, сразу сфокусировав запрос. */
export function openFinder(state) {
  if (typeof document === 'undefined' || state.scene !== 'level' || !state.level || state.level.lab) return;
  if (active) {
    active.input.focus();
    active.input.select();
    return;
  }
  const root = document.createElement('section');
  root.id = 'map-finder';
  root.setAttribute('aria-label', tr(QUERY_LABEL));
  root.innerHTML = `<header><input type="search" autocomplete="off"><output aria-live="polite"></output>
    <button type="button" aria-pressed="false" class="finder-stopped">${icon('pause')}</button>
    <button type="button" class="finder-close">${icon('x')}</button></header>
    <div class="finder-results"></div>`;
  const input = root.querySelector('input');
  const stopped = root.querySelector('.finder-stopped');
  const closeButton = root.querySelector('.finder-close');
  const results = root.querySelector('.finder-results');
  const previousFocus = document.activeElement;
  const session = { root, input, stopped, results, state, previousFocus, visited: new Map(),
    level: state.level, grid: state.grid, signature: '', type: null };
  active = session;
  session.outside = (event) => { if (!root.contains(event.target)) close(); };
  input.placeholder = tr(QUERY_LABEL);
  input.setAttribute('aria-label', tr(QUERY_LABEL));
  input.setAttribute('aria-keyshortcuts', 'Control+F Meta+F');
  stopped.dataset.tip = tr(STOPPED_LABEL);
  stopped.setAttribute('aria-label', tr(STOPPED_LABEL));
  closeButton.dataset.tip = tr(CLOSE_LABEL);
  closeButton.setAttribute('aria-label', tr(CLOSE_LABEL));
  input.addEventListener('input', () => {
    session.type = null;
    session.visited.clear();
    refresh(session);
  });
  stopped.addEventListener('click', () => {
    stopped.setAttribute('aria-pressed', String(stopped.getAttribute('aria-pressed') !== 'true'));
    session.visited.clear();
    refresh(session);
  });
  closeButton.addEventListener('click', () => close(true));
  root.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if ((event.ctrlKey || event.metaKey) && event.code === 'KeyF') {
      event.preventDefault();
      input.focus();
      input.select();
    } else if (event.target === input && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      navigate(session, event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.target === input && event.key === 'Enter') {
      event.preventDefault();
      choose(session, session.type);
    }
  });
  document.getElementById('ui').append(root);
  document.addEventListener('pointerdown', session.outside, true);
  refresh(session);
  input.focus();
  session.timer = setInterval(() => {
    if (state.scene !== 'level' || state.level !== session.level || state.grid !== session.grid ||
        state.ui.dialog || state.ui.workshop) close();
    else refresh(session);
  }, REFRESH_MS);
}
