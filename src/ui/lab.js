// Панель опыта: прогноз → настройка → сравнение с исходным режимом.
import { fmt } from '../fmt.js';
import { changeLabValue, labReading, labValue, LAB_LEVELS } from '../levels/labs.js';
import { setScene } from '../scenes/sceneManager.js';

const POWER = [
  ['От источника', 'input', 'Вт'],
  ['На нагрузку', 'useful', 'Вт'],
  ['Потери передачи', 'losses', 'Вт'],
];

function element(tag, cls, content) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (content != null) el.textContent = content;
  return el;
}

function button(label, action, primary = false) {
  const el = element('button', primary ? 'lab-btn primary' : 'lab-btn', label);
  el.type = 'button';
  el.addEventListener('click', action);
  return el;
}

function readings(rows, initial, { power = false, compare = false } = {}) {
  const container = element('section', 'lab-readings');
  const title = power ? 'Баланс мощности' : 'Показания после разгона';
  container.append(element('h3', null, title));
  const table = element('table', 'lab-table');
  table.setAttribute('aria-label', title);
  const head = table.createTHead().insertRow();
  const heading = (text) => {
    const cell = element('th', null, text);
    cell.scope = 'col';
    head.append(cell);
  };
  heading('Величина');
  heading(compare ? 'До' : 'Значение');
  if (compare) heading('После');
  const body = table.createTBody();
  const cells = rows.map(([name, id, unit]) => {
    const row = body.insertRow();
    const label = element('th', null, name);
    label.scope = 'row';
    row.append(label);
    const before = row.insertCell();
    before.textContent = fmt(initial[id], unit);
    return [id, unit, compare ? row.insertCell() : before];
  });
  container.append(table);
  return {
    container,
    update(result) {
      for (const [id, unit, cell] of cells) cell.textContent = fmt(result[id], unit);
    },
  };
}

function controlFor(spec, start, onInput) {
  const wrap = element('label', 'lab-control');
  const label = element('span', 'lab-control-title', spec.label);
  wrap.append(label);
  const input = element(spec.values ? 'select' : 'input');
  input.setAttribute('aria-label', spec.label);
  if (spec.values) {
    for (const v of spec.values) {
      const option = element('option', null, v);
      option.value = v;
      input.append(option);
    }
  } else {
    input.type = 'range';
    input.min = spec.min;
    input.max = spec.max;
    input.step = spec.step;
    const output = element('output', null, fmt(start, spec.unit));
    label.append(output);
    input.addEventListener('input', () => { output.value = fmt(Number(input.value), spec.unit); });
  }
  input.value = start;
  input.addEventListener(spec.values ? 'change' : 'input', () => onInput(Number(input.value)));
  wrap.append(input);
  return wrap;
}

/** Открыть отдельный учебный стенд на сцене уровня. */
export function enterLab(state) {
  const lab = state.level.lab;
  state.ui.labPhysicsView = state.physicsView;
  state.selected = { x: lab.instrument[0], y: lab.instrument[1] };
  state.physicsView = true;
  if (typeof document === 'undefined') return;
  document.documentElement.classList.add('lab-active');
  const root = document.getElementById('lab');
  const shell = element('section', 'lab-panel');
  shell.setAttribute('aria-labelledby', 'lab-title');
  const header = element('header', 'lab-header');
  const heading = element('h1', null, state.level.title);
  heading.id = 'lab-title';
  header.append(
    element('p', 'lab-kicker', `Физическая лаборатория · ${lab.number} из ${LAB_LEVELS.length}`),
    heading,
    element('p', 'lab-objective', lab.objective),
  );
  const content = element('div', 'lab-content');
  shell.append(header, content);
  root.replaceChildren(shell);
  let trial = 0;
  let score = 0;

  function title(text) {
    const h = element('h2', null, text);
    h.tabIndex = -1;
    content.replaceChildren(h);
    shell.scrollTop = 0;
    return h;
  }

  function predict() {
    const step = lab.steps[trial];
    const initial = labReading(state);
    const h = title(trial ? 'Примени закономерность' : 'Сделай прогноз');
    const opts = element('div', 'lab-choices');
    step.choices.forEach((choice, index) => {
      opts.append(button(choice, () => {
        if (index === step.correct) score++;
        experiment(step, initial, index);
      }));
    });
    content.append(element('p', 'lab-prompt', step.question), opts, readings(lab.metrics, initial).container);
    h.focus({ preventScroll: true });
  }

  function experiment(step, initial, guess) {
    const h = title('Проверь на стенде');
    const comparison = readings(lab.metrics, initial, { compare: true });
    const budget = readings(POWER, initial, { power: true });
    const { control } = step;
    const record = button('Снять показания', () => report(step, initial, guess), true);
    const regulator = controlFor(control, labValue(state, control), (value) => {
      if (!changeLabValue(state, control, value)) return;
      const sample = labReading(state);
      comparison.update(sample);
      budget.update(sample);
      record.disabled = value !== control.target;
    });
    state.selected = { x: control.x, y: control.y };
    record.disabled = labValue(state, control) !== control.target;
    comparison.update(initial);
    content.append(
      element('p', 'lab-prompt', step.instruction),
      regulator,
      comparison.container,
      budget.container,
      record,
    );
    h.focus({ preventScroll: true });
  }

  function report(step, initial, guess) {
    const sample = labReading(state);
    const h = title(guess === step.correct ? 'Прогноз подтвердился' : 'Опыт показал другой результат');
    const comparison = readings(lab.metrics, initial, { compare: true });
    comparison.update(sample);
    const lastTrial = trial === lab.steps.length - 1;
    content.append(element('p', 'lab-prompt', step.explanation), comparison.container);
    if (!lastTrial) {
      content.append(button('Следующая задача', () => {
        trial++;
        predict();
      }, true));
    } else {
      const actions = element('div', 'lab-actions');
      content.append(element('p', 'lab-score', `Проверено прогнозов: ${lab.steps.length}. Совпало: ${score}.`), actions);
      if (lab.next) actions.append(button('К редуктору', () => setScene(state, 'level', lab.next), true));
      else actions.append(button('К космодрому', () => setScene(state, 'rocket', { demo: true }), true));
      actions.append(button('Повторить стенд', () => setScene(state, 'level', state.level.id)));
    }
    h.focus({ preventScroll: true });
  }

  predict();
}

/** Убрать стенд при выходе из уровня. */
export function exitLab(state) {
  state.physicsView = state.ui.labPhysicsView;
  if (typeof document === 'undefined') return;
  document.getElementById('lab')?.replaceChildren();
  document.documentElement.classList.remove('lab-active');
}
