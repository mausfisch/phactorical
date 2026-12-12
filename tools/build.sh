#!/usr/bin/env bash
# Сборка для itch.io (TZ-A4 T4): тесты → проверка путей → dist/phactorical.zip.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "› тесты"
node tests/run.js > /tmp/phactorical-tests.log 2>&1 || { tail -20 /tmp/phactorical-tests.log; echo "✗ тесты не прошли — сборка остановлена"; exit 1; }
tail -1 /tmp/phactorical-tests.log

echo "› пути от корня (на itch.io игра лежит в подпапке)"
if grep -rn "from '/" src || grep -n 'src="/' index.html || grep -n 'href="/' index.html; then
  echo "✗ найдены абсолютные пути — замените на относительные"; exit 1
fi

echo "› архив"
rm -rf dist && mkdir -p dist
zip -qr dist/phactorical.zip index.html css src -x '*.DS_Store'
ls -l dist/phactorical.zip
echo "✓ готово: dist/phactorical.zip — загрузите на itch.io как HTML-игру"
