// Панель «Статистика завода» (клавиша T, TZ-A8 T5): выпуск и мощность.
import { renderStats, rateText, powerText } from './plate.js';
import { ITEM_NAMES } from '../recipes.js';
import { isPanelOpen, togglePanel } from './panels.js';
import { icon as uiIcon } from './icons.js';
import { makeSide, showSide, el } from './sidePanel.js';
import { COMPONENTS } from '../components.js';
import { fmt, fmtPerMin, fmtPct } from '../fmt.js';
import { C } from '../physics.js';
import { getTheme } from '../render/theme.js';

let root = null;
let rows = null;
let spark = null;
const hist = [];
let acc = 0;

const ITEMS = [['ore', 'Руда'], ['coal', 'Уголь'], ['parts', 'Детали']];

export function initStats() {
  if (typeof document === 'undefined') return;
  root = makeSide('stats', 'Статистика');
  const body = root.querySelector('.side-body');
  const h = root.querySelector('.side-title');
  const close = document.createElement('button');
  close.className = 'bp-ib side-close';
  close.innerHTML = uiIcon('x', 15);
  close.dataset.tip = 'Закрыть [T]';
  close.addEventListener('click', () => togglePanel('stats', false));
  h.append(close);
  rows = el('div', 'pl-stats');
  spark = document.createElement('canvas');
  spark.className = 'stats-spark';
  spark.dataset.tip = 'Выпуск деталей за последнюю минуту.';
  body.append(rows, spark);
}

/** Мощность источников и потребителей по результату решателя. */
export function powerSummary(state) {
  const sim = state.sim || {};
  if (sim.energy && Number.isFinite(sim.energy.P_src)) {
    return { src: sim.energy.P_src, useful: sim.energy.P_useful, loss: sim.energy.P_loss };
  }
  let src = 0;
  let useful = 0;
  const { w, tiles } = state.grid;
  for (const [k, r] of Object.entries(sim.tiles || {})) {
    const [x, y] = k.split(',').map(Number);
    const t = tiles[y * w + x];
    const def = t && COMPONENTS[t.type];
    if (!def || !Number.isFinite(r.power)) continue;
    if (def.category === 'source') src += Math.max(0, r.power);
    if (def.category === 'consumer') useful += Math.max(0, r.power);
  }
  return { src, useful, loss: Math.max(0, src - useful) };
}

function drawSpark() {
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const W = 288;
  const H = 34;
  spark.width = W * dpr;
  spark.height = H * dpr;
  spark.style.width = `${W}px`;
  spark.style.height = `${H}px`;
  const ctx = spark.getContext('2d');
  ctx.scale(dpr, dpr);
  const th = getTheme();
  const ramp = th.energy || [th.ui.muted, th.ui.text];
  const max = Math.max(1e-9, ...hist);
  hist.forEach((v, i) => {
    const k = v / max;
    ctx.fillStyle = ramp[Math.min(ramp.length - 1, Math.round(k * (ramp.length - 1)))];
    ctx.beginPath();
    ctx.arc(4 + i * (W - 8) / 59, H - 4 - k * (H - 10), 2.2, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function updateStats(state, dt = 0) {
  if (!root) return;
  const rates = (state.sim && state.sim.storage && state.sim.storage.rates) || {};
  acc += dt;
  if (acc >= 1) {
    acc = 0;
    hist.push((rates.parts || 0) / (C.ORE_PER_PART || 1));
    if (hist.length > 60) hist.shift();
  }
  const open = isPanelOpen('stats') && state.scene === 'level';
  showSide(root, open);
  if (!open) return;
  const p = powerSummary(state);
  // значок + число; что это — в подсказке (переделка 13.12)
  const items = Object.keys(ITEM_NAMES).filter((k) => (rates[k] || 0) > 0 || ITEMS.some(([i]) => i === k));
  const tiles = [
    ...items.map((k) => ({ q: { item: k, name: ITEM_NAMES[k] }, value: rateText(k, rates[k] || 0), label: k })),
    { q: { icon: 'zap', sub: 'ист', name: 'Мощность источников' }, value: powerText(p.src), label: 'src' },
    { q: { icon: 'zap', sub: 'пол', name: 'Полезная мощность' }, value: powerText(p.useful), label: 'use' },
    { q: { icon: 'heater', name: 'Потери' }, value: powerText(p.loss), label: 'loss' },
    { q: { sym: 'η', name: 'КПД завода' }, value: p.src > 0 ? fmtPct(p.useful / p.src) : '—', label: 'eta' },
  ];
  renderStats(rows, tiles);
  drawSpark();
}
