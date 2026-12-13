// Набор моделей «Оп-арта» (TZ-A7): ни одного куба — капсулы, диски, кольца, дуги, точки.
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
import { windmill, brake, lampPost } from './infra.js';
import { FACTORY_OPART } from './factory.js';
import { OPART_MODULES } from './modules.js';

export const OPART_MODELS = { crank, shaft, clutch, gearbox, bevel, tee, hoist, waterwheel, drill, belt, beltdrive, press, storage, steam, coaldock, bridge, windmill, brake, lamp: lampPost, ...FACTORY_OPART, ...OPART_MODULES };
