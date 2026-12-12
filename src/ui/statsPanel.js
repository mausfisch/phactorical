// Панель «Статистика завода» (клавиша T, TZ-A8 T5): выпуск и мощность.
import { isPanelOpen } from './panels.js';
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
let lastTxt = '';

const ITEMS = [['ore', 'Руда'], ['coal', 'Уголь'], ['parts', 'Детали']];

export function initStats() {
  if (typeof document === 'undefined') return;
  root = makeSide('stats', 'Статистика завода');
  const body = root.querySelector('.side-body');
  rows = el('div', 'insp-table');
  spark = document.createElement('canvas');
  spark.className = 'stats-spark';
  body.append(rows, el('div', 'side-hint', 'Выпуск деталей за последнюю минуту'), spark);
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
  const lines = [
    ...ITEMS.map(([k, name]) => [name, k === 'parts' ? fmtPerMin((rates.parts || 0) / (C.ORE_PER_PART || 1), 'дет/мин') : fmt(rates[k] || 0, 'кг/с')]),
    ['Мощность источников', fmt(p.src, 'Вт')],
    ['Полезная мощность', fmt(p.useful, 'Вт')],
    ['Потери', fmt(p.loss, 'Вт')],
    ['КПД завода', p.src > 0 ? fmtPct(p.useful / p.src) : '—'],
  ];
  const txt = JSON.stringify(lines);
  if (txt !== lastTxt) {
    lastTxt = txt;
    rows.innerHTML = '';
    for (const [k, v] of lines) rows.append(el('div', 'insp-k', k), el('div', 'insp-v', v));
  }
  drawSpark();
}
