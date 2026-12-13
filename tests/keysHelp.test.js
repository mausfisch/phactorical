// TZ-A17: шпаргалка и docs/UI.md не расходятся.
import { test, ok } from './lib.js';
import { readFileSync } from 'node:fs';
import { KEYS } from '../src/ui/keysHelp.js';

test('A17: каждая клавиша шпаргалки описана в docs/UI.md', () => {
  const doc = readFileSync(new URL('../docs/UI.md', import.meta.url), 'utf8');
  for (const [, key] of KEYS) {
    const first = key.split(/ \/ |…| \+ /)[0].trim();
    ok(doc.includes(first), `нет в UI.md: ${key}`);
  }
});
