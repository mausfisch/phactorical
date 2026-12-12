# TZ-B1 — Библиотека физики `physics.js`

> **Паспорт**
> Полоса: B · Приоритет: P0 · Зависит от: 00 · Отметка: в `tz/QUEUE.md`
> Владеет файлами: строка B1 в `docs/ARCHITECTURE.md` §3
> Как взять и сдать: `tz/QUEUE.md` §«Как взять ТЗ»

> **Агенту:** прочитай `AGENTS.md` и **целиком** `docs/PHYSICS.md` — это
> спецификация этого ТЗ. Из `docs/ARCHITECTURE.md` нужны §3, §13, §14.
> Выполняй задачи по порядку, отмечая `[x]`. ТЗ самодостаточное —
> подходит для Codex. Можно начинать сразу после TZ-00.

**Цель:** один модуль чистых функций со всеми формулами игры и
константами, покрытый тестами с эталонными числами. Решатель (B2),
уровни (B3), паровая машина (B4), ракета (B5) и формулы в интерфейсе
(A2) берут числа только отсюда.

**Архитектура:** `src/physics.js` без импортов и без состояния:
`export const C` + именованные функции. Все аргументы и результаты в СИ,
кроме `alphaDeg` (градусы) и `pBar` (бары), как в каталоге компонентов.

**Стек:** JS ES2020, тесты `tests/physics.test.js` на `tests/lib.js`.

**Спецификация:** `docs/PHYSICS.md` §1–5, §8.

**Время:** ~1–1,5 часа. **Владелец:** человек B (агент — Codex).

## Глобальные ограничения

- Значения констант — **дословно** из PHYSICS §1 (включая таблицу пара
  и `C.ROCKET`). Объект `C` заморозить (`Object.freeze`, вложенные тоже).
- Функции не бросают на граничных входах: `ω ≤ 0`, `c` вне [0.1; 1]
  (зажать), `pBar` вне таблицы (зажать), деление на 0 → 0 или
  `Infinity` по смыслу (описано у функции).
- У каждой функции JSDoc с единицами аргументов и результата.

## Что проверить особо (Review Focus)

1. `operatingPoint` при `Mref ≥ M0` → ровно 0, при `M0 = 0` → 0, при
   отрицательном результате — 0.
2. `steamM0` при ранней отсечке и низком давлении, где W < 0 → 0, а не
   отрицательный момент.
3. `coalSpeedCap` при `coalIn = 0` → 0; при `cutoff` → 0 не делит на 0
   (зажим c ≥ 0.1).
4. `satSteam` вне таблицы — крайние значения, внутри — линейная
   интерполяция по давлению.
5. КПД модели никогда не превышает предел Карно на сетке
   p ∈ {2,4,6} × c ∈ {0.10, 0.15, …, 1.00}.

---

### Задача 1: константы и механика

**Файлы:** изменить `src/physics.js`; создать `tests/physics.test.js`

**Интерфейсы (даёт):**

```js
C                                            // константы PHYSICS §1
leverTorque(F, R, alphaRad) → Н·м            // F·R·sin α
crankSource(R, alphaDeg) → { M0, w0 }        // M0 = F_WORKER·R·sin α, w0 = V_HAND/R
sourceTorque(M0, w0, w) → Н·м                // M0·(1 − w/w0), не меньше 0
operatingPoint(M0, w0, Mref, wCap = Infinity) → рад/с   // PHYSICS §3.3
power(M, w) → Вт
maxPower(M0, w0) → Вт                        // M0·w0/4
gearRatio(z1, z2) → ω_out/ω_in               // z1/z2
gearOut(wIn, MIn, z1, z2, eta = C.ETA_GEAR) → { w, M }
reflectedTorque(Mload, k, etaPath) → Н·м     // Mload·k/etaPath
hoistTorque(m, r) → Н·м                      // m·g·r
hoistRate(m, r, w, h) → кг/с                 // m·w·r/h
drillRate(w) → кг/с                          // C_DRILL·w
beltTorque(nTiles, r = C.R_ROLLER) → Н·м     // MU·g·M_LIN·(n·TILE_M)·r
beltSpeed(w, r = C.R_ROLLER) → м/с
beltCapacity(v) → кг/с                       // LAMBDA_MAX·v
pressRate(w) → дет/с                         // w/(2π·STRIKES_PER_PART)
```

- [x] Шаг 1. Тесты:

```js
close(leverTorque(200, 0.4, Math.PI/2), 80);
close(leverTorque(200, 0.25, Math.PI/4), 35.35534);
const cs = crankSource(0.4, 90); close(cs.M0, 80); close(cs.w0, 3.75);
close(sourceTorque(80, 3.75, 1.875), 40); eq(sourceTorque(80, 3.75, 5), 0);
close(operatingPoint(80, 3.75, 58.86), 0.990938);
eq(operatingPoint(80, 3.75, 80), 0); eq(operatingPoint(80, 3.75, 100), 0); eq(operatingPoint(0, 3.75, 0), 0);
close(operatingPoint(80, 3.75, 0, 2), 2);
close(maxPower(80, 3.75), 75);
close(hoistTorque(40, 0.15), 58.86);
close(hoistRate(40, 0.15, 0.990938, 20), 0.297281);
const go = gearOut(2, 100, 20, 80, 0.95); close(go.w, 0.5); close(go.M, 380);
close(gearRatio(40, 10), 4);
close(reflectedTorque(120, 8, 0.95*0.99), 1020.7337);
close(drillRate(25), 1.0);
close(beltTorque(8), 14.1264);
close(beltSpeed(10), 1.5); close(beltCapacity(1.5), 2.25);
close(pressRate(10), 0.397887);
ok(Object.isFrozen(C)); eq(C.TILE_M, 5); eq(C.COALDOCK_RATE, 0.002);
```

- [x] Шаг 2. `node tests/run.js` → падают.
- [x] Шаг 3. Реализовать.
- [x] Шаг 4. `node tests/run.js` → ✓.
- [x] Шаг 5. Коммит `[TZ-B1] T1: механика`.

### Задача 2: пар и термодинамика

**Файлы:** изменить `src/physics.js`, `tests/physics.test.js`

**Интерфейсы (даёт):**

```js
satSteam(pBar) → { T, rho, q }               // К, кг/м³, Дж/кг; интерполяция
steamWork(pBar, cutoff) → Дж за цикл         // PHYSICS §5
steamM0(pBar, cutoff) → Н·м                  // max(0, 2W/(2π))
steamMassRate(pBar, cutoff, w) → кг/с        // (w/π)·ρ·c·V_S
coalRate(pBar, cutoff, w) → кг/с
coalSpeedCap(pBar, cutoff, coalIn) → рад/с   // ω_уголь
thermalEfficiency(pBar, cutoff) → доля       // W/(m_п·q), при W ≤ 0 → 0
carnot(Th, Tc = C.T_COLD) → доля
optimalCutoff(pBar) → доля                   // P_EXHAUST/(pBar·1e5), зажать в [0.1, 1]
pvCycle(pBar, cutoff, n = 48) → [{V, p}]     // замкнутый контур для графика, без повтора первой точки
```

`pvCycle`: точки `(0, p_к)`, `(c·V_S, p_к)`, затем `n` точек гиперболы
`p = p_к·c·V_S/V` при V от c·V_S до V_S (не включая начало), затем
`(V_S, P_EXHAUST)`, `(0, P_EXHAUST)`. Всего n + 4 точек.

- [x] Шаг 1. Тесты:

```js
const s4 = satSteam(4); close(s4.T, 416.8); close(s4.rho, 2.163); close(s4.q, 2654e3);
close(satSteam(5).T, 424.35); close(satSteam(0.5).T, 372.8); close(satSteam(20).T, 443.6);
close(steamWork(4, 1), 6000); close(steamWork(4, 0.25), 2772.589);
close(steamM0(4, 1), 1909.859); eq(steamM0(2, 0.1), 0);
close(thermalEfficiency(4, 0.25), 0.0965957);
close(carnot(416.8), 0.1050864);
close(coalRate(4, 1, 4), 0.00835333);
close(coalSpeedCap(4, 0.25, 0.002), 3.830809); close(coalSpeedCap(4, 1, 0.002), 0.957702);
eq(coalSpeedCap(4, 1, 0), 0);
close(optimalCutoff(4), 0.25); close(optimalCutoff(2), 0.5);
for (const p of [2,4,6]) for (let c = 0.1; c <= 1.0001; c += 0.05)
  ok(thermalEfficiency(p, c) < carnot(satSteam(p).T), `КПД > Карно при p=${p}, c=${c}`);
const pv = pvCycle(4, 0.25); eq(pv.length, 52); eq(pv[0], {V:0, p:4e5});
const area = Math.abs(pv.reduce((a, P, i) => { const Q = pv[(i+1) % pv.length]; return a + P.V*Q.p - Q.V*P.p; }, 0)) / 2;
close(area, steamWork(4, 0.25), 0.01);
```

- [x] Шаг 2. Падают → реализовать → ✓.
- [x] Шаг 3. Коммит `[TZ-B1] T2: пар`.

### Задача 3: ракета

**Файлы:** изменить `src/physics.js`, `tests/physics.test.js`

**Интерфейсы (даёт):**

```js
tsiolkovsky(ve, m0, m1) → м/с                // ve·ln(m0/m1); m1 ≤ 0 или m0 ≤ m1 → 0
rocketStages(stages, payloadT = C.ROCKET.PAYLOAD_T)
  // stages: [{ engine: 'solid'|'kerolox'|'hydrolox', fuel: т }], stages[0] — нижняя
  // → { stages: [{ engine, fuel, m0, m1, dv }], dv, launchMass, ok }   (массы в тоннах)
  // ok = dv ≥ DV_TARGET && launchMass ≤ LAUNCH_LIMIT_T; пустой список → dv 0, launchMass = payload, ok false
```

- [x] Шаг 1. Тесты:

```js
close(tsiolkovsky(3000, 23.2, 3.2), 5943.004); eq(tsiolkovsky(3000, 1, 0), 0);
const r2 = rocketStages([{engine:'kerolox', fuel:150}, {engine:'kerolox', fuel:20}]);
close(r2.dv, 10973.07); close(r2.launchMass, 184.5); ok(r2.ok);
close(r2.stages[1].m0, 23.2); close(r2.stages[1].m1, 3.2); close(r2.stages[1].dv, 5943.004);
const r1 = rocketStages([{engine:'hydrolox', fuel:200}]);
close(r1.dv, 9082.24); close(r1.launchMass, 226); ok(!r1.ok);
const big = rocketStages([{engine:'kerolox', fuel:200}, {engine:'kerolox', fuel:200}]);
ok(big.launchMass > 300 && !big.ok);
eq(rocketStages([]).ok, false);
```

- [x] Шаг 2. Падают → реализовать → ✓.
- [x] Шаг 3. Коммит `[TZ-B1] T3: ракета`, `git pull --rebase && git push`.

## Отчёт агента

**Сделано (все 3 задачи).** `src/physics.js`: замороженный объект `C` со всеми
константами PHYSICS §1 (включая таблицу пара и `C.ROCKET`), механика, пар и
термодинамика, ракета. Все эталонные числа из ТЗ проходят: `node tests/run.js`
→ 102 passed.

**Отклонения от ТЗ:**
- Двигатели ракеты в `C.ROCKET.ENGINES` хранятся как `{ name, ve, s, mEngine }`
  (масса двигателя в тоннах).
- Отсечка вне [0.1; 1] (и нечисловая) зажимается во всех функциях пара —
  добавлен тест на `cutoff = 0`.
- Дополнительные проверки: `power`, `tsiolkovsky` при m0 ≤ m1, пустая ракета
  (`dv = 0`, стартовая масса = нагрузке).
