import { CAMPAIGN_HELP } from '../levels/campaignHelp.js';

/** Добавить подсказки к цели уровня, если есть что диагностировать. */
export function appendCampaignHelp(root, state) {
  const help = CAMPAIGN_HELP[state.level.id];
  if (!help) return;
  const wrap = document.createElement('details');
  wrap.className = 'jam-hints';
  const summary = document.createElement('summary');
  summary.textContent = 'Помощь инженеру';
  wrap.append(summary);
  const list = document.createElement('ol');
  for (const hint of help.hints) {
    const li = document.createElement('li');
    li.textContent = hint;
    list.append(li);
  }
  wrap.append(list);
  const actions = document.createElement('div');
  actions.className = 'jam-hint-actions';
  const message = document.createElement('p');
  message.className = 'jam-hint-message';
  message.setAttribute('role', 'status');
  for (const { type, label } of help.inspect) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lab-btn';
    button.textContent = label;
    button.addEventListener('click', () => {
      const { tiles, w } = state.grid;
      const index = tiles.findIndex((tile) => tile?.type === type);
      if (index < 0) {
        message.textContent = 'Сначала поставь эту деталь на поле.';
        return;
      }
      state.tool = null;
      state.physicsView = true;
      state.selected = { x: index % w, y: Math.floor(index / w) };
      state.camera.x = state.selected.x + 0.5;
      state.camera.y = state.selected.y + 0.5;
      state.camera.vx = 0;
      state.camera.vy = 0;
      state.events.push({ type: 'selected', ...state.selected });
      message.textContent = '';
    });
    actions.append(button);
  }
  const legend = document.createElement('p');
  legend.className = 'jam-hint-legend';
  legend.textContent = 'Круг — вал, квадрат — груз. Контур с крестом — свободный порт.';
  wrap.append(actions, legend, message);
  root.append(wrap);
}
