import { en, type StringKey } from './en';
import { tr } from './tr';

const tables = { en, tr };
let lang: 'en' | 'tr' = 'en';

export function setLang(l: 'en' | 'tr'): void {
  lang = l;
  document.documentElement.lang = l;
}

export function getLang(): 'en' | 'tr' {
  return lang;
}

export function t(key: StringKey, vars?: Record<string, string | number>): string {
  let s: string = tables[lang][key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Picks the current language from a { en, tr } pair stored in data files. */
export function tl(pair: { en: string; tr: string }): string {
  return pair[lang];
}

export function formatNumber(n: number): string {
  return Math.round(n).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US');
}
