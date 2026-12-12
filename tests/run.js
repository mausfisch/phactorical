// Запуск: node tests/run.js — находит tests/*.test.js, выполняет все тесты.
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registry } from './lib.js';

const dir = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(dir).filter((f) => f.endsWith('.test.js')).sort();

let loadFailed = 0;
for (const f of files) {
  try {
    await import(pathToFileURL(join(dir, f)).href);
  } catch (err) {
    loadFailed++;
    console.log(`✗ загрузка ${f} — ${err && err.message}`);
  }
}

let passed = 0;
let failed = 0;
for (const { name, fn } of registry) {
  try {
    await fn();
    passed++;
    console.log(`✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`✗ ${name} — ${err && err.message}`);
  }
}

failed += loadFailed;
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
