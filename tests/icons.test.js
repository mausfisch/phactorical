// Переделка интерфейса 13.12: значки вместо пояснений. Каждый предмет, состояние и величина — со значком.
import { test, eq, ok } from './lib.js';
import { ITEM_ICON, STATUS_INFO, QUANT, quantOf, hasIcon, icon, itemIcon } from '../src/ui/icons.js';
import { GAME } from '../src/ui/iconData.js';
import { ITEM_NAMES } from '../src/recipes.js';
import { COMPONENTS, defaultParams } from '../src/components.js';
import { rowsFor, statusText } from '../src/ui/inspector.js';
import { flowFor, statTiles, rateText, amountText } from '../src/ui/plate.js';
import { createState } from '../src/state.js';
import { loadLevel, applyTiles, getLevel } from '../src/levels/levels.js';
import * as sim from '../src/sim/sim.js';

test('значки: у каждого предмета есть силуэт', () => {
  for (const it of Object.keys(ITEM_NAMES)) ok(GAME[ITEM_ICON[it]], `нет значка у ${it}`);
  ok(itemIcon('aluminium').startsWith('<svg'));
});

test('значки: у каждого состояния — тон, а у проблем — значок и целое предложение', () => {
  const statuses = ['ok', 'idle', 'stalled', 'no_source', 'jammed', 'conflict', 'blocked', 'overloaded', 'starved', 'no_drive', 'loop', 'coal_limited', 'no_power', 'low_power', 'tpp_incomplete'];
  for (const s of statuses) {
    const i = STATUS_INFO[s];
    ok(i, `нет состояния ${s}`);
    if (i.tone === 'stop' || i.tone === 'warn') ok(hasIcon(i.icon), `${s}: нет значка ${i.icon}`);
    ok(/^[А-ЯЁ].*\.$/.test(i.text), `${s}: «${i.text}» — не целое предложение`);
    ok(statusText(s) !== '—', s);
  }
});

test('значки: величины во всех строках инспектора узнаются (нет голых подписей)', () => {
  for (const q of Object.values(QUANT)) if (q.icon) ok(hasIcon(q.icon), `нет значка ${q.icon}`);
  const s = createState();
  loadLevel(s, 'sandbox');
  const bare = new Set();
  for (const type of Object.keys(COMPONENTS)) {
    const tile = { type, rot: 0, params: defaultParams(type) };
    const res = { omega: 1, torque: 1, power: 1, status: 'ok', info: { tpp: { coal: 0, Pth: 0, eta: 0, Pe: 0, missing: [] }, rates: { ore: 1 }, totals: { ore: 1 }, grid: { supply: 1, demand: 1, k: 1 } } };
    let rows = [];
    try { rows = rowsFor(tile, res, s); } catch { rows = []; }
    for (const t of statTiles(rows)) if (t.q.text) bare.add(`${type}: ${t.label}`);
  }
  eq([...bare], []);
});

test('значки: потоки в минуту, детали — штуки', () => {
  ok(/шт\/мин/.test(rateText('parts', 4 / 60)), rateText('parts', 4 / 60));
  ok(/г\/мин/.test(rateText('aluminium', 0.0008)), rateText('aluminium', 0.0008));
  ok(/кг\/мин/.test(rateText('ore', 0.138)), rateText('ore', 0.138));
  eq(amountText('parts', 10), '5 шт');
});

test('табличка: бур — мощность на входе, руда на выходе; станок ТЭЦ — уголь → ток', () => {
  const s = createState();
  loadLevel(s, 'ch2');
  applyTiles(s, getLevel('ch2').solution);
  for (let i = 0; i < 30; i++) sim.step(s, 0.1);
  const d = getLevel('ch2').solution.find((t) => t.type === 'drill');
  const f = flowFor(s.grid.tiles[d.y * s.grid.w + d.x], s.sim.tiles[`${d.x},${d.y}`], s, d.x, d.y);
  eq(f.ins[0].icon, 'zap');
  eq(f.outs[0].item, 'ore');
  ok(f.util > 0, `util ${f.util}`);
  const s4 = createState();
  loadLevel(s4, 'ch4');
  applyTiles(s4, getLevel('ch4').solution);
  for (let i = 0; i < 30; i++) sim.step(s4, 0.1);
  const b = getLevel('ch4').solution.find((t) => t.type === 'tpp_boiler');
  const f4 = flowFor(s4.grid.tiles[b.y * s4.grid.w + b.x], s4.sim.tiles[`${b.x},${b.y}`], s4, b.x, b.y);
  eq(f4.ins[0].item, 'coal');
  eq(f4.outs[0].icon, 'zap');
});

test('значки: svg строки', () => {
  ok(icon('zap').includes('<svg'));
  eq(icon('нет-такого'), '');
});
