# ARCHITECTURE — структура, контракты, владение файлами

Этот документ — договор между двумя половинами команды и всеми агентами.
Имена отсюда используются буквально.

## 1. Стек и запуск

- Чистый JS (ES2020, ES-модули), Canvas 2D для мира, HTML/CSS-оверлей
  для интерфейса. Без зависимостей и сборки.
- Детали мира (TZ-A12) — 3D на three.js (`src/vendor/three.min.js`, локальный файл, динамический
  импорт в `src/render3d/scene3d.js`). Картинка 3D-сцены кладётся в 2D-кадр между землёй и
  оверлеем; проекция совпадает с `iso.toScreen`. Нет WebGL или `?renderer=2d` — прежний 2D-художник.
- Игра: `python -m http.server 8000` → http://localhost:8000
- Тесты: `node tests/run.js` (Node ≥ 18). Раннер сам находит
  `tests/*.test.js`; дымовой тест импортирует каждый файл из `src/`.
- Отладка: `window.__state` в консоли браузера.

## 2. Структура папок

```
/
├─ index.html  package.json  .gitignore  README.md  AGENTS.md  CLAUDE.md
├─ dist/   (создаёт tools/build.sh, в .gitignore)
├─ docs/   GDD.md  ARCHITECTURE.md  PHYSICS.md  STYLE.md  DESIGN.md  ITCH_PAGE.md
├─ tz/     TZ-*.md
├─ css/    base.css  ui.css  menu.css  rocket.css  fonts/ (woff2 + лицензии OFL, TZ-A6)
├─ src/
│  ├─ main.js  state.js  config.js  fmt.js  dirs.js  perf.js (A9)
│  ├─ components.js  physics.js  formulas.js  save.js  materials.js (B6)  recipes.js (B7)
│  ├─ sim/      sim.js  topology.js  mech.js  flow.js  steam.js
│  │            dynamics.js (B6)  linear.js  machines.js (B7)  stress.js (B8, нагрев внутри)
│  ├─ edit/     history.js  selection.js  blueprints.js (A8)
│  ├─ render/   renderer.js  iso.js  camera.js  terrain.js  drawComponents.js  overlay.js  effects.js
│  │            theme.js  color.js  painter.js  anim.js  lighting.js  models/<тип>.js (15 шт.) + models/index.js
│  │            dither.js  grain.js  runs.js (A7)
│  ├─ input/    input.js  placement.js
│  ├─ ui/       ui.js  hud.js  goals.js  inspector.js  toasts.js  panels.js  palette.js  modals.js  pvDiagram.js
│  │            blueprintsPanel.js  statsPanel.js (A8)  perfOverlay.js (A9)
│  ├─ audio/    audio.js
│  ├─ levels/   levels.js  ch1.js  ch2.js  ch3.js  progression.js  sandbox.js (A8)
│  └─ scenes/   sceneManager.js  levelScene.js  menuScene.js  rocketScene.js
├─ tests/  run.js  lib.js  smoke.test.js  *.test.js
└─ tools/  build.sh  balance.mjs  balance3.mjs  balance_modules.mjs (B7)  bench.mjs  stress-map.mjs (A9)
```

## 3. Владение файлами

TZ-00 создаёт **все** файлы из списка (часть — заглушками с пометкой
`// STUB: заменит TZ-XX`), чтобы игра запускалась с первой минуты.
Дальше файл меняет только владелец. Более позднее ТЗ той же полосы может
принять файл, если он указан в его паспорте (строка «Владеет файлами»):
тогда владелец — оно. ТЗ разных полос чужие файлы не трогают.

| Файл(ы) | Владелец | Кто ещё читает |
|---|---|---|
| index.html, package.json, css/base.css, src/main.js, state.js, fmt.js, dirs.js, scenes/sceneManager.js, scenes/levelScene.js, tests/run.js, tests/lib.js, tests/smoke.test.js, tests/core.test.js, tests/contract.test.js, tests/scenes.test.js | TZ-00 (после — A, правки по согласованию) | все |
| src/config.js, render/renderer.js, iso.js, camera.js, terrain.js, drawComponents.js, input/*, ui/palette.js, tests/iso.test.js, tests/placement.test.js | **A1** | A2, A3 |
| render/theme.js, painter.js, anim.js, lighting.js, render/models/*, docs/STYLE.md, tests/theme.test.js, painter.test.js, models.test.js, anim.test.js; после A5 также drawComponents.js, renderer.js, terrain.js | **A5** | все, кто рисует |
| render/overlay.js, ui/ui.js, hud.js, goals.js, inspector.js, toasts.js, panels.js, css/ui.css | **A2** | B4 (panels) |
| render/effects.js, audio/audio.js, tests/audio.test.js, tests/effects.test.js | **A3** | — |
| scenes/menuScene.js, ui/modals.js, src/save.js, css/menu.css, tools/build.sh, docs/ITCH_PAGE.md, tests/save.test.js | **A4** | — |
| src/physics.js, tests/physics.test.js | **B1** | все |
| src/components.js (данные создаёт TZ-00), tests/components.test.js, sim/sim.js, topology.js, mech.js, flow.js, steam.js, tests/sim.test.js | **B2** | все |
| levels/levels.js, ch1.js, ch2.js, progression.js, src/formulas.js, tests/levels.test.js, tools/balance.mjs | **B3** | A2, A4 |
| ui/pvDiagram.js, levels/ch3.js, sim/boiler.js, tests/steam.test.js, tools/balance3.mjs; правки sim/steam.js, sim/mech.js, sim/sim.js (давление котла), sim/stress.js (обечайка), components.js (клапан до 10 бар) | **B4** | A2 |
| scenes/rocketScene.js, css/rocket.css, tests/rocket.test.js | **B5** | A4 |
| render/color.js, css/fonts/*, docs/DESIGN.md, tests/color.test.js, tests/design.test.js; дизайн-проход (только вид, без логики) в theme.js, base.css, ui.css, palette.js (стиль), goals.js, toasts.js, hud.js, inspector.js (цвета статуса), overlay.js (цвета), terrain.js (руда) | **A6** | все, кто рисует или верстает |
| render/dither.js, grain.js, runs.js, render/models/opart/*, tests/opart.test.js; тема `opart`, новые примитивы painter, модели `opart`, свечение; `docs/DESIGN.md` §5; tests/painter.test.js, models.test.js, design.test.js | **A7** | все, кто рисует; B8 (хуки `ctx.load`) |
| src/materials.js, sim/dynamics.js, tests/dynamics.test.js, energy.test.js; правки physics.js, sim/sim.js, mech.js, steam.js, docs/PHYSICS.md | **B6** | все |
| src/recipes.js, sim/linear.js, sim/machines.js, tools/balance_modules.mjs, tests/machines.test.js, recipes.test.js; правки components.js, topology.js, flow.js, formulas.js | **B7** | A8 (`state.sim.machines`), A-полоса (модели модулей) |
| levels/sandbox.js, src/edit/*, ui/blueprintsPanel.js, ui/statsPanel.js, tests/edit.test.js; правки input/*, palette.js, inspector.js (карточка машины), css/ui.css | **A8** | A4 (пункт меню) |
| sim/stress.js, tests/stress.test.js, render/models/clutch.js, render/models/opart/clutch.js; правки physics.js, materials.js, formulas.js, components.js (муфта, порты сломанных), sim/sim.js, sim/mech.js (заклинивание, КПД горячих), ui/inspector.js (loadRows, ремонт) | **B8** | A3 (события), A7 (хуки) |
| src/perf.js, ui/perfOverlay.js, tools/bench.mjs, tools/stress-map.mjs, tests/perf.test.js; правки render/* и sim/* только ради скорости, без изменения результатов | **A9** | — |
| src/levels/labs.js, campaignHelp.js, src/ui/lab.js, campaignHelp.js, css/jam.css, tests/jam*.test.js, docs/JAM_DEMO.md; согласованные интеграции в levelScene, menuScene, rocketScene, levels, progression, input, modals, goals, inspector, overlay, factory, sim и их тесты, index.html, README и ITCH_PAGE | **TZ-JAM** | — |

### 3.1. Фаза 2 (с 13.12)

Владельцы по ТЗ фазы 2. Модели новых деталей B-полоса кладёт **в новые файлы** `render/models/opart/<тема>.js`,
а в `render/models/opart/index.js` и `render/models/index.js` добавляет по одной строке.
Это разрешено без согласования (как в B9).

| Файл(ы) | Владелец | Кто ещё читает |
|---|---|---|
| docs/AUDIT.md, docs/audit/* | **C1** | все |
| css/sharp.css, ui/hud.js, ui/market.js, ui/palette.js, render/terrain.js, lang/en.js, lang/kk.js, tests/ui-frame.test.js (финальные исправления по запросу человека) | **A28** | A14, A15, A19 |
| ui/ui.js, hud.js, goals.js, toasts.js, panels.js, ui/events.js, ui/settings.js, css/ui.css, css/ios.css | **A14** | все A |
| ui/palette.js, input/*, input/drag.js | **A15** | A14 (одна строка Esc) |
| ui/inspector.js, ui/statsPanel.js, ui/history.js, render/overlay.js | **A16** | B12 (режим «Ток» — одна функция) |
| ui/tutorial.js, levels/tutorialSteps.js, ui/keysHelp.js; поле `tutorial` в levels/ch*.js | **A17** | — |
| render/camera.js, ui/minimap.js, ui/finder.js | **A18** | A14 (focusCell), A19 (clampCamera) |
| render/terrain.js, render/horizon.js | **A19** | — |
| ui/researchPanel.js, css/research.css | **A20** | — |
| audio/audio.js, render/effects.js | **A21** | — |
| levels/progression.js, levels.js, ch1–ch4.js (цели), тип `station` | **B10** | A14, A17 |
| sim/structures.js, перенос ТЭЦ в sim/factory.js | **B11** | — |
| sim/circuit.js, solvePower в sim/factory.js | **B12** | — |
| src/research.js, тип `lab` | **B13** | A15, A20 |
| levels/worldgen.js, levels/free.js | **B14** | A18 |
| узлы разделителя, сортировщика, бункера, тоннеля в sim/flow.js | **B15** | B16 |
| sim/rail.js, sim/trains.js, render3d/trains3d.js | **B16** | — |
| levels/ch5.js, новые рецепты в recipes.js | **B17** | — |
| README.md, docs/ITCH_PAGE.md, tools/build.sh, docs/press/* | **C2** | — |

## 4. Координаты и направления (`src/dirs.js`)

- Сетка: `x` вправо, `y` вниз (в плоской логике). Клетка (x, y) занимает
  квадрат [x, x+1]×[y, y+1]; центр — (x+0.5, y+0.5).
- Направления `dir`: **0 = E (+x), 1 = S (+y), 2 = W (−x), 3 = N (−y)**.
- Поворот тайла `rot` ∈ {0,1,2,3} — куда смотрит его «перед».
- Стороны тайла относительно поворота: `F` (перед) = rot, `R` (справа) =
  (rot+1)%4, `B` (зад) = (rot+2)%4, `L` (слева) = (rot+3)%4.

```js
export const DIRS = [{dx:1,dy:0},{dx:0,dy:1},{dx:-1,dy:0},{dx:0,dy:-1}];
export function opposite(dir)          // (dir+2)%4
export function sideToDir(side, rot)   // 'F'|'R'|'B'|'L' → dir
export function dirToSide(dir, rot)    // dir → 'F'|'R'|'B'|'L'
export function neighbor(x, y, dir)    // → {x, y}
```

Изометрия (в `render/iso.js`, A1): экранная точка мира (wx, wy, wz)
= ((wx − wy)·TILE_W/2, (wx + wy)·TILE_H/2 − wz·TILE_Z), затем камера.
`TILE_W = 64`, `TILE_H = 32`, `TILE_Z = 16` (px на единицу высоты).

## 5. Состояние игры (`src/state.js`)

```js
state = {
  scene: 'menu',              // 'menu' | 'level' | 'rocket' | 'ending'
  level: null,                // объект уровня (§11) или null
  grid: { w, h, terrain: string[], tiles: (Tile|null)[] },  // индекс = y*w + x
  camera: { x: 0, y: 0, zoom: 1 },
  tool: null,                 // { type, rot } — выбранный в палитре компонент
  selected: null,             // { x, y }
  hover: null,                // { x, y }
  physicsView: false,
  speed: 1, paused: false,
  time: 0,                    // игровое время уровня, с
  sim: emptySim(),            // пишет ТОЛЬКО sim.step
  goals: [],                  // GoalState[], пишет ТОЛЬКО progression
  unlockedFormulas: new Set(),// пишет progression (и сцена ракеты — формулы финала)
  progress: { completed: [], volume: 0.8 },  // save.js
  events: [],                 // очищается main.js в конце кадра
  settings: { volume: 0.8, muted: false, theme: 'opart', lighting: true },
  ui: {},                     // свободное место UI-модулей (anim-фазы и т.п.)
};
Tile = { type: string, rot: 0|1|2|3, params: object, locked?: true }
terrain ∈ 'ground' | 'river' | 'ore' | 'rock' | 'dock'
GoalState = { item, target, current, ratio, held, hold, done, text, fired: [] }
  // target/current: кг/с для 'ore'/'coal', дет/с для 'parts'; held, hold — с игрового времени
```

Экспорт `state.js`:

```js
export function createState()                 // state как выше, grid 1×1
export function emptySim()                    // пустой SimResult (§7)
export function key(x, y)                     // 'x,y'
export function inBounds(state, x, y)
export function getTile(state, x, y)          // Tile|null (null вне поля)
export function setTile(state, x, y, tile)    // tile|null
export function getTerrain(state, x, y)       // 'rock' вне поля
export function resetLevelState(state)        // sim, goals, events, selected, tool, time, paused=false
```

## 6. Каталог компонентов (`src/components.js`)

Порты — для `rot = 0` (перед = восток). `g` — коэффициент скорости порта
(PHYSICS §3.1). Все компоненты 1×1.

| id | Название | Категория | Глава | Ставится на | Высота | Мех. порты (g) | η | Предметы: вход | выход | Параметры | Можно ставить |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `crank` | Ворот | source | 1 | ground, ore | 1.0 | F:1 | — | — | — | R, alphaDeg | да |
| `hoist` | Шахтный подъёмник | consumer | 1 | ore | 2.4 | B:1 | 1 | — | F | m, r | да |
| `storage` | Склад | storage | 1 | ground | 1.2 | — | — | F,B,L,R | — | — | **нет** (стоит на карте) |
| `shaft` | Вал | transmission | 1 | ground, ore | 0.35 | F:1, B:1 | ETA_SHAFT | — | — | — | да |
| `gearbox` | Редуктор | transmission | 2 | ground, ore | 0.9 | B:1, F:z1/z2 | ETA_GEAR | — | — | z1, z2 | да |
| `bevel` | Угловой редуктор | transmission | 2 | ground, ore | 0.8 | B:1, R:1 | ETA_BEVEL | — | — | — | да |
| `tee` | Тройник вала | transmission | 2 | ground, ore | 0.8 | F:1, B:1, R:1 | ETA_TEE | — | — | — | да |
| `waterwheel` | Водяное колесо | source | 2 | river | 2.2 | F:1 | — | — | — | — | да |
| `drill` | Бур | consumer | 2 | ore | 2.0 | B:1 | 1 | — | F | — | да |
| `belt` | Лента | logistics | 2 | ground, ore | 0.2 | — | — | B,L,R | F | — | да |
| `beltdrive` | Привод ленты | logistics | 2 | ground, ore | 0.7 | L:1, R:1 | 1 | B | F | — | да |
| `press` | Кузнечный молот | consumer | 2 | ground | 1.8 | B:1 | 1 | L,R | F | — | да |
| `steam` | Паровая машина | source | 3 | ground | 2.0 | F:1 | — | B,L,R | — | pBar, cutoff | да |
| `coaldock` | Угольная пристань | logistics | 3 | dock | 0.5 | — | — | — | F | — | **нет** |
| `bridge` (P2) | Мост | logistics | 2 | ground, ore | 0.6 | L:1, R:1 | ETA_SHAFT | B | F | — | да |

Параметры:

| Ключ | Подпись | Ед. | Вид | min…max, шаг | По умолчанию |
|---|---|---|---|---|---|
| `R` | Плечо рукояти | м | range | 0.2…0.8, 0.05 | 0.25 |
| `alphaDeg` | Угол силы | ° | angle | 0…180, 5 | 45 |
| `m` | Масса бадьи | кг | range | 5…80, 5 | 40 |
| `r` | Радиус барабана | м | range | 0.05…0.30, 0.01 | 0.15 |
| `z1` | Зубья ведущей | — | select | 10, 20, 40, 80 | 20 |
| `z2` | Зубья ведомой | — | select | 10, 20, 40, 80 | 20 |
| `pBar` | Давление котла | бар | select | 2, 4, 6 | 4 |
| `cutoff` | Отсечка | — | range | 0.10…1.00, 0.05 | 1.00 |

Форма записи и экспорт:

```js
export const CATEGORIES = ['source','transmission','consumer','logistics','storage'];
export const COMPONENTS = {
  gearbox: {
    id: 'gearbox', name: 'Редуктор', category: 'transmission', chapter: 2,
    placeOn: ['ground','ore'], height: 0.9, placeable: true,
    mech: { ports: { B: 1, F: 'ratio' }, eta: 'ETA_GEAR' },   // 'ratio' = z1/z2
    items: null,                       // или { in: ['B','L','R'], out: 'F' }
    params: { z1: {label:'Зубья ведущей', unit:'', kind:'select', options:[10,20,40,80], default:20},
              z2: {label:'Зубья ведомой', unit:'', kind:'select', options:[10,20,40,80], default:20} },
    desc: 'Меняет скорость на момент: ω₂ = ω₁·z₁/z₂.',
  },
  // … все из таблицы
};
export function mechPorts(tile)      // → [{ dir, g }] с учётом rot и params
export function itemPorts(tile)      // → { in: dir[], out: dir|null }
export function defaultParams(type)  // → { ключ: default }
export function makeTile(type, rot = 0, params = {})  // → Tile с defaults
```

`desc` — одна строка подсказки для палитры (пишет TZ-00, правит B3).

## 7. Результаты симуляции (`state.sim`)

```js
SimResult = {
  tiles: { [key]: TileResult },
  networks: NetworkResult[],
  belts: BeltResult[],
  storage: { rates: { ore, coal, parts }, totals: { ore, coal, parts } },  // кг/с и кг
  iterations: number,
}
TileResult = {
  net: number,            // id сети валов или -1
  belt: number,           // id группы ленты или -1
  omega: number,          // ω_ref тайла, рад/с
  portOmega: { [dir]: number },   // скорость вала на каждом мех. порту
  torque: number,         // потребитель: свой M; источник: M_ref; передача: P/ω (0 при ω=0)
  power: number,          // Вт: источник P_s; потребитель M·ω; передача P_through
  flowDirs: number[],     // dir портов, через которые мощность уходит дальше
  status: Status,
  rate: number,           // кг/с выпуска (подъёмник, бур, пристань, молот), иначе 0
  info: object,           // по типу, ниже
}
Status = 'ok' | 'idle' | 'stalled' | 'no_source' | 'jammed' | 'conflict' |
         'blocked' | 'overloaded' | 'starved' | 'no_drive' | 'loop' | 'coal_limited'
```

`info` по типам:

| Тип | Поля |
|---|---|
| crank | M0, w0, F, R, alphaDeg, Fperp, Fpar |
| waterwheel | M0, w0 |
| steam | M0, w0, wCap, W, Q, eta, carnot, cStar, coalIn, coalNeed, pBar, cutoff, Tsat |
| hoist | M, h, v |
| drill | M |
| press | M, oreIn, capacity (дет/с по ударам), partsOut (дет/с) |
| belt, beltdrive | v, cap, util, L (м) |
| gearbox | wIn, wOut, MIn, MOut |
| storage | rates, totals (только этого склада) |
| coaldock | rate |

```js
NetworkResult = { id, source: key|null, status, M0, w0, wCap, Mref, omega, Psource, Pdelivered, tiles: key[] }
BeltResult    = { id, tiles: key[], drive: key|null, exit: key|null, target: key|null,
                  v, cap, inflow: {ore,coal,parts}, outflow: {ore,coal,parts}, util, status }
```

Статус потребителя: `ok` (работает), `stalled` (сеть встала),
`no_source`, `jammed`, `conflict`, `starved` (молоту не хватает руды —
работает, но не на полную), `blocked` (выход некуда отдать).

## 8. События (`state.events`)

Пушатся в массив, читаются всеми в том же кадре, очищаются `main.js`.
Симуляция и прогрессия шлют события **только при переходе** состояния.

| type | Поля | Кто шлёт |
|---|---|---|
| `placed` | x, y, tileType | A1 |
| `removed` | x, y, tileType | A1 |
| `rotated` | x, y | A1 |
| `selected` | x, y | A1 |
| `place_denied` | x, y, reason | A1 |
| `param_changed` | x, y, key, value | A2 |
| `stalled` | x, y (источник) | B2 |
| `started` | x, y (источник) | B2 |
| `jammed` | x, y (любой тайл сети) | B2 |
| `overloaded` | beltId, x, y (выход) | B2 |
| `coal_limited` | x, y | B2 |
| `formula_unlocked` | id | B3 |
| `goal_progress` | ratio (0.25/0.5/0.75) | B3 |
| `goal_hold_start` | — | B3 |
| `level_complete` | levelId | B3 |
| `rocket_launch`, `stage_sep` (stage), `orbit`, `crash` | — | B5 |
| `ui_click` | — | A2, A4 |

## 9. Кадр и сцены

`main.js` крутит `requestAnimationFrame`, считает `dt = min(0.1, реальное)`,
вызывает `scene.update(state, dt)` и `scene.draw(ctx, state)` текущей
сцены, затем `state.events.length = 0`.

```js
// scenes/sceneManager.js
export function registerScene(name, scene)   // scene = { enter(state,arg), exit(state), update(state,dt), draw(ctx,state) }
export function setScene(state, name, arg)   // exit старой → state.scene = name → enter новой
export function currentScene(state)
```

`levelScene` (TZ-00):

```js
enter(state, levelId):  loadLevel(state, levelId); state.paused = true;
                        modals.showIntro(state.level, () => { state.paused = false; });
update(state, dt):
  input.update(state)                                   // A1
  const gdt = state.paused ? 0 : dt * state.speed
  state.time += gdt
  sim.step(state, gdt)                                  // B2 (решает всегда, даже на паузе)
  progression.update(state, gdt)                        // B3
  ui.update(state)                                      // A2
  effects.update(state, dt); audio.update(state, dt)    // A3 (реальное dt)
  если есть событие level_complete и окно победы ещё не показывали на этом уровне →
    markCompleted(state, id) + modals.showWin(level, stats, onNext, onStay)
    stats = { achieved: строка текущего значения цели, time: state.time, formulas: state.unlockedFormulas.size }
    onNext → setScene(state, 'level', level.next) или setScene(state, 'rocket') если next === 'rocket'
    onStay → закрыть окно, играть дальше
draw(ctx, state):  renderer.draw(ctx, state)            // A1 внутри зовёт overlay.draw и effects.draw
```

## 10. Интерфейсы модулей

```js
// fmt.js (TZ-00)
fmt(value, unit = '', digits = 3)   // 0.96307,'рад/с' → '0,963 рад/с'; 9400,'м/с',4 → '9 400 м/с'; ∞ → '∞'; NaN → '—'
fmtPct(x)                           // 0.78 → '78 %'
fmtPerMin(perSec, unit)             // 0.0667,'дет/мин' → '4,00 дет/мин'
deg(rad), rad(deg)

// render/iso.js (A1)
toScreen(wx, wy, wz, camera, canvasW, canvasH) → { sx, sy }
toGrid(sx, sy, camera, canvasW, canvasH)       → { x, y } (целые, плоскость z = 0)
// render/renderer.js (A1, конвейер — A5)
initRenderer(canvas); draw(ctx, state)
//   кадр: цвет мира → (если освещение) буфер нормалей → карта света ×multiply → свечения → overlay.draw → effects.draw
//   view = { toScreen(wx,wy,wz) → {sx,sy}, scale, time, realTime } передаётся в overlay.draw и effects.draw
// render/theme.js, painter.js, anim.js, lighting.js, models/ (A5) — API в tz/TZ-A5-visual-system.md и docs/STYLE.md
// render/drawComponents.js (A1)
drawTile(ctx, view, tile, x, y, res, t)
drawIcon(ctx, type, size)                                  // значок компонента для палитры и окон
getAnchors(tile, x, y, res, t) → { [name]: { x, y, z } }   // мировые точки для векторов
//   crank: hub, handleEnd; hoist: bucket, drum; steam: crankPin, piston, chimney; belt/beltdrive: start, end;
//   press: hammer; waterwheel: hub; drill: bit; любой: top (центр верхней грани)

// input/input.js (A1)
initInput(canvas, state); update(state)
addPointerHandler({ priority, down(ev, state, hit), move(ev, state, hit), up(ev, state, hit) })  // true = поглотил
//   hit = { gx, gy, sx, sy } — клетка и экранная точка
// input/placement.js (A1) — чистые функции
canPlace(state, type, x, y, rot) → { ok: boolean, reason: string }
place(state, type, x, y, rot) → boolean
remove(state, x, y) → boolean
rotate(state, x, y) → boolean
lineCells(x0, y0, x1, y1) → { cells: [{x, y}], rot }
// ui/palette.js (A1)
initPalette(state)           // вызывается из initInput
updatePalette(state)         // вызывается из input.update

// render/overlay.js (A2)
initOverlay(state)           // регистрирует перетаскивание векторов; вызывается из initUI
draw(ctx, state, view)
// ui/ui.js (A2)
initUI(state); update(state)
// ui/panels.js (A2)
registerPanel(type, { mount(el, state, x, y), update(el, state, x, y), unmount(el) })

// render/effects.js, audio/audio.js (A3)
effects: update(state, dt); draw(ctx, state, view); spawn(kind, wx, wy, opts)
audio:   initAudio(); update(state, dt); play(name); setVolume(v); toggleMute()

// ui/modals.js, save.js, scenes/menuScene.js (A4)
showIntro(level, onStart); showWin(level, stats, onNext, onStay); showEnding(onMenu); hideAll()
loadProgress() → { completed: [], volume: 0.8 }; saveProgress(progress); markCompleted(state, levelId)
isUnlocked(progress, levelId, order) → boolean

// physics.js (B1) — полный список в TZ-B1, все в СИ
// sim/sim.js (B2)
step(state, dt)              // решает, пишет state.sim, интегрирует склады, шлёт события
solve(state) → SimResult     // чистая функция без событий (для тестов)
// sim/steam.js (B2)
steamSource(tile, coalIn) → { M0, w0, wCap, info }

// levels/levels.js (B3)
LEVELS; getLevel(id); loadLevel(state, id); parseMap(lines) → { w, h, terrain, preplaced }
applyTiles(state, tiles)     // ставит список тайлов (для тестов и эталонов)
// levels/progression.js (B3)
update(state, dt); onLevelLoaded(state)
// formulas.js (B3)
FORMULAS; formulaById(id); formulasFor(type, unlockedSet) → { unlocked: [], locked: [] }

// ui/pvDiagram.js (B4)
initPvDiagram()              // регистрирует панель 'steam' через registerPanel; вызывается из initUI (A2)
// scenes/rocketScene.js (B5) — сцена 'rocket'; плюс чистые flightPlan(stages), rocketState(plan, t)
```

## 11. Формат уровня (`levels/chN.js`)

```js
export default {
  id: 'ch2', index: 2, title: 'Вода и шестерни', subtitle: 'Передачи и потери',
  intro: '2–4 предложения истории и подсказка.',
  map: [                       // одна строка = один y; символ = одна клетка
    '~~..................',
    //  '.' ground  '~' river  'o' ore  '#' rock  'D' dock
    //  'S' ground + склад (locked)   'C' dock + угольная пристань (locked, rot 0)
  ],
  oreDepth: 20,                // м, для подъёмника
  preplaced: [],               // доп. тайлы { x, y, type, rot, params }, ставятся locked
  palette: ['shaft','gearbox','bevel','tee','waterwheel','drill','belt','beltdrive','press'],
  formulasAtStart: ['gear_ratio', 'gear_torque'],
  goal: { item: 'parts', rate: 4/60, hold: 10, text: 'На склад ≥ 4 детали/мин' },
  //   rate: для ore/coal — кг/с; для parts — дет/с
  solution: [ /* тайлы эталонного решения — тест: цель выполняется */ ],
  naive:    [ /* «наивное» решение — тест: цель НЕ выполняется */ ],
  next: 'ch3',                 // id следующего уровня или 'rocket'
};
```

## 12. Формат формулы (`src/formulas.js`)

```js
{
  id: 'gear_ratio', chapter: 2, title: 'Передаточное отношение',
  html: '<i>ω</i><sub>2</sub> = <i>ω</i><sub>1</sub>·<i>z</i><sub>1</sub>/<i>z</i><sub>2</sub>',
  explain: 'Одно-два предложения: смысл и когда пригодится.',
  appliesTo: ['gearbox'],
  values: (ctx) => '1,10·40/10 = 4,40 рад/с',   // ctx = { tile, res, C, state }
  unlock: 'start' | { event: 'stalled' } | { event: 'goal_progress', ratio: 0.5 } | { event: 'overloaded' } | { event: 'coal_limited' } | { event: 'placed', tileType: 'gearbox' },
}
```

Открыты: формулы глав меньше текущей + `level.formulasAtStart` +
формулы этой главы с `unlock: 'start'`; остальные открываются по событию.

## 13. Тесты

```js
// tests/lib.js
test(name, fn); eq(actual, expected, msg); close(actual, expected, tol = 1e-4, msg); ok(cond, msg)
// close: |a − e| ≤ tol·max(1, |e|)
```

Файл `tests/xxx.test.js` импортирует `lib.js` и вызывает `test(...)` на
верхнем уровне. `run.js` находит все такие файлы, выполняет тесты,
печатает `✓/✗ имя`, итог и выходит с кодом 1 при провале.

## 14. Стиль кода

- Именованные экспорты, без `default` (кроме файлов уровней).
- Чистые функции везде, где можно; состояние — только в `state` и
  в модульных кэшах интерфейса.
- JSDoc у каждой экспортируемой функции: параметры с единицами.
- Отступ 2 пробела, точки с запятой, одинарные кавычки.
