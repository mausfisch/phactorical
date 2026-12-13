// Готовые схемы — уже проверенные «наивные» раскладки. Настройка остаётся игроку.
import { applyTiles } from './levels.js';
import { getTile } from '../state.js';

export const CAMPAIGN_HELP = {
  ch1: {
    hints: [
      'Поставь подъёмник на руду рядом со складом. Его выход должен смотреть на склад, вход вала — на ворот.',
      'Если ворот встал, увеличь плечо и направь силу ближе к 90°. Потом подбери массу бадьи: слишком тяжёлая замедляет подъёмник.',
    ],
    inspect: [{ type: 'crank', label: 'Показать ворот' }],
  },
  ch2: {
    starter: { x: 8, y: 3 },
    hints: [
      'У воды много момента, а буру нужны обороты. Сравни скорость до и после редуктора и проверь, куда смотрят его порты.',
      'В готовой схеме две передачи. Сначала попробуй сделать ведущую шестерню у бура крупнее ведомой. Потом настрой ветку молота: разгон снижает доступный момент.',
    ],
    inspect: [{ type: 'gearbox', label: 'Показать редуктор' }, { type: 'drill', label: 'Показать бур' }],
  },
  ch3: {
    starter: { x: 4, y: 6 },
    hints: [
      'Котёл сначала работает на запасе пара. Прежде чем сравнивать настройки, дай машине выйти на устойчивый режим.',
      'Полный впуск тратит больше пара за цикл. Сдвинь отсечку влево на pV-диаграмме и посмотри, как меняются подача угля и выпуск деталей.',
    ],
    inspect: [{ type: 'steam', label: 'Показать паровую машину' }],
  },
  ch4: {
    hints: [
      'Турбине нужны котёл сзади, турбогенератор спереди и градирня сбоку. Уголь должен попасть на вход котла.',
      'Подведи электричество к электролизёру и подай бокситы. В инспекторе сравни мощность сети с потребностью станка.',
    ],
    inspect: [{ type: 'tpp_turbine', label: 'Показать турбину' }, { type: 'electrolyzer', label: 'Показать электролизёр' }],
  },
};

/** Установить стартовую схему на только что загруженной карте. */
export function applyCampaignStarter(state) {
  const { level } = state;
  const starter = CAMPAIGN_HELP[level.id]?.starter;
  if (!starter || !level.naive?.length || level.naive.some(({ x, y }) => getTile(state, x, y))) return false;
  applyTiles(state, level.naive);
  for (const type of new Set(level.naive.map((tile) => tile.type))) {
    const { x, y } = level.naive.find((tile) => tile.type === type);
    state.events.push({ type: 'placed', x, y, tileType: type });
  }
  state.selected = { ...starter };
  state.physicsView = true;
  return true;
}
