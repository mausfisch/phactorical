# TZ-00 — Каркас репозитория

> **Паспорт**
> Полоса: A · Приоритет: P0 · Зависит от: — · Отметка: в `tz/QUEUE.md`
> Владеет файлами: всё из списка TZ-00 в `docs/ARCHITECTURE.md` §3
> Как взять и сдать: `tz/QUEUE.md` §«Как взять ТЗ»

> **Агенту:** прочитай `AGENTS.md`, `docs/ARCHITECTURE.md` (целиком), затем
> выполняй задачи ниже по порядку, отмечая `[x]`. Это ТЗ — первое: пока оно
> не запушено, остальные не начинают.

**Цель:** пустая, но запускаемая игра со всеми файлами из
`ARCHITECTURE.md` §2: общие модули готовы и покрыты тестами, остальные —
заглушки с правильными экспортами.

**Архитектура:** ES-модули без сборки; `main.js` крутит кадр и сцены;
каждая заглушка экспортирует ровно те имена, что в ARCHITECTURE §10, и
ничего не делает.

**Стек:** JS ES2020, Canvas 2D, Node ≥ 18 для тестов.

**Спецификация:** `docs/ARCHITECTURE.md`, `docs/GDD.md` §8 (цвета).

**Время:** ~30–45 минут. **Владелец:** человек A.

## Глобальные ограничения

- Никаких npm-зависимостей; `package.json` = `{"name":"phactorical","private":true,"type":"module"}`.
- Ни один модуль не трогает DOM на верхнем уровне.
- Каждая заглушка начинается строкой `// STUB: заменит TZ-XX` с номером
  ТЗ-владельца из ARCHITECTURE §3.
- Разделитель числа и единицы в `fmt` — ` `, разряды — ` `,
  десятичная — запятая, минус — `−`.

## Что проверить особо (Review Focus)

1. `fmt` с 0, отрицательными, `Infinity`, `NaN`, очень малыми (1e-5) и
   большими (12345) числами — без экспоненты в выводе.
2. `sideToDir`/`dirToSide` при rot = 3 (перенос по модулю 4).
3. `mechPorts` редуктора после поворота: g = z1/z2 «едет» вместе с передом.
4. `getTile` вне поля → `null`, `getTerrain` вне поля → `'rock'`.
5. Дымовой тест должен падать, если любой файл `src/` бросает при импорте.

---

### Задача 1: тестовый раннер

**Файлы:** создать `package.json`, `.gitignore` (`dist/`, `node_modules/`, `.DS_Store`),
`tests/lib.js`, `tests/run.js`, `tests/smoke.test.js`

**Интерфейсы:**
- Даёт: `test(name, fn)`, `eq(a, e, msg)`, `close(a, e, tol = 1e-4, msg)`, `ok(cond, msg)` из `tests/lib.js`.

- [x] Шаг 1. `tests/lib.js`: реестр тестов + три проверки. `close`:
  |a − e| ≤ tol·max(1, |e|), иначе бросает Error с обоими числами.
  `eq` сравнивает через `JSON.stringify`.
- [x] Шаг 2. `tests/run.js`: читает `tests/` через `fs.readdirSync`,
  импортирует каждый `*.test.js` (через `pathToFileURL`), выполняет все
  зарегистрированные тесты (поддержка async), печатает `✓ имя` / `✗ имя —
  ошибка`, итог `N passed, M failed`, `process.exit(1)` при провалах.
- [x] Шаг 3. `tests/smoke.test.js`: рекурсивно обходит `src/`, на каждый
  `.js` регистрирует тест `import <путь>`, который делает `await import(url)`.
- [x] Шаг 4. Временный `tests/tmp.test.js` с одним падающим тестом →
  `node tests/run.js` печатает ✗ и выходит с кодом 1. Удалить файл.
- [x] Шаг 5. Коммит `[TZ-00] T1: тестовый раннер`.

### Задача 2: направления, состояние, форматирование

**Файлы:** создать `src/dirs.js`, `src/state.js`, `src/fmt.js`; тест `tests/core.test.js`

**Интерфейсы:** ровно как в ARCHITECTURE §4, §5, §10 (fmt).

- [x] Шаг 1. Написать `tests/core.test.js`:

```js
eq(sideToDir('F',0), 0); eq(sideToDir('B',0), 2); eq(sideToDir('L',0), 3);
eq(sideToDir('R',3), 0); eq(dirToSide(1,0), 'R'); eq(opposite(3), 1);
eq(neighbor(2,2,3), {x:2,y:1});
const s = createState(); eq(s.scene, 'menu'); eq(getTile(s, -1, 0), null);
eq(getTerrain(s, 99, 99), 'rock'); eq(key(3,4), '3,4');
eq(fmt(0.96307,'рад/с'), '0,963 рад/с');
eq(fmt(80,'Н·м'), '80,0 Н·м');
eq(fmt(9400,'м/с',4), '9 400 м/с');
eq(fmt(0.0083533,'кг/с'), '0,00835 кг/с');
eq(fmt(12345,'Вт'), '12 300 Вт');
eq(fmt(-1.5,'м'), '−1,50 м');
eq(fmt(0,'Вт'), '0 Вт'); eq(fmt(Infinity), '∞'); eq(fmt(NaN), '—');
eq(fmtPct(0.78), '78 %'); eq(fmtPerMin(4/60,'дет/мин'), '4,00 дет/мин');
close(deg(Math.PI), 180); close(rad(90), Math.PI/2);
```

- [x] Шаг 2. `node tests/run.js` → тесты core падают (нет модулей).
- [x] Шаг 3. Реализовать три модуля. `fmt`: ровно 0 → `'0'`; иначе
  `toPrecision(digits)` → в обычную запись без экспоненты (через
  `Number(...)`, если появилась `e`) → запятая → группировка целой части
  ≥ 1000. Пустая единица — без разделителя. `fmtPct` — целые проценты
  (`Math.round`). `fmtPerMin(perSec, unit)` = `fmt(perSec·60, unit)`.
- [x] Шаг 4. `node tests/run.js` → всё ✓.
- [x] Шаг 5. Коммит `[TZ-00] T2: dirs, state, fmt`.

### Задача 3: каталог компонентов

**Файлы:** создать `src/components.js`; тест `tests/components.test.js`

**Интерфейсы:** ARCHITECTURE §6 — все 15 компонентов таблицы, все
параметры, `CATEGORIES`, `COMPONENTS`, `mechPorts`, `itemPorts`,
`defaultParams`, `makeTile`. Поле `mech.eta` — строка-имя константы из
PHYSICS §1 (или `null` для источников). `desc` — одна строка.

- [x] Шаг 1. Тесты:

```js
const sortP = a => [...a].sort((p,q) => p.dir - q.dir);
eq(sortP(mechPorts(makeTile('gearbox',0,{z1:40,z2:10}))), [{dir:0,g:4},{dir:2,g:1}]);
eq(sortP(mechPorts(makeTile('gearbox',1,{z1:40,z2:10}))), [{dir:1,g:4},{dir:3,g:1}]);
eq(sortP(mechPorts(makeTile('bevel',0))).map(p=>p.dir), [1,2]);
eq(sortP(mechPorts(makeTile('tee',0))).map(p=>p.dir), [0,1,2]);
eq(mechPorts(makeTile('belt',0)), []);
const bp = itemPorts(makeTile('belt',0)); eq([...bp.in].sort(), [1,2,3]); eq(bp.out, 0);
const pp = itemPorts(makeTile('press',2)); eq([...pp.in].sort(), [1,3]); eq(pp.out, 2);
eq(itemPorts(makeTile('shaft',0)), {in:[], out:null});
eq(defaultParams('crank'), {R:0.25, alphaDeg:45});
eq(defaultParams('steam'), {pBar:4, cutoff:1});
eq(COMPONENTS.storage.placeable, false); eq(COMPONENTS.coaldock.placeable, false);
eq(Object.keys(COMPONENTS).length, 15);
```

- [x] Шаг 2. Убедиться, что падают; реализовать; убедиться, что проходят.
- [x] Шаг 3. Коммит `[TZ-00] T3: каталог компонентов`.

### Задача 4: заглушки всех остальных модулей

**Файлы:** создать все остальные файлы `src/` из ARCHITECTURE §2.

Каждая заглушка экспортирует имена из ARCHITECTURE §10 и ведёт себя так:

| Файл | Поведение заглушки |
|---|---|
| `config.js` (A1) | цвета из GDD §8 как `COLORS = {bg:'#2b2d31', ...}`, `TILE_W=64, TILE_H=32, TILE_Z=16` |
| `physics.js` (B1) | `export const C = {}`; функции из TZ-B1 не нужны |
| `formulas.js` (B3) | `FORMULAS = []`, `formulaById` → undefined, `formulasFor` → `{unlocked:[],locked:[]}` |
| `save.js` (A4) | `loadProgress` → `{completed:[], volume:0.8}`, `isUnlocked` → `true`, остальные — пустые |
| `sim/sim.js` (B2) | `step` ничего не делает; `solve` → `emptySim()` |
| `sim/topology.js`, `mech.js`, `flow.js` (B2) | пустой модуль с комментарием |
| `sim/steam.js` (B2) | `steamSource` → `{M0:0, w0:1, wCap:Infinity, info:{}}` |
| `render/renderer.js` (A1) | `draw` заливает фон `COLORS.bg` и пишет по центру «Phactorical — каркас работает» |
| `render/iso.js`, `camera.js`, `terrain.js`, `drawComponents.js` (A1) | функции-пустышки с правильными именами |
| `render/overlay.js` (A2), `render/effects.js` (A3) | пустые `draw`/`update`/`spawn` |
| `input/input.js`, `input/placement.js` (A1) | пустышки; `canPlace` → `{ok:false, reason:'STUB'}` |
| `ui/*.js` (A2, A4, B4) | пустышки с именами из ARCHITECTURE §10 (включая `initPvDiagram`); `modals.showIntro(level, onStart)` сразу вызывает `onStart()`; `showWin(l, s, onNext, onStay)` вызывает `onNext()` |
| `audio/audio.js` (A3) | пустышки |
| `levels/levels.js` (B3) | `LEVELS=[ch1]`; `loadLevel` разбирает `map` в `grid` (буквы `.` `o` `S`) и ставит склад; `parseMap`, `getLevel`, `applyTiles` |
| `levels/ch1.js` (B3) | карта главы 1 из TZ-B3 §«Карта», цель, пустые `solution`/`naive` |
| `levels/ch2.js`, `ch3.js` | `export default null` |
| `levels/progression.js` (B3) | пустые `update`, `onLevelLoaded` |
| `scenes/menuScene.js` (A4) | `enter`: `id = new URLSearchParams(location.search).get('level') || 'ch1'`; `id === 'rocket'` → `setScene(state,'rocket')`, иначе `setScene(state,'level',id)` |
| `scenes/rocketScene.js` (B5) | `draw` пишет «Ракета: скоро» |

- [x] Шаг 1. Создать файлы.
- [x] Шаг 2. `node tests/run.js` → дымовой тест ✓ для каждого файла.
- [x] Шаг 3. Коммит `[TZ-00] T4: заглушки модулей`.

### Задача 5: страница, кадр, сцены

**Файлы:** создать `index.html`, `css/base.css`, `css/ui.css`,
`css/menu.css`, `css/rocket.css` (последние три пустые с комментарием
владельца), `src/main.js`, `src/scenes/sceneManager.js`,
`src/scenes/levelScene.js`

- [x] Шаг 1. `index.html`: `<canvas id="game">` и над ним
  `<div id="ui">` с пустыми контейнерами `#hud #goals #inspector #palette
  #toasts #modals #menu #rocket-ui`. Подключить 4 css и
  `<script type="module" src="src/main.js">`. `lang="ru"`, title «Phactorical».
- [x] Шаг 2. `css/base.css`: сброс, фон `#2b2d31`, канвас на всё окно,
  `#ui` поверх с `pointer-events:none`, дети — `auto`. CSS-переменные
  цветов из GDD §8 (`--bg`, `--panel: rgba(30,32,36,.92)`, `--text:#e8e8e6`,
  `--muted:#9a9ca1`, `--source:#4cc38a`, `--transmission:#f0b429`,
  `--consumer:#ef6f4a`, `--logistics:#4fa3e0`, `--storage:#a78bfa`,
  `--danger:#ff4d4d`, `--warn:#ffb020`). Шрифты: интерфейс
  `system-ui, 'Segoe UI', Roboto, sans-serif`; формулы
  `'Cambria Math','STIX Two Math','Times New Roman',serif`.
- [x] Шаг 3. `sceneManager.js` и `levelScene.js` ровно по ARCHITECTURE §9
  (включая обработку `level_complete`: флаг «окно победы уже
  показывали» сбрасывается в `enter`, `markCompleted`, `showWin` с
  `stats`, `onNext`, `onStay`; `next === 'rocket'` значит сцена ракеты).
- [x] Шаг 4. `main.js`: канвас под размер окна с учётом
  `devicePixelRatio`, `createState()`, `state.progress = loadProgress()`,
  регистрация сцен `menu`/`level`/`rocket`, `initRenderer`, `initInput`,
  `initUI`, `initAudio` по первому клику, `setScene(state,'menu')`,
  `window.__state = state`, цикл кадра, очистка событий.
- [x] Шаг 5. `node tests/run.js` → всё ✓.
- [x] Шаг 6. Проверка человеком: `python -m http.server 8000`, открыть
  http://localhost:8000 → серый экран с надписью «Phactorical — каркас работает»,
  в консоли нет ошибок, `__state.scene === 'level'`, `__state.grid.w === 10`.
- [x] Шаг 7. Коммит `[TZ-00] T5: страница и цикл`, затем
  `git push`. Сообщить человеку: «Каркас готов, остальные ТЗ можно запускать».

## Отчёт агента

**Сделано (все 5 задач).** Тестовый раннер с автопоиском `tests/*.test.js` и
дымовым импортом всех файлов `src/`; `dirs.js`, `state.js`, `fmt.js`; полный
каталог из 15 компонентов с портами и параметрами; заглушки всех модулей с
именами из ARCHITECTURE §10; `index.html`, `css/*`, `main.js`,
`sceneManager.js`, `levelScene.js`. Итог: `node tests/run.js` → 80 passed, 0 failed.

**Отклонения от ТЗ:**
- Добавлен `tests/contract.test.js`: проверяет, что каждый модуль экспортирует
  имена из ARCHITECTURE §10. Если контракт законно меняется (`[contract]`) —
  поправьте и этот список.
- Добавлен `tests/scenes.test.js`: переключение сцен (в том числе переход
  изнутри `enter`) и переход после `level_complete`.
- `panBy/zoomAt/clampCamera` — в `render/camera.js`, `toScreen/toGrid/toWorld` —
  в `render/iso.js` (TZ-A1 не делил их по файлам). A1 может перенести —
  тогда поправить `contract.test.js`.
- Заглушка `loadLevel` уже рабочая (разбор карты, склад `locked`, камера по
  центру) — B3 её перепишет. Если следующего уровня нет, «Дальше» ведёт в меню.
- `index.html`: пустая иконка (`data:,`), чтобы не было 404 в консоли.
- `fmt` для очень малых чисел (< 1e-6) теперь тоже пишет без экспоненты (найдено на самопроверке, есть тест).
- `main.js` ловит исключения в кадре и печатает одинаковую ошибку один раз,
  чтобы игра не замирала.

**Проверено в браузере** (headless Chrome, 1280×720): серый экран с надписью
«Phactorical — каркас работает», `__state.scene === 'level'`,
`__state.grid.w === 10`, `?level=rocket` открывает сцену ракеты, ошибок в
консоли нет.

**Дальше:** можно запускать TZ-A1, TZ-B1, TZ-B2 параллельно.
