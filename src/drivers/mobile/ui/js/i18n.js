// The page's text in English or Spanish (milestone 10, DM-019): every string the page
// shows comes from a catalog in ../i18n/, in the desktop's shape (ui/src/i18n on main):
// flat keys grouped by area (`ticket.allow.1h`), `{name}` parameters, and plural forms
// as `key.one` / `key.other`, chosen by the `count` parameter with Intl.PluralRules. A
// key missing from Spanish reads the English one; one missing from English shows the
// key itself (scripts/mobile/i18n-check.mjs keeps the catalogs in step).
//
// A value is plain text. For markup, `th()` escapes the text, turns a line break into
// <br> and puts each parameter in as the html`` fragment or escaped text it was given.

import { html } from './dom.js';

export const LANGUAGES = ['en', 'es'];

const catalogs = { en: {}, es: {} };
let current = 'en';

/** The app language a language tag stands for, by the desktop's rule
 * (`domain.language_of_locale`): its primary subtag when there is a catalog for it
 * ("es-MX", "es_419", "ES" → "es"), English for any other one and for nothing. */
export function languageOf(tag) {
  const primary = String(tag ?? '').toLowerCase().match(/^[a-z]*/)[0];
  return LANGUAGES.includes(primary) ? primary : 'en';
}

/** Loads English and, if it is another one, the language to show; then shows it. */
export async function useLanguage(lang) {
  const want = LANGUAGES.includes(lang) ? lang : 'en';
  const load = async (l) => {
    const res = await fetch(new URL(`../i18n/${l}.json`, import.meta.url));
    if (!res.ok) throw new Error(`i18n: ${l}.json: ${res.status}`);
    catalogs[l] = await res.json();
  };
  await Promise.all([...new Set(['en', want])].map(load));
  current = want;
  document.documentElement.lang = current;
}

export function language() {
  return current;
}

function find(key, params) {
  const count = params?.count;
  if (typeof count === 'number') {
    for (const lang of [current, 'en']) {
      const form = catalogs[lang][`${key}.${new Intl.PluralRules(lang).select(count)}`] ?? catalogs[lang][`${key}.other`];
      if (form !== undefined) return form;
    }
  }
  return catalogs[current][key] ?? catalogs.en[key];
}

/** Whether English has `key` (plain or with plural forms). */
export function has(key) {
  return key in catalogs.en || `${key}.other` in catalogs.en;
}

/** The text of `key` in the current language, as plain text. */
export function t(key, params) {
  const text = find(key, params) ?? key;
  return params ? text.replace(/\{(\w+)\}/g, (whole, name) => (name in params ? String(params[name]) : whole)) : text;
}

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;').replaceAll('\n', '<br>');

/** The text of `key` as markup: escaped, line breaks as <br>, parameters as given
 * (an html`` fragment stays markup, anything else is escaped). */
export function th(key, params = {}) {
  const text = find(key, params) ?? key;
  const texts = [];
  const values = [];
  let last = 0;
  for (const m of text.matchAll(/\{(\w+)\}/g)) {
    if (!(m[1] in params)) continue;
    texts.push(esc(text.slice(last, m.index)));
    values.push(params[m[1]]);
    last = m.index + m[0].length;
  }
  texts.push(esc(text.slice(last)));
  return html(texts, ...values);
}
