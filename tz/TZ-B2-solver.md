# TZ-B2 — Решатель: сети валов, ленты, потоки, события

> **Паспорт**
> Полоса: B · Приоритет: P0 · Зависит от: B1 · Отметка: в `tz/QUEUE.md`
> Владеет файлами: строка B2 в `docs/ARCHITECTURE.md` §3
> Как взять и сдать: `tz/QUEUE.md` §«Как взять ТЗ»

> **Агенту:** прочитай `AGENTS.md`, **целиком** `docs/PHYSICS.md` (§3–7 —
> это алгоритм) и `docs/ARCHITECTURE.md` (§4–8, §10). Выполняй задачи по
> порядку, отмечая `[x]`. Нужен TZ-00. Функции из `physics.js` (TZ-B1)
> импортируй по именам из TZ-B1, даже если B1 ещё в работе: тесты B2
> заработают, как только B1 запушен.

**Цель:** по раскладке тайлов на сетке мгновенно и детерминированно
посчитать, как крутится каждая сеть валов, сколько руды/угля/деталей
течёт по лентам, что приходит на склады, и сообщить о переходах
состояний (встал, запустился, заклинило, перегрузка, мало угля).

**Архитектура:** четыре файла, каждый — чистые функции:
`topology.js` (кто с кем соединён), `mech.js` (рабочие точки),
`flow.js` (потоки), `steam.js` (характеристика паровой машины), и
`sim.js`, который склеивает их итерацией по углю (PHYSICS §7), пишет
`state.sim` и события.

**Стек:** JS ES2020; тесты `tests/sim.test.js`.

**Спецификация:** PHYSICS §3–7; ARCHITECTURE §6–8.

**Время:** ~5–6 часов. **Владелец:** человек B.

## Глобальные ограничения

- `solve(state)` — чистая: одинаковая сетка → одинаковый результат,
  ничего не пишет в `state`.
- Не зависит от dt; dt нужен только `step` для интегрирования
  `storage.totals`.
- Не больше 12 итераций по углю; если не сошлось — берём последнюю.
- Сетка 24×16 с ~150 тайлами решается быстрее 2 мс.
- `TileResult` есть у **каждого** тайла сетки (ARCHITECTURE §7).
- `rate` у производителя — то, что реально принял следующий тайл;
  потенциал — в `info.potential`.

## Что проверить особо (Review Focus)

1. Кольцо из валов и передач с несовместимыми отношениями → `jammed`
   у всей сети, ω = 0, без бесконечного цикла.
2. Паровая машина крутит ленту, которая везёт ей уголь, — не застревает
   в решении ω = 0 (итерация от «угля сколько угодно» вниз).
3. Две ленты стыкуются боком (вход сбоку) → одна группа, один привод.
4. Удалили привод у работающей ленты → статус `no_drive`, предметы
   стоят, склад перестаёт получать.
5. Источник без нагрузки → крутится на ω₀ со статусом `ok`, событие
   `started` не шлётся (оно только после `stalled/jammed/conflict`).

---

### Задача 1: топология

**Файлы:** изменить `src/sim/topology.js`; создать `tests/sim.test.js`

**Интерфейсы:**
- Потребляет: `mechPorts`, `itemPorts`, `COMPONENTS` (components.js);
  `getTile`, `key`, `inBounds` (state.js); `neighbor`, `opposite` (dirs.js).
- Даёт:

```js
buildMechGraph(state) → { adj: Map<key, [{ to: key, dirOut, dirIn, gOut, gIn }]> }
  // ребро есть, если у A порт на dirOut, у соседа порт на opposite(dirOut)
mechComponents(state, graph) → [{ id, tiles: key[], sources: key[] }]
buildBelts(state) → [{ id, tiles: key[], drive: key|null, drives: key[],
                       exit: key|null, target: key|null, loop: boolean }]
  // группа — тайлы belt/beltdrive/bridge, связанные предметными стыками
  // (выход одного → вход другого); exit — тайл, чей выход ведёт не в ленту
  // этой группы; target — сосед по выходу exit (или null)
itemTarget(state, x, y) → key|null   // куда отдаёт тайл со своим item out, если сосед принимает с этой стороны
```

- [x] Шаг 1. Тесты (вспомогательная `mk(w, h, terrainRows, tiles)` в
  тесте собирает `state` через `createState` и `makeTile`):

```js
// линия: ворот → вал → подъёмник → склад
const s1 = mk(4,1,['..o.'], [
  ['crank',0,0,0,{R:0.4,alphaDeg:90}], ['shaft',1,0,0], ['hoist',2,0,0,{m:40,r:0.15}], ['storage',3,0,0]]);
const g1 = buildMechGraph(s1); eq(mechComponents(s1,g1).length, 1);
eq(mechComponents(s1,g1)[0].sources, ['0,0']);
eq(itemTarget(s1,2,0), '3,0');
// лента с боковым входом: (2,1) смотрит вверх и вливается в бок ленты (2,0) → одна группа
// (у привода вход только сзади — L/R у него механические порты)
const s2 = mk(3,2,['...','...'], [['belt',0,0,0],['beltdrive',1,0,0],['belt',2,0,0],['belt',2,1,3]]);
const b2 = buildBelts(s2); eq(b2.length, 1); eq(b2[0].drive, '1,0'); eq(b2[0].exit, '2,0'); eq(b2[0].target, null);
// кольцо из лент
const s3 = mk(2,2,['..','..'], [['belt',0,0,0],['belt',1,0,1],['belt',1,1,2],['belt',0,1,3]]);
ok(buildBelts(s3)[0].loop);
```

(В `mk` строки рельефа: `.` ground, `o` ore, `~` river, `D` dock; тайл —
`[type, x, y, rot, params?]`.)

- [x] Шаг 2. Падают → реализовать → ✓.
- [x] Шаг 3. Коммит `[TZ-B2] T1: топология`.

### Задача 2: рабочие точки сетей валов

**Файлы:** изменить `src/sim/mech.js`, `src/sim/steam.js`; тесты в `tests/sim.test.js`

**Интерфейсы:**
- Потребляет: из `physics.js` — `C`, `crankSource`, `operatingPoint`,
  `reflectedTorque`, `hoistTorque`, `beltTorque`, `steamM0`,
  `steamWork`, `satSteam`, `thermalEfficiency`, `carnot`,
  `optimalCutoff`, `coalSpeedCap`, `coalRate`.
- Даёт:

```js
// steam.js (теперь владелец — B2)
steamSource(tile, coalIn) → { M0, w0, wCap, info }
  // M0 = steamM0(pBar,cutoff), w0 = C.ENG_W0, wCap = coalSpeedCap(pBar,cutoff,coalIn),
  // info = { W, Q, eta, carnot, cStar, coalIn, coalNeed: 0, pBar, cutoff, Tsat }  (coalNeed досчитывает mech)
// mech.js
sourceChar(tile, ctx) → { M0, w0, wCap, info }      // crank | waterwheel | steam (ctx.coalIn[key])
loadTorque(tile, ctx) → Н·м                          // hoist | drill | press | beltdrive (ctx.beltOf[key] → размер группы)
solveMech(state, graph, comps, ctx) → { networks: NetworkResult[], tiles: { [key]: partial TileResult } }
```

Алгоритм — PHYSICS §3 дословно (BFS, k, η_path, проверка заклинивания,
M_ref, ω_s, поток мощности по поддереву, `flowDirs`). Статус сети:
`no_source` | `conflict` | `jammed` | `stalled` | `coal_limited`
(ω упёрлась в `wCap`) | `ok`. Тайлы сети наследуют статус.
`info` заполнять по ARCHITECTURE §7 (crank: M0, w0, F, R, alphaDeg,
Fperp = F·sin α, Fpar = F·cos α; gearbox: wIn, wOut, MIn, MOut; hoist: M, h, v = ω·r).

- [x] Шаг 1. Тесты (через `solveMech` после `buildMechGraph`/`mechComponents`,
  `ctx = { coalIn: {}, beltOf: {}, oreDepth: 20 }`):

```js
// глава 1, эталон PHYSICS §3.3
const m1 = solveMech(s1, ...); close(m1.networks[0].omega, 0.963068); eq(m1.networks[0].status, 'ok');
close(m1.tiles['2,0'].torque, 58.86); close(m1.tiles['0,0'].info.M0, 80);
// встал: параметры ворота по умолчанию
const s1b = mk(...то же, но crank с defaults...); eq(solveMech(s1b,...).networks[0].status, 'stalled');
// редуктор ×8: колесо → редуктор(80:10) → бур → склад
const sG = mk(4,1,['~.o.'], [['waterwheel',0,0,0],['gearbox',1,0,0,{z1:80,z2:10}],['drill',2,0,0],['storage',3,0,0]]);
const mG = solveMech(sG, ...); close(mG.networks[0].omega, 0.997895); close(mG.tiles['2,0'].omega, 7.983158);
close(mG.networks[0].Mref, 1010.526);
// заклинило: кольцо с редуктором ×2, ворот через тройник (схема ниже)
eq(solveMech(sJam, ...).networks[0].status, 'jammed');
// конфликт: два ворота на одном валу
const sC = mk(3,1,['...'], [['crank',0,0,0],['shaft',1,0,0],['crank',2,0,2]]);
eq(solveMech(sC, ...).networks[0].status, 'conflict');
// нет источника
eq(solveMech(mk(2,1,['.o'],[['shaft',0,0,0],['hoist',1,0,0]]), ...).networks[0].status, 'no_source');
```

Схема `sJam` (3×3, все клетки ground):
`bevel(0,0,rot3)`, `gearbox(1,0,rot0,{z1:40,z2:20})`, `bevel(2,0,rot0)`,
`bevel(0,1,rot2)`, `tee(1,1,rot0)`, `bevel(2,1,rot1)`, `crank(1,2,rot3)`.

- [x] Шаг 2. Падают → реализовать → ✓.
- [x] Шаг 3. Коммит `[TZ-B2] T2: механика сетей`.

### Задача 3: потоки предметов

**Файлы:** изменить `src/sim/flow.js`; тесты в `tests/sim.test.js`

**Интерфейсы:**
- Потребляет: `drillRate`, `hoistRate`, `pressRate`, `beltSpeed`,
  `beltCapacity`, `coalRate`, `C` (physics.js); `buildBelts`, `itemTarget`.
- Даёт: `solveFlow(state, belts, omegaOf) → { tiles, belts: BeltResult[], storage, coalIn: { [steamKey]: кг/с } }`,
  где `omegaOf(key) → рад/с` (берётся из результата mech; в тестах — подставная функция).

Правила — PHYSICS §6. Узлы: производители (`hoist`, `drill`,
`coaldock`, выход `press`), группы лент, потребители (`press` — руда,
`steam` — уголь), склады. Обход в топологическом порядке; узлы в
цикле → поток 0, статус `loop`. Виды предметов не смешиваются в
пересчётах: перегрузка режет все виды пропорционально.
Молот: руды меньше, чем нужно на полную скорость → `starved`.

- [x] Шаг 1. Тесты (рельеф: всё ground, бур на `o`):

```js
// бур(0,0) → лента(1,0) → привод(2,0) → лента(3,0,rot1 вниз) → молот(3,1,rot0, вход сверху) → склад(4,1)
const sF = mk(5,2,['o....','.....'], [['drill',0,0,0],['belt',1,0,0],['beltdrive',2,0,0],['belt',3,0,1],['press',3,1,0],['storage',4,1,0]]);
const w10 = () => 10;
const f = solveFlow(sF, buildBelts(sF), w10);
close(f.storage.rates.parts, 0.4); close(f.belts[0].util, 0.177778); eq(f.tiles['3,1'].status, 'starved');
const f2 = solveFlow(sF, buildBelts(sF), k => k === '2,0' ? 1 : 10);   // медленный привод
eq(f2.belts[0].status, 'overloaded'); close(f2.storage.rates.parts, 0.225);
// без склада → молот blocked
const sNo = mk(...то же без storage...); eq(solveFlow(sNo, buildBelts(sNo), w10).tiles['3,1'].status, 'blocked');
// уголь в молот не идёт: лента blocked, на склад ничего
const sCoal = mk(4,2,['D...','....'], [['coaldock',0,0,0],['beltdrive',1,0,0],['belt',2,0,1],['press',2,1,0],['storage',3,1,0]]);
const fc = solveFlow(sCoal, buildBelts(sCoal), w10);
eq(fc.belts[0].status, 'blocked'); eq(fc.storage.rates, {ore:0, coal:0, parts:0});
```

- [x] Шаг 2. Падают → реализовать → ✓.
- [x] Шаг 3. Коммит `[TZ-B2] T3: потоки`.

### Задача 4: склейка, итерация по углю, события

**Файлы:** изменить `src/sim/sim.js`; тесты в `tests/sim.test.js`

**Интерфейсы:**
- Даёт: `solve(state) → SimResult` (без событий и без итогов складов),
  `step(state, dt)`, `diffEvents(prevSim, nextSim) → GameEvent[]`.

`solve`: PHYSICS §7 — топология → `coalCap = ∞` → до 12 раз
(`solveMech` с `ctx.coalIn` → `solveFlow` → новый `coalIn`) → сборка
`SimResult` (каждому тайлу полный `TileResult`; ленты получают
`info.v/cap/util/L` своей группы; `steam.info.coalNeed =
coalRate(pBar, cutoff, ω)`).

`step`: `next = solve(state)`; `next.storage.totals = prev.totals +
next.rates·dt` (по видам) и то же для `info.totals` каждого склада;
события `diffEvents(prev, next)` → в `state.events`; `state.sim = next`.

`diffEvents` (сеть опознаётся ключом источника, лента — ключом exit,
иначе первым тайлом):

| Переход статуса | Событие |
|---|---|
| сеть → `stalled` | `stalled {x,y}` источника |
| сеть `stalled`/`jammed`/`conflict` → `ok`/`coal_limited` | `started {x,y}` |
| сеть → `jammed` | `jammed {x,y}` первого тайла |
| лента → `overloaded` | `overloaded {beltId, x, y}` exit |
| сеть → `coal_limited` | `coal_limited {x,y}` источника |

- [x] Шаг 1. Тесты:

```js
// паровая машина сама крутит ленту своей подачи угля (5×3)
// (0,1) coaldock rot0 на D; (1,1) belt rot0; (2,1) beltdrive rot0; (3,1) steam rot0 {pBar:4, cutoff:1};
// (4,1) bevel rot0; (4,2) bevel rot1; (3,2) shaft rot0; (2,2) bevel rot2
const sS = mk(5,3,['.....','D....','.....'], [...]);
const r = solve(sS); const net = r.networks.find(n => n.source === '3,1');
close(net.omega, 0.957702); eq(net.status, 'coal_limited'); close(r.tiles['3,1'].info.coalIn, 0.002);
ok(r.iterations <= 12);
// итоги склада интегрируются
const st = mk(...s1 со складом...); st.events = [];
step(st, 0.5); step(st, 0.5); close(st.sim.storage.totals.ore, 0.288920);
// события только на переходе
const sx = mk(...s1b — стоит...); step(sx, 0.1); eq(sx.events.filter(e => e.type==='stalled').length, 1);
sx.events = []; step(sx, 0.1); eq(sx.events.length, 0);
getTile(sx,0,0).params = {R:0.4, alphaDeg:90}; step(sx, 0.1); eq(sx.events.map(e=>e.type), ['started']);
```

- [x] Шаг 2. Падают → реализовать → ✓.
- [x] Шаг 3. Проверка человеком в браузере (глава 1): поставить ворот,
  вал, подъёмник рядом со складом → по умолчанию всё красное; в консоли
  `__state.grid.tiles.find(t => t && t.type === 'crank').params = {R:0.4, alphaDeg:90}`
  → подъёмник оживает, `__state.sim.storage.rates.ore ≈ 0.29`.
- [x] Шаг 4. Коммит `[TZ-B2] T4: решатель целиком`, `git pull --rebase && git push`.

## Отчёт агента

**Сделано (все 4 задачи).** `topology.js` (граф валов, сети, группы лент,
цели предметов), `mech.js` + `steam.js` (рабочие точки по PHYSICS §3–5,
заклинивание, конфликт, поток мощности и `flowDirs`), `flow.js`
(стационарные потоки по Кану, перегрузка, блокировка, молот, уголь),
`sim.js` (итерация по углю ≤ 12, сборка полного `TileResult`, итоги складов,
события переходов). `node tests/run.js` → 125 passed.

**Проверено:** решение сетки 24×16 со 192 тайлами — 0,9 мс. В браузере на
главе 1: ворот по умолчанию встал (событие `stalled`), после R = 0,6 м,
α = 90°, m = 55 кг, r = 0,11 м — `started`, добыча 0,378 кг/с (совпадает с
оптимумом из PHYSICS §9), склад копит руду.

**Отклонения от ТЗ:**
- `sourceChar(tile, ctx, key)` и `loadTorque(tile, ctx, key)` получили третий
  аргумент — ключ тайла (нужен для угля и группы ленты).
- `outflow` группы ленты — то, что реально принял получатель: у
  заблокированной ленты предметы не рисуются.
- Статус склада: `ok`, если что-то приходит, иначе `idle`.
- Добавлены тесты сверх ТЗ: кольцо без редуктора не клинит, источник без
  нагрузки на ω₀, `steamSource`, лента без привода, уголь доходит до машины,
  полный `TileResult` у каждого тайла, детерминизм `solve`.
- `mk(...)` экспортируется из `tests/sim.test.js` — B4 может её импортировать.
