// 13.12: цель песочницы — продажа за жетоны, участки, исследования, фигурка.
import { test, eq, ok } from './lib.js';
import { createState } from '../src/state.js';
import { loadLevel } from '../src/levels/levels.js';
import { ecoOf, tokens, sell, sellable, plots, buyPlot, plotPrice, cellOwned, buyResearch, researched, buyFigurine } from '../src/sandboxEco.js';
import { canPlace } from '../src/input/placement.js';
import { stock } from '../src/economy.js';

test('песочница: строить можно только на своём участке', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  ok(cellOwned(s, 24, 14));
  ok(!cellOwned(s, 2, 2));
  eq(canPlace(s, 'shaft', 2, 2, 0).reason, 'Участок не куплен');
  const s2 = createState();
  loadLevel(s2, 'ch1');
  ok(cellOwned(s2, 0, 0), 'в главах участков нет');
});

test('песочница: продажа уменьшает склад и даёт жетоны; участок — только соседний и за жетоны', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  const ore0 = stock(s).ore;
  eq(sell(s, 'ore', 50), 50);
  eq(stock(s).ore, ore0 - 50);
  eq(tokens(s), 10);
  ok(!buyPlot(s, '1,1'), 'жетонов мало');
  ecoOf(s).earned += 1000;
  ok(!buyPlot(s, '0,0'), 'не соседний');
  const price = plotPrice(s);
  const t0 = tokens(s);
  ok(buyPlot(s, '1,1'));
  eq(tokens(s), t0 - price);
  ok(plotPrice(s) > price);
  ok(cellOwned(s, 14, 10));
  ok(plots(s).find((p) => p.key === '0,1').buyable);
  ok(sellable(s, 'parts') > 0);
});

test('песочница: улучшения закрыты до исследования, фигурка покупается один раз', () => {
  const s = createState();
  loadLevel(s, 'sandbox');
  ok(!researched(s, 'bearings'));
  ecoOf(s).earned = 2000;
  ok(buyResearch(s, 'bearings'));
  ok(researched(s, 'bearings'));
  ok(!buyResearch(s, 'bearings'));
  ok(buyFigurine(s));
  ok(!buyFigurine(s));
});
