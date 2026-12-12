// Финал «Космодром» (TZ-B5): план полёта — чистая логика.
import { test, eq, ok, close } from './lib.js';
import { flightPlan, rocketState, LOSSES, FLIGHT_TIME } from '../src/scenes/rocketScene.js';

test('ракета: план полёта — две ступени выходят на орбиту, сегменты ∝ Δv, 0,7 от 8 с', () => {
  eq(LOSSES, 1500);
  eq(FLIGHT_TIME, 8);
  const good = flightPlan([{ engine: 'kerolox', fuel: 150 }, { engine: 'kerolox', fuel: 20 }]);
  ok(good.ok);
  eq(good.reason, null);
  eq(good.segments.length, 2);
  close(good.segments[1].t1, 5.6);
  close(good.vMax, 10973.07 - 1500, 1e-3);
  const s0 = good.segments[0];
  close((s0.t1 - s0.t0) / 5.6, s0.dv / good.dv);
});

test('ракета: одна ступень — не хватает Δv; тяжёлая — масса', () => {
  const one = flightPlan([{ engine: 'hydrolox', fuel: 200 }]);
  ok(!one.ok);
  eq(one.reason, 'dv');
  const fat = flightPlan([{ engine: 'kerolox', fuel: 200 }, { engine: 'kerolox', fuel: 200 }]);
  eq(fat.reason, 'mass');
  ok(!fat.ok);
});

test('ракета: положение по времени — растёт, орбита или падение, к 8 с на земле', () => {
  const good = flightPlan([{ engine: 'kerolox', fuel: 150 }, { engine: 'kerolox', fuel: 20 }]);
  const one = flightPlan([{ engine: 'hydrolox', fuel: 200 }]);
  eq(rocketState(good, 0).alt, 0);
  ok(rocketState(good, 2).alt > rocketState(good, 1).alt);
  eq(rocketState(good, 1).phase, 'burn');
  eq(rocketState(good, 1).stage, 0);
  eq(rocketState(good, 5).stage, 1);
  eq(rocketState(good, 7.9).phase, 'orbit');
  eq(rocketState(good, 7.9).v, 7900);
  eq(rocketState(one, 7.9).phase, 'fall');
  close(rocketState(one, 8).alt, 0, 1e-6);
  const t = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((x) => rocketState(one, x).alt);
  ok(t.every((a) => a >= 0 && a <= 1), JSON.stringify(t));
  eq(rocketState(one, 5.8).phase, 'coast');
});

test('ракета: граница Δv — успех при ≥ 9 400, детерминизм', () => {
  const edge = flightPlan([{ engine: 'kerolox', fuel: 150 }, { engine: 'kerolox', fuel: 20 }]);
  ok((edge.dv >= 9400) === edge.ok);
  eq(JSON.stringify(rocketState(edge, 3.3)), JSON.stringify(rocketState(edge, 3.3)));
});

import { createState } from '../src/state.js';
import * as scene from '../src/scenes/rocketScene.js';

const fly = (s, secs) => { for (let i = 0; i < secs * 10; i++) { scene.update(s, 0.1); } };

test('сцена ракеты: тяжёлая не стартует; одна ступень падает и открывает «Ступени»; повторный вход — чисто', () => {
  const s = createState();
  scene.enter(s);
  ok(s.unlockedFormulas.has('tsiolkovsky'));
  const S = scene._sceneState();
  S.stages = [{ engine: 'kerolox', fuel: 200 }, { engine: 'kerolox', fuel: 200 }];
  scene.launch(s);
  eq(S.flight, null);
  S.stages = [{ engine: 'kerolox', fuel: 100 }];
  scene.launch(s);
  ok(s.events.some((e) => e.type === 'rocket_launch'));
  fly(s, 8.5);
  ok(S.flight.done);
  ok(s.events.some((e) => e.type === 'crash'));
  ok(s.unlockedFormulas.has('staging'));
  scene.exit(s);
  scene.enter(s);
  eq(scene._sceneState().flight, null);
  eq(scene._sceneState().stages, [{ engine: 'kerolox', fuel: 100 }]);
});

test('сцена ракеты: две ступени — отделение, орбита, глава отмечена пройденной', () => {
  const s = createState();
  scene.enter(s);
  const S = scene._sceneState();
  S.stages = [{ engine: 'kerolox', fuel: 150 }, { engine: 'kerolox', fuel: 20 }];
  scene.launch(s);
  fly(s, 8.5);
  ok(s.events.some((e) => e.type === 'stage_sep' && e.stage === 0));
  ok(s.events.some((e) => e.type === 'orbit'));
  ok(s.progress.completed.includes('rocket'));
  scene.exit(s);
});
