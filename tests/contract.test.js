// Контракт имён: каждый модуль экспортирует то, что обещано в docs/ARCHITECTURE.md §10.
// Владелец — TZ-00. Если контракт законно меняется (коммит [contract]) — поправь и этот список.
import { test, ok } from './lib.js';

const CONTRACT = {
  'src/config.js': ['COLORS', 'TILE_W', 'TILE_H', 'TILE_Z'],
  'src/physics.js': ['C'],
  'src/formulas.js': ['FORMULAS', 'formulaById', 'formulasFor'],
  'src/save.js': ['loadProgress', 'saveProgress', 'markCompleted', 'isUnlocked'],
  'src/sim/sim.js': ['step', 'solve'],
  'src/sim/steam.js': ['steamSource'],
  'src/render/iso.js': ['toScreen', 'toGrid', 'toWorld'],
  'src/render/camera.js': ['panBy', 'zoomAt', 'clampCamera'],
  'src/render/renderer.js': ['initRenderer', 'draw'],
  'src/render/drawComponents.js': ['drawTile', 'drawIcon', 'getAnchors'],
  'src/render/theme.js': ['THEMES', 'getTheme', 'setTheme', 'themeVersion', 'listThemes', 'faceColors', 'materialFor'],
  'src/render/painter.js': ['makeFrame', 'visibleSides', 'normalColor', 'drawPrims', 'paintGlow'],
  'src/render/anim.js': ['ease', 'shortestAngle', 'popScale', 'advanceAnim', 'animOf', 'ghosts'],
  'src/render/lighting.js': ['initLighting', 'lightingActive', 'renderLightMap'],
  'src/render/models/index.js': ['MODELS', 'modelFor'],
  'src/render/overlay.js': ['initOverlay', 'draw'],
  'src/render/effects.js': ['update', 'draw', 'spawn'],
  'src/input/input.js': ['initInput', 'update', 'addPointerHandler'],
  'src/input/placement.js': ['canPlace', 'place', 'remove', 'rotate', 'lineCells'],
  'src/ui/ui.js': ['initUI', 'update'],
  'src/ui/panels.js': ['registerPanel'],
  'src/ui/palette.js': ['initPalette', 'updatePalette'],
  'src/ui/modals.js': ['showIntro', 'showWin', 'showEnding', 'hideAll'],
  'src/ui/pvDiagram.js': ['initPvDiagram'],
  'src/audio/audio.js': ['initAudio', 'update', 'play', 'setVolume', 'toggleMute'],
  'src/levels/levels.js': ['LEVELS', 'getLevel', 'loadLevel', 'parseMap', 'applyTiles'],
  'src/levels/progression.js': ['update', 'onLevelLoaded'],
  'src/scenes/sceneManager.js': ['registerScene', 'setScene', 'currentScene'],
  'src/scenes/levelScene.js': ['enter', 'exit', 'update', 'draw'],
  'src/scenes/menuScene.js': ['enter', 'exit', 'update', 'draw'],
  'src/scenes/rocketScene.js': ['enter', 'exit', 'update', 'draw'],
};

for (const [file, names] of Object.entries(CONTRACT)) {
  test(`контракт ${file}`, async () => {
    const mod = await import(new URL(`../${file}`, import.meta.url).href);
    for (const n of names) ok(n in mod, `${file}: нет экспорта ${n}`);
  });
}

test('контракт: файлы уровней экспортируют default', async () => {
  for (const f of ['ch1', 'ch2', 'ch3']) {
    const mod = await import(new URL(`../src/levels/${f}.js`, import.meta.url).href);
    ok('default' in mod, `${f}.js: нет default`);
  }
});
