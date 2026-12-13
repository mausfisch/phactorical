#!/usr/bin/env python3
"""Собирает src/ui/iconData.js из наборов иконок Iconify (только нужные значки, тело SVG).

Наборы (не кладём в проект — берём один раз):
  npm pack @iconify-json/lucide @iconify-json/game-icons && распаковать
  python3 tools/make-icons.py <папка lucide/package> <папка game-icons/package>

Лицензии: Lucide — ISC; Game-icons.net — CC BY 3.0 (авторы: Lorc, Delapouite и др.) — указаны в README и на странице itch.
Добавить значок: впиши имя в LUCIDE или GAME ниже и перезапусти.
"""
import json, sys, os

LUCIDE = '''zap zap-off rotate-cw gauge thermometer flame droplet wind x plus lock sigma maximize-2 timer hourglass
triangle-alert circle-x flag package package-x settings menu volume-2 volume-x sun activity wrench pause play fan waves
hammer cog factory truck cable arrow-right heater snowflake ban repeat clock weight percent chevron-down octagon-x
puzzle layers unplug plug-zap circle-slash rotate-ccw expand route hand arrow-up arrow-down corner-up-left corner-up-right coins info copy pencil trash-2 clipboard-paste check bar-chart-3'''.split()
GAME = '''stone-pile coal-pile hexagonal-nut metal-plate metal-disc cog wood-beam rock stone-block metal-bar wire-coil
turbine i-beam manual-water-pump anvil'''.split()

def load(p):
    return json.load(open(os.path.join(p, 'icons.json')))

def body(pack, name):
    ic = pack['icons'].get(name)
    if not ic:
        a = pack.get('aliases', {}).get(name)
        ic = a and pack['icons'][a['parent']]
    if not ic:
        raise SystemExit(f'нет значка {name}')
    w = ic.get('width', pack.get('width', 24))
    return w, ic['body']

lu, gi = load(sys.argv[1]), load(sys.argv[2])
out = ['// СГЕНЕРИРОВАНО tools/make-icons.py — не править руками.',
       '// Lucide (ISC, lucide.dev) и Game-icons.net (CC BY 3.0, game-icons.net: Lorc, Delapouite и др.).',
       'export const LUCIDE = {']
for n in LUCIDE:
    w, b = body(lu, n)
    out.append(f'  {json.dumps(n)}: {json.dumps(b)},')
out.append('};')
out.append('export const GAME = {')
for n in GAME:
    w, b = body(gi, n)
    out.append(f'  {json.dumps(n)}: {json.dumps(b)},')
out.append('};')
open(os.path.join(os.path.dirname(__file__), '..', 'src', 'ui', 'iconData.js'), 'w').write('\n'.join(out) + '\n')
print('ok', len(LUCIDE), len(GAME))
