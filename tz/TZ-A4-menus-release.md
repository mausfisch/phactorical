# TZ-A4 — Меню, окна глав, сохранение, сборка для itch.io

> **Паспорт**
> Полоса: A · Приоритет: P0 · Зависит от: A2 · Отметка: в `tz/QUEUE.md`
> Владеет файлами: строка A4 в `docs/ARCHITECTURE.md` §3
> Как взять и сдать: `tz/QUEUE.md` §«Как взять ТЗ»
>
> **Важно (обновлено 12.12):** Учти изменения после написания этого ТЗ. Окна и меню верстай по `docs/DESIGN.md` (и §5 «Оп-арт», если A7 готово). В меню нужен пункт «Песочница» (`?level=sandbox`, A8), открыт после главы 1. Чертежи хранит A8 под своим ключом `phactorical.blueprints` — в `save.js` их не трогай. `tools/build.sh` должен класть в zip `css/fonts/`.

> **Агенту:** прочитай `AGENTS.md`, `docs/GDD.md` (§4–5, §8),
> `docs/ARCHITECTURE.md` (§3, §9–11). Выполняй задачи по порядку,
> отмечая `[x]`. Нужны TZ-00, TZ-A1 (`drawIcon`); уровни B3 желательны,
> но не обязательны — работай с тем, что есть в `LEVELS`.

**Цель:** у игры есть титульный экран, выбор глав с замками, карточка
перед главой и окно победы после, финальные титры, сохранение прогресса
и архив, который загружается на itch.io и сразу работает.

**Архитектура:** `menuScene` — сцена с HTML в `#menu` и анимированным
фоном на канвасе; `modals.js` — окна в `#modals`, которые зовёт
`levelScene` и `rocketScene`; `save.js` — обёртка над `localStorage`
с защитой от ошибок; `tools/build.sh` — zip без тестов.

**Стек:** DOM, Canvas 2D, bash + zip.

**Спецификация:** ARCHITECTURE §9–11; GDD §5.

**Время:** ~2–3 часа. **Владелец:** человек A.

## Глобальные ограничения

- Ключ хранилища: `phactorical.progress`, значение
  `{"completed":["ch1",…],"volume":0.8}`.
- Любой доступ к `localStorage` — в `try/catch` (itch.io в iframe,
  приватный режим): при ошибке игра работает без сохранения.
- Порядок прохождения: `LEVELS` по `index`, затем `'rocket'`.
  Глава открыта, если пройдена предыдущая. `?unlockall=1` в адресе
  открывает всё (для тестов на джеме).
- `?level=ch2` (или `rocket`) — сразу в нужную сцену, минуя меню.
- В архиве только относительные пути.

## Что проверить особо (Review Focus)

1. Повреждённый JSON в `phactorical.progress` → чистый прогресс, без ошибки.
2. `localStorage` бросает исключение → меню работает, ничего не
   сохраняется.
3. Окно победы показано, игрок выбрал «Остаться» → уровень играется
   дальше, повторный `level_complete` не открывает окно второй раз.
4. `LEVELS` содержит `null` (ch3 ещё заглушка) → карточка главы
   показывается как «скоро», игра не падает.
5. Запуск из распакованного zip через `python -m http.server` в
   другой папке → всё грузится (нет путей от корня `/src/...`).

---

### Задача 1: сохранение

**Файлы:** изменить `src/save.js`; тест `tests/save.test.js`

**Интерфейсы:**
- Даёт: `loadProgress(storage = globalThis.localStorage) → {completed, volume}`,
  `saveProgress(progress, storage = …)`,
  `markCompleted(state, levelId, storage = …)` — добавляет без
  повторов, сохраняет, `state.progress` обновлён,
  `isUnlocked(progress, levelId, order) → boolean`.

- [ ] Шаг 1. Тесты (фейковое хранилище `{data:{}, getItem(k){…}, setItem(k,v){…}}`):

```js
eq(loadProgress(fake()), {completed:[], volume:0.8});
const f = fake(); f.setItem('phactorical.progress','{bad json'); eq(loadProgress(f).completed, []);
const thrower = {getItem(){throw new Error('x')}, setItem(){throw new Error('x')}};
eq(loadProgress(thrower).completed, []); saveProgress({completed:['ch1']}, thrower); // не бросает
const s = {progress:{completed:[], volume:0.8}}; const g = fake();
markCompleted(s,'ch1',g); markCompleted(s,'ch1',g); eq(s.progress.completed, ['ch1']);
eq(JSON.parse(g.getItem('phactorical.progress')).completed, ['ch1']);
const order = ['ch1','ch2','ch3','rocket'];
ok(isUnlocked({completed:[]}, 'ch1', order)); ok(!isUnlocked({completed:[]}, 'ch2', order));
ok(isUnlocked({completed:['ch1','ch2']}, 'ch3', order));
```

- [ ] Шаг 2. Падают → реализовать → проходят.
- [ ] Шаг 3. Коммит `[TZ-A4] T1: сохранение`.

### Задача 2: титульный экран и выбор глав

**Файлы:** изменить `src/scenes/menuScene.js`, `css/menu.css`

- [ ] Шаг 1. Фон (в `draw`): серый `#2b2d31`, несколько белых
  контурных шестерён разного размера медленно вращаются в зацеплении
  (скорости по z₁/z₂ — пусть и меню «по физике»), внизу тонкая
  дуга планеты и точка спутника на орбите.
- [ ] Шаг 2. HTML в `#menu`: заголовок «Phactorical», подзаголовок
  «от рычага до орбиты», кнопки «Играть» (первая непройденная
  глава), «Главы», «Об игре», ползунок громкости (сохраняется).
- [ ] Шаг 3. «Главы»: 4 карточки — по одной на уровень из `LEVELS`
  (номер, название, подзаголовок, ✓ если пройдена, 🔒 если закрыта,
  «скоро» если `null`) и «Финал · Космодром». Клик по открытой →
  `setScene(state,'level',id)` или `'rocket'`.
- [ ] Шаг 4. «Об игре»: 3–4 строки о том, как игра попадает в обе
  темы джема (из GDD §2), управление (таблица GDD §6), авторы
  «Команда: ____» (заполнят люди).
- [ ] Шаг 5. `exit` прячет `#menu`; при входе в сцену `menu` скрыть
  `#hud #goals #inspector #palette`.
- [ ] Шаг 6. Обработка `?level=` и `?unlockall=1`.
- [ ] Шаг 7. Проверка человеком: меню открывается, вторая глава
  закрыта, с `?unlockall=1` открыта; громкость переживает перезагрузку.
- [ ] Шаг 8. Коммит `[TZ-A4] T2: меню`.

### Задача 3: окна главы, победы и титры

**Файлы:** изменить `src/ui/modals.js`, `css/menu.css`

**Интерфейсы:**
- Потребляет: `COMPONENTS`, `drawIcon` (A1), `formulaById` (B3).
- Даёт: `showIntro(level, onStart)`, `showWin(level, stats, onNext, onStay)`,
  `showEnding(onMenu)`, `hideAll()`.
  `stats = { achieved: строка, time: секунды, formulas: число }`
  (собирает `levelScene`, ARCHITECTURE §9).

- [ ] Шаг 1. `showIntro`: затемнение + карточка 520 px: «Глава N»,
  название, подзаголовок, `intro`, рамка с целью, «Новое:» — значки и
  имена компонентов этой главы из `level.palette`, «Формулы:» —
  заголовки `formulasAtStart`. Кнопка «Начать» (и Enter).
- [ ] Шаг 2. `showWin`: «Глава пройдена!», достигнуто, время мм:сс,
  открыто формул; «Дальше» и «Остаться на уровне».
- [ ] Шаг 3. `showEnding`: «Ты прошёл путь от рычага до орбиты»,
  список всех открытых формул (заголовок + формула), авторы,
  «В меню».
- [ ] Шаг 4. Появление — плавное (opacity + translateY, 200 мс).
- [ ] Шаг 5. Коммит `[TZ-A4] T3: окна`.

### Задача 4: сборка и страница джема

**Файлы:** создать `tools/build.sh`, `docs/ITCH_PAGE.md`

- [ ] Шаг 1. `tools/build.sh`: `node tests/run.js` (стоп при провале) →
  проверка `grep -rn "from '/" src` и `src="/` в `index.html` (стоп,
  если нашлось) → `dist/phactorical.zip` с `index.html`, `css/`, `src/`
  (без `tests/`, `docs/`, `tz/`).
- [ ] Шаг 2. `docs/ITCH_PAGE.md`: название, описание в 3 предложения
  (обе темы джема), управление, авторы, настройки itch: Kind of
  project — HTML; «This file will be played in the browser»; Viewport
  1280×720; включить «Fullscreen button»; выключить «Mobile friendly».
- [ ] Шаг 3. Проверка человеком: `bash tools/build.sh`, распаковать
  zip во временную папку, `python -m http.server` там → игра работает.
- [ ] Шаг 4. Коммит `[TZ-A4] T4: сборка`, `git pull --rebase && git push`.

## Отчёт агента

_(заполняется агентом)_
