// The page's catalogs, checked without a browser (milestone 10).
//
//   node scripts/mobile/i18n-check.mjs      # exit 0 when every check passes
//
// - en.json and es.json have the same keys, and each value the same {parameters};
//   a plural key has its `.other` form.
// - Every key the page names exists: the literal ones (`t('…')`, `th('…')`) and the
//   families it builds from the contract (durations, the hero's states, the core's
//   error codes).
// - No key in the catalog is left unused.
// - The views hold no English text of their own between tags (a heuristic: a capital
//   letter and lower case, names aside), the mistake a catalog cannot catch by itself.

import { readFileSync, readdirSync } from 'node:fs';

const ui = new URL('../../src/drivers/mobile/ui/', import.meta.url);
const read = (p) => readFileSync(new URL(p, ui), 'utf8');
const en = JSON.parse(read('i18n/en.json'));
const es = JSON.parse(read('i18n/es.json'));
let failures = 0;
const check = (ok, what, detail = '') => {
  console.log(`  ${ok ? '✓' : '✗'} ${what}${!ok && detail ? `  [${detail}]` : ''}`);
  if (!ok) failures++;
};

// Same keys, same parameters.
const only = (a, b) => Object.keys(a).filter((k) => !(k in b));
check(!only(en, es).length, 'every English key is in es.json', only(en, es).join(', '));
check(!only(es, en).length, 'every Spanish key is in en.json', only(es, en).join(', '));
const params = (v) => [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const differ = Object.keys(en).filter((k) => k in es && params(en[k]) !== params(es[k]));
check(!differ.length, 'each value has the same {parameters} in both', differ.join(', '));
const plurals = [...new Set(Object.keys(en).filter((k) => /\.(one|other)$/.test(k)).map((k) => k.replace(/\.(one|other)$/, '')))];
const noOther = plurals.filter((k) => !(`${k}.other` in en));
check(!noOther.length, 'each plural key has its .other form', noOther.join(', '));

// The keys the page names.
const files = ['js', 'js/views', 'js/backend'].flatMap((d) =>
  readdirSync(new URL(d, ui)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
const sources = Object.fromEntries(files.map((f) => [f, read(f)]));
const all = Object.values(sources).join('\n');
// A key is named as a quoted literal: `t('a.b')`, or `t(root ? 'a.b' : 'a.c')`.
const used = new Set([...all.matchAll(/'([a-z_]+(?:\.[\w]+)+)'/g)].map((m) => m[1]).filter((k) => /^(app|ago|dock|home|grant|grantv|tail|root|duration|ticket|result|error|pair|expired|log|live|settings)\./.test(k)));
for (const m of all.matchAll(/label: '([\w.]+)'/g)) used.add(m[1]);  // contract.js's DURATIONS
const contract = read('js/backend/contract.js');
const ids = (kind) => [...contract.slice(contract.indexOf(`${kind}: [`)).split(']')[0].matchAll(/id: '(\w+)'/g)].map((m) => m[1]);
for (const id of ids('normal')) used.add(`ticket.allow.${id}`).add(`result.allowed.${id}`);
for (const id of ids('root')) used.add(`ticket.root.${id}`).add(`result.root.${id}`);
for (const s of ['wait', 'work', 'idle', 'lock', 'off']) used.add(`home.hero.${s}`);
for (const s of ['idle', 'lock', 'off']) used.add(`home.hero.${s}_lede`);
// A grant's scope line (parts.js grantScope, milestone 106): `grant` or `grantv`, and the
// actions it names.
for (const pre of ['grant', 'grantv']) for (const s of ['scope', 'scope_root', 'scope_acts', 'scope_split']) used.add(`${pre}.${s}`);
for (const a of ['read', 'exec', 'write']) used.add(`grant.act.${a}`);
// The core's refusals (contract.js's AnswerResult, rpc.js) and the signer's.
const codes = contract.match(/call with one of its codes: ([^;.]*)[;.]/s)[1].replace(/\s*\*\s*/g, ' ').split(/,\s*/).map((c) => c.trim());
for (const c of [...codes, 'signer_unavailable', 'unknown']) used.add(`error.${c}`);
// Pairing (milestone 16): contract.js's PairPoll codes, and how a pairing ended.
const pairCodes = contract.match(/rejects with one of the codes: ([^;]*);/s)[1].replace(/\s*\*\s*/g, ' ').split(/,\s*/).map((c) => c.trim());
for (const c of pairCodes) used.add(`pair.err.${c}`);
for (const r of ['nomatch', 'timeout', 'phone']) used.add(`pair.ended.${r}`);
// The log (milestone 107, views/log.js): periods, durations and outcomes by their id.
for (const p of ['today', 'yesterday', '7d', 'range']) used.add(`log.period.${p}`).add(`log.empty.title.${p}`);
used.add('log.empty.title.grant');
for (const d of ['once', '15m', '1h', '4h', 'lock', '2m', '5m']) used.add(`log.dur.${d}`);
for (const o of ['allowed', 'denied', 'expired', 'failed']) used.add(`log.outcome.${o}`).add(`log.outcome_long.${o}`);
// Settings (milestone 108, views/settings.js): a machine's state by its id.
for (const s of ['wait', 'work', 'idle', 'lock', 'off']) used.add(`settings.state.${s}`);
const has = (k) => k in en || `${k}.other` in en;
const missing = [...used].filter((k) => !has(k));
check(!missing.length, `every key the page names is in the catalog (${used.size})`, missing.join(', '));
const base = (k) => k.replace(/\.(one|other)$/, '');
const unused = Object.keys(en).filter((k) => !used.has(base(k)) && !used.has(k));
check(!unused.length, 'no key in the catalog is unused', unused.join(', '));

// English left in the views' markup.
const stray = [];
for (const [f, src] of Object.entries(sources)) {
  if (!f.startsWith('js/views/')) continue;
  for (const m of src.matchAll(/>([A-Z][a-z]{2,}(?: [a-z]+)*)[^<]*</g)) {
    if (!['Flint', 'Face'].includes(m[1])) stray.push(`${f}: ${m[1]}`);  // names, not words
  }
}
check(!stray.length, 'the views hold no English text of their own', stray.join(' | '));

console.log(failures ? `i18n: ${failures} check(s) failed` : `i18n: all checks passed (${Object.keys(en).length} keys)`);
process.exit(failures ? 1 : 0);
