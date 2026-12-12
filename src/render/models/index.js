// Реестр моделей компонентов (docs/STYLE.md). Чтобы поменять вид компонента — правь его файл.
import crank from './crank.js';
import shaft from './shaft.js';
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

export const MODELS = { crank, shaft, gearbox, bevel, tee, hoist, waterwheel, drill, belt, beltdrive, press, storage, steam, coaldock, bridge };

const FALLBACK = {
  height: 0.5,
  prims: () => [{ k: 'box', u: [-0.4, 0.4], v: [-0.4, 0.4], z: [0, 0.5], mat: 'body' }],
  anchors: () => ({ top: [0, 0, 0.5] }),
};

/** Модель по типу (неизвестный тип — простой куб). */
export function modelFor(type) {
  return MODELS[type] || FALLBACK;
}
