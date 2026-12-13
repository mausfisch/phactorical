// Карточка палитры (TZ-A25): модель не зависит от DOM и решателя текущей сети.
import { COMPONENTS, defaultParams } from '../components.js';
import { costOf, craftMode, CRAFT } from '../economy.js';
import { FORMULAS } from '../formulas.js';
import { DEPOSITS, factoryRecipe, ITEM_NAMES, recipeFor } from '../recipes.js';
import { getTerrain } from '../state.js';
import { upgradesFor } from '../upgrades.js';

const FLOW = {
  steam: [['coal'], []],
  tpp_boiler: [['coal'], []],
  press: [['ore'], ['parts']],
  coaldock: [[], ['coal']],
  generator: [['power'], []],
};

/** Данные карточки для типа детали; рельеф читается из клетки под курсором. */
export function cardModel(type, state) {
  const def = COMPONENTS[type];
  if (!def) return null;
  const [input, output] = FLOW[type] || [[], []];
  const ins = [...input];
  const outs = [...output];
  const params = defaultParams(type);
  const factory = factoryRecipe(type, params);
  const recipe = factory || recipeFor(type, params);
  if (recipe) {
    ins.push(...(factory ? factory.inputs : [recipe.input]).map(({ item }) => item));
    outs.push(recipe.output.item);
  }
  if (def.category === 'source') outs.push('power');
  else if (def.category === 'transmission' || def.category === 'consumer' ||
           def.elec?.kind === 'use' || def.mech) ins.push('power');
  if (type === 'drill' || type === 'hoist') {
    const cell = state.hover;
    const terrain = cell && state.grid ? getTerrain(state, cell.x, cell.y) : null;
    outs.push(DEPOSITS[terrain] || 'ore');
  }
  const formula = FORMULAS.find((f) => f.appliesTo.length === 1 && f.appliesTo[0] === type)
    || FORMULAS.find((f) => f.appliesTo.includes(type)) || null;
  return {
    name: def.name,
    cost: costOf(type),
    craft: craftMode(state.level) ? CRAFT[type] || null : null,
    ins,
    outs,
    ports: {
      mech: Object.keys(def.mech?.ports || {}),
      in: [...(def.items?.in || [])],
      out: def.items?.out || null,
    },
    formula,
    ups: upgradesFor(type).map(({ id }) => id),
  };
}

