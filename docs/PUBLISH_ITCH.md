# Как выложить Phactorical на itch.io

## 1. Собрать архив

```bash
git pull
node tests/run.js        # все ✓
bash tools/build.sh      # → dist/phactorical.zip
```

Проверь архив перед загрузкой: распакуй его в пустую папку, запусти там `python -m http.server 8000`,
открой http://localhost:8000 и пройди главу 1. Если всё работает из чистой папки, на itch тоже заработает.

## 2. Создать страницу

itch.io → **Upload new project**:

| Поле | Что ставить |
|---|---|
| Title | Phactorical |
| Project URL | phactorical |
| Short description | Текст из `docs/ITCH_PAGE.md` (первый абзац) |
| Classification | Games |
| Kind of project | **HTML** |
| Release status | Released (или Prototype для джема) |
| Pricing | No payments |

## 3. Загрузить игру

- **Uploads → Upload files** → `dist/phactorical.zip`.
- Поставь галочку **This file will be played in the browser**.

## 4. Настройки встраивания (Embed options)

| Поле | Значение |
|---|---|
| Embed in page | **Click to launch in fullscreen** или Manually set size |
| Viewport dimensions | **1440 × 900** (если «Manually set size») |
| Fullscreen button | ✓ |
| Mobile friendly | ✗ (игра под мышь и клавиатуру) |
| Automatically start on page load | ✗ (звук включается после первого щелчка) |
| SharedArrayBuffer support | не нужно |

## 5. Оформление

- **Cover image** — `docs/press/cover-630x500.png` (или `cover-1260x1000.png` для чётких экранов).
- **Screenshots** — шесть файлов из `docs/press/` (`1-menu.jpg` … `6-rocket.jpg`), порядок как в `docs/ITCH_PAGE.md`.
- **Description** — весь текст из `docs/ITCH_PAGE.md`. В нём уже есть управление, команда MissMadina
  и благодарности за музыку (Pixabay) и значки (Lucide, Game-icons.net, CC BY 3.0). Благодарности не удаляй:
  лицензия значков их требует.
- **Genre** — Simulation. **Tags**: factory, physics, educational, automation, engineering, pixel-art.
- **Theme** — тёмный фон (#0c0a12), акцент коралловый (#ff7a86) или бежевый под обложку.

## 6. Перед публикацией

- **Save & view page** → открой игру на странице itch: меню, глава 1, переключение на English, звук.
- Если игра не грузится: в консоли браузера (F12) будет имя файла с ошибкой 404 —
  значит, архив собран не из корня. Пересобери через `tools/build.sh`.
- Visibility → **Public** → Save.

## 7. Джем

На странице джема → **Submit your project** → выбери Phactorical. Сценарий показа для жюри — `docs/JAM_DEMO.md`.
