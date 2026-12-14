// Окно настроек (TZ-A14 T5): открывается из меню ☰. Сохраняется через save.js (progress.settings).
// Громкость по шинам (интерфейс / машины) — TZ-A21; здесь общая громкость.
import { LANGUAGES, supportedLang } from '../i18n.js';
import { saveSandbox } from '../sandboxSave.js';
import { saveProgress } from '../save.js';
import { setVolume } from '../audio/audio.js';

let root = null;
let builtOpen = false;

/** Значения по умолчанию; поверх — сохранённое игроком. */
export function applySettings(state, saved = {}) {
  const s = state.settings;
  if (s.hints === undefined) s.hints = true;
  if (s.minimap === undefined) s.minimap = true;
  if (s.uiScale === undefined) s.uiScale = 1;
  Object.assign(s, saved);
  if (s.quality === 'auto') delete s.quality;
}

function persist(state) {
  const s = state.settings;
  state.progress = state.progress || { completed: [] };
  state.progress.volume = s.volume;
  state.progress.settings = { hints: s.hints, minimap: s.minimap, uiScale: s.uiScale, quality: s.quality || 'auto', music: s.music ?? 0.7, lang: s.lang || 'ru' };
  saveProgress(state.progress);
}

/** Сменить язык из любого места (меню): сохранить и перезапустить страницу. */
export function switchLang(state, l) {
  if (!supportedLang(l) || l === state.settings.lang) return;
  saveSandbox(state);
  state.settings.lang = l;
  persist(state);
  const url = new URL(location.href);
  if (url.searchParams.has('lang') || (state.scene === 'level' && state.level?.sandbox)) {
    url.searchParams.set('lang', l);
    if (state.scene === 'level' && state.level?.sandbox) {
      url.searchParams.set('level', state.level.id);
      if (state.level.seed != null) url.searchParams.set('seed', state.level.seed);
      else url.searchParams.delete('seed');
    }
    location.assign(url);
  } else {
    location.reload();
  }
}

export function openSettings(state) {
  state.ui.settingsOpen = true;
}

export function initSettings(state) {
  if (typeof document === 'undefined') return;
  root = document.createElement('div');
  root.id = 'settings';
  root.className = 'settings-card';
  document.getElementById('ui').append(root);
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
}

function build(state) {
  const s = state.settings;
  root.innerHTML = '';
  const h = document.createElement('div');
  h.className = 'settings-head';
  h.innerHTML = '<h2>Настройки</h2>';
  const close = document.createElement('button');
  close.className = 'settings-close';
  close.textContent = 'Готово';
  close.addEventListener('click', () => { state.ui.settingsOpen = false; });
  h.append(close);
  root.append(h);

  const row = (label, control) => {
    const r = document.createElement('label');
    r.className = 'settings-row';
    const t = document.createElement('span');
    t.textContent = label;
    r.append(t, control);
    root.append(r);
  };
  const changed = () => { persist(state); state.events.push({ type: 'ui_click' }); };

  const vol = document.createElement('input');
  vol.type = 'range';
  vol.min = '0';
  vol.max = '1';
  vol.step = '0.05';
  vol.value = String(s.volume ?? 0.8);
  vol.addEventListener('input', () => { s.volume = Number(vol.value); setVolume(s.volume); });
  vol.addEventListener('change', changed);
  row('Громкость', vol);
  const mus = document.createElement('input');
  mus.type = 'range';
  mus.min = '0';
  mus.max = '1';
  mus.step = '0.05';
  mus.value = String(s.music ?? 0.7);
  mus.addEventListener('input', () => { s.music = Number(mus.value); });
  mus.addEventListener('change', changed);
  row('Музыка', mus);

  const toggle = (key) => {
    const b = document.createElement('input');
    b.type = 'checkbox';
    b.className = 'switch';
    b.checked = !!s[key];
    b.addEventListener('change', () => { s[key] = b.checked; changed(); });
    return b;
  };
  row('Подсказки обучения в углу', toggle('hints'));
  row('Миникарта', toggle('minimap'));

  const seg = (opts, cur, set, raw = false) => {
    const g = document.createElement('div');
    g.className = 'settings-seg';
    for (const [v, label] of opts) {
      const b = document.createElement('button');
      b.textContent = label;
      if (raw) b.setAttribute('translate', 'no');
      b.classList.toggle('on', v === cur);
      b.addEventListener('click', (e) => {
        e.preventDefault();
        set(v);
        for (const x of g.children) x.classList.toggle('on', x === b);
        changed();
      });
      g.append(b);
    }
    return g;
  };
  row('Язык', seg(LANGUAGES, s.lang || 'ru', (v) => switchLang(state, v), true));
  row('Размер интерфейса', seg([[0.9, '90 %'], [1, '100 %'], [1.15, '115 %']], s.uiScale, (v) => { s.uiScale = v; }));
  row('Графика', seg([['auto', 'Авто'], ['high', 'Высокая'], ['medium', 'Средняя'], ['low', 'Низкая']], s.quality || 'auto', (v) => {
    if (v === 'auto') delete s.quality;
    else s.quality = v;
  }));
}

let lastScale = null;

export function updateSettings(state) {
  if (!root) return;
  const scale = state.settings.uiScale || 1;
  if (scale !== lastScale) {
    lastScale = scale;
    document.documentElement.style.setProperty('--ui-scale', String(scale));
  }
  const open = !!state.ui.settingsOpen;
  if (open && !builtOpen) build(state);
  builtOpen = open;
  root.classList.toggle('open', open);
}
