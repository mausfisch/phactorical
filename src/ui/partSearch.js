import { COMPONENTS } from '../components.js';
import { LANGUAGES, tr } from '../i18n.js';

const normalize = (value) => value.trim().toLowerCase().replaceAll('ё', 'е');

/** Совпадение по имени на любом языке или по идентификатору компонента. */
export function matchesPart(type, query) {
  const name = COMPONENTS[type]?.name;
  if (!name) return false;
  const q = normalize(query);
  return type.includes(q) || LANGUAGES.some(([language]) => normalize(tr(name, language)).includes(q));
}
