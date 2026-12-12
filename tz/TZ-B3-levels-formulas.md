# TZ-B3 — Главы 1–2, формулы-учебник, прогрессия и цели

> **Агенту:** прочитай `AGENTS.md`, `docs/GDD.md` (§2–5),
> `docs/PHYSICS.md` (целиком), `docs/ARCHITECTURE.md` (§5, §8, §10–12).
> Выполняй задачи по порядку, отмечая `[x]`. Нужны TZ-00, TZ-B1, TZ-B2
> (эталонные решения проверяются настоящим решателем).

**Цель:** две играбельные главы с картами, целями и проверенным балансом;
полный «учебник» из 23 формул с объяснениями и живыми числами;
прогрессия, которая открывает формулы по событиям и засчитывает цель.

**Архитектура:** уровни — данные (`levels/ch1.js`, `ch2.js`) + загрузчик
`levels.js`; формулы — данные с функцией `values(ctx)` в `formulas.js`;
`progression.js` каждый кадр считает цель по `state.sim.storage.rates`
и разбирает `state.events` для открытия формул. Баланс проверяется
тестом: эталонное решение проходит цель, наивное — нет.

**Стек:** JS ES2020; тесты `tests/levels.test.js`; инструмент `tools/balance.mjs`.

**Спецификация:** GDD §5; PHYSICS §9; ARCHITECTURE §11–12.

**Время:** ~4 часа. **Владелец:** человек B.

## Глобальные ограничения

- Форма цели в `state.goals` (ARCHITECTURE §5):
  `{ item, target, current, ratio, held, hold, done, text, fired: [] }`;
  `target`/`current` — кг/с для `ore`/`coal`, дет/с для `parts`
  (= `storage.rates.parts / C.ORE_PER_PART`).
- Цель засчитывается, когда `ratio ≥ 1` держится `hold` секунд
  игрового времени подряд; на паузе (dt = 0) таймер стоит.
- Карты — только символы из ARCHITECTURE §11. Склад и пристань — только
  буквами карты (`S`, `C`), игрок их не ставит.
- Цель уровня — между 60 % и 85 % от лучшего результата, найденного
  перебором передаточных чисел на эталонной раскладке.
- Тексты коротко и по-человечески, без канцелярита. Числа в `values` —
  через `fmt`.

## Что проверить особо (Review Focus)

1. Производительность скачет вокруг цели (0,99 ↔ 1,01) → таймер
   сбрасывается при каждом провале, а не копится.
2. Формула открывается событием, которое пришло в тот же кадр, что и
   загрузка уровня → не теряется и не открывается дважды.
3. Перезапуск уровня (повторный `loadLevel`) → цель, таймер, пороги
   25/50/75 % и формулы этой главы сброшены к стартовым.
4. Эталонное решение использует только компоненты из `palette` и
   только допустимый рельеф.
5. `values(ctx)` при `res` без нужных полей (тайл ещё не решён)
   возвращает «—», а не бросает.

---

### Задача 1: загрузчик уровней и глава 1

**Файлы:** изменить `src/levels/levels.js`, `src/levels/ch1.js`;
создать `tests/levels.test.js`

**Интерфейсы:**
- Потребляет: `createState`, `resetLevelState`, `emptySim`, `setTile`,
  `key` (state.js); `makeTile`, `COMPONENTS`; `onLevelLoaded` (progression).
- Даёт: `LEVELS`, `getLevel(id)`, `parseMap(lines) → {w, h, terrain, preplaced}`,
  `loadLevel(state, id)`, `applyTiles(state, tiles)`.

**Карта главы 1** (10×8, глубина шахты 20 м):

```
..........
..........
..ooo.....
..oooS....
..ooo.....
..........
..........
..........
```

```js
{ id:'ch1', index:1, title:'Ворот', subtitle:'Рычаг и мощность',
  intro:'Маленькая шахта глубиной 20 м. Единственный двигатель — ворот: на его рукоять действует сила 200 Н, а сама рукоять не может двигаться быстрее 1,5 м/с. Поставь подъёмник на руду рядом со складом и соедини его с воротом.',
  oreDepth:20, palette:['crank','shaft','hoist'], formulasAtStart:['lever','hoist_load'],
  goal:{ item:'ore', rate:0.30, hold:10, text:'Добыча руды ≥ 0,30 кг/с' },
  solution:[ {x:2,y:3,type:'crank',rot:0,params:{R:0.6,alphaDeg:90}}, {x:3,y:3,type:'shaft',rot:0},
             {x:4,y:3,type:'hoist',rot:0,params:{m:55,r:0.11}} ],
  naive:[ {x:2,y:3,type:'crank',rot:0}, {x:3,y:3,type:'shaft',rot:0}, {x:4,y:3,type:'hoist',rot:0} ],
  next:'ch2' }
```

- [ ] Шаг 1. Тесты:

```js
const pm = parseMap(['..o', '~S.']); eq(pm.w, 3); eq(pm.h, 2);
eq(pm.terrain, ['ground','ground','ore','river','ground','ground']);
eq(pm.preplaced, [{x:1,y:1,type:'storage',rot:0}]);
eq(parseMap(['C']).terrain, ['dock']); eq(parseMap(['C']).preplaced[0].type, 'coaldock');
const s = createState(); loadLevel(s, 'ch1');
eq(s.grid.w, 10); eq(getTile(s,5,3).type, 'storage'); ok(getTile(s,5,3).locked); eq(s.level.id, 'ch1');
// баланс главы 1 настоящим решателем: функция run(levelId, tiles, seconds) в тесте —
// loadLevel → applyTiles → 120 раз { sim.step(s, 0.1); progression.update(s, 0.1) }
ok(run('ch1', getLevel('ch1').solution, 12).goals[0].done);
ok(!run('ch1', getLevel('ch1').naive, 12).goals[0].done);
// эталон только из палитры и на допустимом рельефе
for (const t of getLevel('ch1').solution) {
  ok(getLevel('ch1').palette.includes(t.type));
  ok(COMPONENTS[t.type].placeOn.includes(parseMap(getLevel('ch1').map).terrain[t.y*10 + t.x]));
}
```

`loadLevel`: `resetLevelState` → сетка из `parseMap` → тайлы из букв
карты и `level.preplaced` (все `locked: true`) → `state.level = level` →
камера `{x: w/2, y: h/2, zoom: 1}` → `state.sim = emptySim()` →
`onLevelLoaded(state)`.

- [ ] Шаг 2. Падают → реализовать загрузчик и ch1 → тест баланса
  пройдёт после задачи 3 (прогрессия) — до неё пометь его `skip`.
- [ ] Шаг 3. Коммит `[TZ-B3] T1: загрузчик и глава 1`.

### Задача 2: формулы

**Файлы:** изменить `src/formulas.js`

**Интерфейсы:** ARCHITECTURE §12. `ctx = { tile, res, C, state }`;
`res.info` — поля из ARCHITECTURE §7. Любая ошибка/`undefined` в
подстановке → вернуть `'—'` (обернуть тело `values` в try/catch внутри
`formulasFor`).

Все 23 формулы (html — с `<i>` для переменных и `<sub>`/`<sup>`):

| id | гл. | Заголовок | Формула | Объяснение (explain) | Для | Откр. | values — что подставить |
|---|---|---|---|---|---|---|---|
| lever | 1 | Момент силы | M = F·R·sin α | Вращает не сила, а момент: сила × плечо × синус угла. Толкай перпендикулярно рукояти — sin 90° = 1. | crank | start | F_WORKER, R, α → M₀ |
| hoist_load | 1 | Нагрузка подъёмника | M = m·g·r | Бадью держит трос, намотанный на барабан радиуса r. Чем тяжелее бадья и толще барабан, тем больший момент нужен. | hoist | start | m, g, r → M |
| source_line | 1 | Характеристика источника | M = M₀·(1 − ω/ω₀) | Любой двигатель тем слабее, чем быстрее крутится. Если нагрузка больше M₀ — он даже не сдвинется. | crank, waterwheel, steam | ev stalled | M₀, ω, ω₀ → M |
| crank_speed | 1 | Скорость ворота | ω₀ = v<sub>max</sub>/R | Длинная рукоять даёт момент, но рука не успевает: чем больше R, тем медленнее ворот. | crank | ev started | V_HAND, R → ω₀ |
| hoist_rate | 1 | Добыча подъёмника | Q = m·ω·r/h | Бадья поднимается со скоростью ω·r; за подъём на глубину h выносит m кг. | hoist | ev placed hoist | m, ω, r, h → Q |
| power | 1 | Мощность | P = M·ω | Момент без скорости бесполезен, скорость без момента — тоже. Работу делает их произведение. | crank, waterwheel, steam, hoist, drill, press | ev goal_progress 0.5 | M, ω → P |
| max_power | 1 | Максимум мощности | P<sub>max</sub> = M₀·ω₀/4 при ω = ω₀/2 | Самая выгодная нагрузка — та, при которой источник крутится вдвое медленнее холостого хода. | crank, waterwheel, steam | ev goal_progress 0.75 | M₀, ω₀ → P_max |
| gear_ratio | 2 | Передаточное отношение | ω₂ = ω₁·z₁/z₂ | Зубья не проскальзывают: маленькая шестерня крутится быстрее большой во столько раз, во сколько у неё меньше зубьев. | gearbox | start | ω вх, z₁, z₂ → ω вых |
| gear_torque | 2 | Момент через редуктор | M₂ = M₁·(z₂/z₁)·η | Мощность почти не меняется: выиграл в скорости — проиграл в моменте. η съедает 5 %. | gearbox | start | M вх, z₂, z₁, η → M вых |
| efficiency_chain | 2 | КПД цепочки | η = η₁·η₂·…·η<sub>n</sub> | Каждый вал и редуктор теряет немного. Длинная передача — это много маленьких потерь. | shaft, bevel, tee | start | число тайлов до источника не нужно: показать η этого тайла |
| reflected | 2 | Нагрузка на источник | M<sub>ист</sub> = Σ Mᵢ·kᵢ/ηᵢ | Источник чувствует все станки сразу, каждый — пересчитанный через передачи. Повышающий редуктор делает нагрузку тяжелее. | waterwheel, gearbox | ev stalled | M_ref сети → M_ист |
| drill_rate | 2 | Добыча бура | Q = c·ω | Бур снимает породу за каждый оборот: быстрее крутится — больше руды. Момент ему нужен небольшой. | drill | ev placed drill | c, ω → Q |
| belt_friction | 2 | Трение ленты | M = μ·g·m′·L·r | Лента катится на роликах; сопротивление растёт с длиной. Длинная лента требует сильного привода. | belt, beltdrive | ev placed beltdrive | μ, m′, L, r → M |
| belt_capacity | 2 | Пропускная способность | Q<sub>max</sub> = λ·v,  v = ω·r | На метр ленты помещается не больше λ кг. Чтобы везти больше — крути быстрее. | belt, beltdrive | ev overloaded | λ, v → Q_max |
| press_rate | 2 | Темп молота | n = ω/(2π·k) | Один оборот — один удар, на деталь нужно k ударов. | press | ev placed press | ω, k → n (дет/мин) |
| pv_work | 3 | Работа цикла | W = ∮ p dV | Работа пара за цикл — это площадь петли на pV-диаграмме. | steam | start | W |
| cutoff_work | 3 | Работа с отсечкой | W = p<sub>к</sub>·V·c·(1 + ln(1/c)) − p<sub>в</sub>·V | Впускаем пар только на часть хода c, дальше он расширяется сам и толкает поршень бесплатно. | steam | start | p_к, c, p_в → W |
| thermal_eff | 3 | Тепловой КПД | η = W/Q | Какая доля тепла пара стала работой. Остальное улетает в трубу вместе с выхлопом. | steam | start | W, Q → η |
| carnot | 3 | Предел Карно | η<sub>К</sub> = 1 − T<sub>х</sub>/T<sub>г</sub> | Никакая машина не превзойдёт этот предел. Горячее котёл — выше потолок. | steam | ev goal_progress 0.5 | T_х, T_г → η_К |
| coal_cap | 3 | Уголь ограничивает скорость | ω ≤ π·ṁ<sub>п</sub>/(ρ·c·V) | Котёл даёт столько пара, сколько угля сгорело. Полный впуск ест пар быстрее всего. | steam, coaldock | ev coal_limited | ṁ_п, ρ, c, V → ω_уголь |
| optimal_cutoff | 3 | Лучшая отсечка | c* = p<sub>в</sub>/p<sub>к</sub> | Выгоднее всего расширять пар до давления выхлопа — тогда в трубу не уходит лишнее. | steam | ev goal_progress 0.75 | p_в, p_к → c* |
| tsiolkovsky | 4 | Уравнение Циолковского | Δv = v<sub>e</sub>·ln(m₀/m₁) | Ракета разгоняется, выбрасывая массу. Скорость растёт лишь как логарифм отношения масс. | rocket | start | (заполняет сцена ракеты, здесь `''`) |
| staging | 4 | Ступени | Δv = Δv₁ + Δv₂ + … | Пустые баки — мёртвый груз. Сбросил ступень — и следующая начинает с лёгкой ракеты. | rocket | ev crash | `''` |

Формат строки `values`: подставленные числа с единицами и результат,
например `200 Н · 0,600 м · sin 90° = 120 Н·м`.

- [ ] Шаг 1. Записать `FORMULAS` (23 шт.), `formulaById`, `formulasFor`
  (открытые — в порядке таблицы; закрытые — после).
- [ ] Шаг 2. Тест в `tests/levels.test.js`: 23 формулы, id уникальны,
  у каждой `appliesTo` непуст, `formulasFor('crank', new Set(['lever'])).unlocked.length === 1`,
  `values` каждой формулы с `ctx = {tile: makeTile(type), res: undefined, C, state}`
  возвращает строку (не бросает).
- [ ] Шаг 3. Коммит `[TZ-B3] T2: формулы`.

### Задача 3: прогрессия и цель

**Файлы:** изменить `src/levels/progression.js`

**Интерфейсы:**
- Даёт: `onLevelLoaded(state)`, `update(state, dt)`.

`onLevelLoaded`: `state.unlockedFormulas` = формулы глав `< level.index` +
`formulasAtStart` + формулы этой главы с `unlock === 'start'`;
`state.goals = [ { …level.goal, target: goal.rate, current: 0, ratio: 0,
held: 0, done: false, fired: [] } ]`.

`update(state, dt)`:
1. `current` из `state.sim.storage.rates` (детали — делить на
   `C.ORE_PER_PART`), `ratio = current/target`.
2. Пороги 0.25/0.5/0.75: первый раз пересекли → `goal_progress {ratio}`
   (запомнить в `fired`).
3. `dt > 0`: `ratio ≥ 1` → `held += dt` (с 0 → событие
   `goal_hold_start`), иначе `held = 0`. `held ≥ hold` и не `done` →
   `done = true`, событие `level_complete {levelId}`.
4. Пройти по `state.events` (включая только что добавленные): у
   закрытых формул текущей главы с `unlock.event === ev.type` (и
   совпадающими `tileType`/`ratio`, если заданы) → открыть, событие
   `formula_unlocked {id}`.

- [ ] Шаг 1. Тесты (фейковый `state.sim.storage.rates`):

```js
const s = createState(); loadLevel(s, 'ch1');
s.sim.storage.rates.ore = 0.31; update(s, 5); ok(!s.goals[0].done);
s.sim.storage.rates.ore = 0.29; update(s, 0.1); eq(s.goals[0].held, 0);
s.sim.storage.rates.ore = 0.31; update(s, 5); update(s, 5); ok(s.goals[0].done);
ok(s.events.some(e => e.type === 'level_complete'));
s.events = [{type:'stalled', x:2, y:3}]; update(s, 0); ok(s.unlockedFormulas.has('source_line'));
eq(s.events.filter(e => e.type === 'formula_unlocked').length, 1);
update(s, 0); eq(s.events.filter(e => e.type === 'formula_unlocked').length, 1); // не повторяется
```

- [ ] Шаг 2. Падают → реализовать → ✓; снять `skip` с теста баланса ch1 → ✓.
- [ ] Шаг 3. Коммит `[TZ-B3] T3: прогрессия`.

### Задача 4: глава 2 и инструмент баланса

**Файлы:** изменить `src/levels/ch2.js`, `src/levels/levels.js`
(`LEVELS = [ch1, ch2, ch3]`, где `ch3` пока `null` — его заполнит B4;
`getLevel` пропускает `null`); создать `tools/balance.mjs`; тесты в
`tests/levels.test.js` (баланс гонять только для не-`null` уровней)

**Карта главы 2** (20×12, глубина 20 м; река слева, руда справа
вверху, скалы мешают прямым трассам, склад справа внизу):

```
~~..................
~~..................
~~...........ooo....
~~...........ooo....
~~...........ooo....
~~......##..........
~~......##..........
~~..................
~~..................
~~..................
~~...........###.S..
~~..................
```

```js
{ id:'ch2', index:2, title:'Вода и шестерни', subtitle:'Передачи и потери',
  intro:'Шахта выросла. Река крутит колесо медленно, но очень сильно, а буру нужна скорость. Добудь руду, перекуй её в детали и довези до склада. Каждый метр вала и каждая шестерня немного теряют.',
  oreDepth:20,
  palette:['shaft','gearbox','bevel','tee','waterwheel','drill','belt','beltdrive','press'],
  formulasAtStart:['gear_ratio','gear_torque','efficiency_chain'],
  goal:{ item:'parts', rate:4/60, hold:10, text:'На склад ≥ 4 детали/мин' },
  solution:[…], naive:[…], next:'ch3' }
```

Ориентиры из перебора (PHYSICS §9): без редукторов ≈ 1,3 дет/мин;
лучшее ≈ 6,7 при повышении ×8 к буру, ×4 к молоту, ×2 к приводам лент.

- [ ] Шаг 1. `tools/balance.mjs <levelId>`: берёт `solution`, перебирает
  `z1, z2 ∈ {10,20,40,80}` для каждого редуктора эталона (до 4
  редукторов), гоняет `solve`, печатает лучший результат по цели,
  отношение `goal.rate / лучшее` и результат `naive`.
- [ ] Шаг 2. Собрать эталон главы 2 на этой карте: одно колесо,
  магистраль вала, тройник на ветку к молоту, бур на руде, лента от
  бура к молоту (молот принимает руду сбоку!), лента от молота к
  складу, у каждой ленты привод с питанием. Подобрать z₁:z₂.
- [ ] Шаг 3. `node tools/balance.mjs ch2`: цель 4 дет/мин должна быть
  60–85 % лучшего. Если нет — сначала поправить раскладку эталона, и
  только если не помогает — цель (и записать новое число в отчёт и в
  GDD §5 — разрешённая правка чужого файла, коммит `[contract]`).
- [ ] Шаг 4. `naive` = эталон со всеми редукторами 20:20 → цель не
  проходит.
- [ ] Шаг 5. Тесты баланса ch2 по образцу ch1 (12 с игрового времени;
  эталон — `done`, наивное — нет; эталон из палитры и на допустимом
  рельефе).
- [ ] Шаг 6. Тесты ✓, коммит `[TZ-B3] T4: глава 2`, `git pull --rebase && git push`.
- [ ] Шаг 7. Проверка человеком: `?level=ch2`, собрать завод руками по
  эталону, цель засчитывается, формулы открываются по ходу.

## Отчёт агента

_(заполняется агентом; приложи вывод `node tools/balance.mjs ch1` и `ch2`)_
