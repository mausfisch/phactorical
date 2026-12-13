// Реестр моделей компонентов (docs/STYLE.md). Чтобы поменять вид компонента — правь его файл.
import crank from './crank.js';
import shaft from './shaft.js';
import clutch from './clutch.js';
import gearbox from './gearbox.js';
import bevel from './bevel.js';
import tee from './tee.js';
import hoist from './hoist.js';
import waterwheel from './waterwheel.js';
import drill from './drill.js';
import belt from './belt.js';
import beltdrive from './beltdrive.js';
import press from './press.js';
import storage from './storage.js';
import steam from './steam.js';
import coaldock from './coaldock.js';
import bridge from './bridge.js';
import { classic as INFRA } from './opart/infra.js';
import { FACTORY_CLASSIC } from './opart/factory.js';
import { OPART_MODELS } from './opart/index.js';
import { MODULE_MODELS } from './modules.js';
import { getTheme } from '../theme.js';

export const MODELS = { crank, shaft, clutch, gearbox, bevel, tee, hoist, waterwheel, drill, belt, beltdrive, press, storage, steam, coaldock, bridge, ...INFRA, ...FACTORY_CLASSIC, ...MODULE_MODELS };

const FALLBACK = {
  height: 0.5,
  prims: () => [{ k: 'box', u: [-0.4, 0.4], v: [-0.4, 0.4], z: [0, 0.5], mat: 'body' }],
  anchors: () => ({ top: [0, 0, 0.5] }),
};

/** Наборы моделей по `theme.modelSet` (TZ-A7): 'opart' — без кубов. */
const SETS = { opart: OPART_MODELS };

/** Модель по типу в наборе текущей темы (неизвестный тип — простой куб). */
export function modelFor(type) {
  const set = SETS[getTheme().modelSet];
  return (set && set[type]) || MODELS[type] || FALLBACK;
}
