#!/usr/bin/env node
// validate-clubs.mjs : validates clubs.json against the real asset folders and the app's existing club codes.
//
// READ-ONLY. It never writes or changes any file.
//
// Usage
//   node validate-clubs.mjs                    validate <root>/clubs.json
//   node validate-clubs.mjs --strict           treat warnings as failures
//   node validate-clubs.mjs --manifest <file>  validate another manifest file (still checked against <root> assets)
//   node validate-clubs.mjs --root <dir>       project root (default: the folder containing this script)
//   node validate-clubs.mjs --no-app-check     skip the cross-check against data.js / Pickers.jsx / socialData.js / compData.js
//
// Exit code: 0 = valid, 1 = errors (or warnings with --strict), 2 = could not run.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clubKey, scanDisk, buildManifest, readManifest, assetPath, LEAGUE_ORDER, ASSET_BASE, SCHEMA_VERSION } from './make-clubs.mjs';

const args = process.argv.slice(2);
const opt = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const root = path.resolve(opt('--root') ?? path.dirname(fileURLToPath(import.meta.url)));
const manifestFile = path.resolve(opt('--manifest') ?? path.join(root, 'clubs.json'));
const strict = args.includes('--strict');
const appCheck = !args.includes('--no-app-check');

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HEX = /^#[0-9A-Fa-f]{6}$/;
const LEGACY = /^[A-Z]{2,4}$/;
const PROVIDER_CODE = /^T\d+$/;

function fail(msg) {
  console.error(msg);
  process.exit(2);
}

let manifest;
try {
  manifest = readManifest(manifestFile);
} catch (e) {
  fail(e.message);
}
if (!manifest) fail(`Manifest not found: ${manifestFile}\nRun: node make-clubs.mjs`);

// ---- 1. top-level shape ---------------------------------------------------------------------------------------------
if (manifest.schemaVersion !== SCHEMA_VERSION) err(`schemaVersion is ${manifest.schemaVersion}, expected ${SCHEMA_VERSION}`);
if (!Array.isArray(manifest.clubs) || manifest.clubs.length === 0) fail('clubs[] is missing or empty');
const clubs = manifest.clubs;
const leagues = new Set(LEAGUE_ORDER);

// ---- 2. asset folders vs manifest -----------------------------------------------------------------------------------
const disk = scanDisk(root);
const diskByKey = new Map(disk.map((d) => [`${d.league}/${d.dir}`, d]));
const manifestByKey = new Map();
for (const c of clubs) {
  const k = `${c.league}/${c.dir}`;
  if (manifestByKey.has(k)) err(`${k}: listed more than once`);
  manifestByKey.set(k, c);
}
for (const k of diskByKey.keys()) if (!manifestByKey.has(k)) err(`${k}: asset folder exists but is not in clubs.json (run make-clubs.mjs)`);
for (const k of manifestByKey.keys()) if (!diskByKey.has(k)) err(`${k}: in clubs.json but the asset folder does not exist`);

// ---- 3. per-club checks ---------------------------------------------------------------------------------------------
const publicFile = (p) => path.join(root, 'public', p.replace(/^\//, ''));
const ids = new Map();
const legacyCodes = new Map();

for (const c of clubs) {
  const where = `${c.league}/${c.dir}`;
  const must = (cond, msg) => {
    if (!cond) err(`${where}: ${msg}`);
    return cond;
  };

  must(typeof c.id === 'string' && SLUG.test(c.id), `id "${c.id}" is not a valid lowercase slug`);
  if (ids.has(c.id)) err(`${where}: id "${c.id}" already used by ${ids.get(c.id)}`);
  ids.set(c.id, where);
  must(typeof c.name === 'string' && c.name.trim() === c.name && c.name.length > 0, `name is missing or untrimmed (${JSON.stringify(c.name)})`);
  must(leagues.has(c.league), `league "${c.league}" is not a known asset grouping`);
  must(typeof c.dir === 'string' && /^[a-z0-9-]+$/.test(c.dir), `dir "${c.dir}" is not a valid folder name`);

  // expected id rule: dir, except the two approved overrides
  const expectedId = c.dir === 'hambuger-sv' ? 'hamburger-sv' : c.dir === 'bayern-leverkusen' ? 'bayer-leverkusen' : null;
  if (expectedId && c.id !== expectedId) err(`${where}: id must be "${expectedId}" (approved canonical id)`);

  // paths
  for (const f of ['logo', 'home', 'away']) {
    if (c[f] === undefined) continue;
    const expected = assetPath(c.league, c.dir, `${f}.png`);
    must(c[f] === expected, `${f} path is "${c[f]}", expected "${expected}"`);
    must(c[f].startsWith(ASSET_BASE + '/') && !c[f].includes('/public/'), `${f} path must start with ${ASSET_BASE}/ and must not contain /public/`);
    must(fs.existsSync(publicFile(c[f])), `${f} file does not exist on disk: ${c[f]}`);
  }
  must(c.logo !== undefined, 'logo is required');
  const d = diskByKey.get(where);
  if (d) {
    if (d.home !== (c.home !== undefined)) err(`${where}: home.png ${d.home ? 'exists on disk but is missing from' : 'is listed in'} clubs.json`);
    if (d.away !== (c.away !== undefined)) err(`${where}: away.png ${d.away ? 'exists on disk but is missing from' : 'is listed in'} clubs.json`);
  }
  if ((c.home === undefined) !== (c.away === undefined)) warn(`${where}: only one jersey is available`);

  // legacy / aliases / colour
  must(Array.isArray(c.legacy), 'legacy must be an array');
  for (const code of c.legacy || []) {
    must(LEGACY.test(code), `legacy code "${code}" must be 2-4 upper-case letters`);
    must(!PROVIDER_CODE.test(code), `legacy code "${code}" looks like a provider team code (T<id>)`);
    if (legacyCodes.has(code)) err(`${where}: legacy code "${code}" already used by ${legacyCodes.get(code)}`);
    legacyCodes.set(code, where);
  }
  must(Array.isArray(c.aliases) && c.aliases.every((a) => typeof a === 'string' && a.trim() === a && a.length > 0), 'aliases must be trimmed non-empty strings');
  must(c.color === null || (typeof c.color === 'string' && HEX.test(c.color)), `color must be null or #RRGGBB (got ${JSON.stringify(c.color)})`);
  if ((c.legacy || []).length) must(c.color !== null, 'a legacy club must keep its verified colour');
  must(['existing', 'proposed', 'unset'].includes(c.nameSource), `nameSource "${c.nameSource}" is invalid`);
  if ((c.legacy || []).length) must(c.nameSource === 'existing', 'a legacy club must have nameSource "existing"');
  if (c.nameSource === 'unset') err(`${where}: name has not been decided (nameSource "unset")`);
  if ('providerIds' in c) err(`${where}: providerIds must not be present until verified from real API data`);
  if (c.review !== undefined) must(Array.isArray(c.review) && c.review.length > 0, 'review must be a non-empty array when present');
}

// ---- 4. lookup-key collisions (ids, folder names, names, aliases, legacy codes) ------------------------------------
const keyOwner = new Map(); // key -> { id, kind }
for (const c of clubs) {
  const mine = new Map();
  const add = (raw, kind) => {
    const k = clubKey(raw);
    if (!k) return err(`${c.dir}: ${kind} "${raw}" normalises to an empty key`);
    if (mine.has(k)) {
      const prevKind = mine.get(k);
      if (['name', 'alias'].includes(prevKind) && ['name', 'alias'].includes(kind)) warn(`${c.dir}: alias/name "${raw}" duplicates another name of the same club (key "${k}")`);
      return;
    }
    mine.set(k, kind);
    const o = keyOwner.get(k);
    if (o && o.id !== c.id) err(`key "${k}" is ambiguous: ${o.kind} of "${o.id}" vs ${kind} of "${c.id}"`);
    else if (!o) keyOwner.set(k, { id: c.id, kind });
  };
  add(c.id, 'id');
  add(c.dir, 'dir');
  add(c.name, 'name');
  for (const a of c.aliases || []) add(a, 'alias');
  for (const l of c.legacy || []) add(l, 'legacy');
}

// ---- 5. ambiguity guard: a one-word alias must not be a word shared by several clubs ------------------------------------
const tokenClubs = new Map();
for (const c of clubs) {
  for (const t of new Set([...clubKey(c.id).split(' '), ...clubKey(c.dir).split(' '), ...clubKey(c.name).split(' ')])) {
    if (!tokenClubs.has(t)) tokenClubs.set(t, new Set());
    tokenClubs.get(t).add(c.id);
  }
}
for (const c of clubs) {
  for (const a of c.aliases || []) {
    const k = clubKey(a);
    if (!k.includes(' ') && (tokenClubs.get(k)?.size ?? 0) > 1) {
      err(`${c.dir}: alias "${a}" is a single word shared by ${[...tokenClubs.get(k)].join(', ')}; it would be ambiguous`);
    }
  }
  const nk = clubKey(c.name);
  if (!nk.includes(' ') && (tokenClubs.get(nk)?.size ?? 0) > 1) warn(`${c.dir}: display name "${c.name}" is a single word shared by ${[...tokenClubs.get(nk)].join(', ')}`);
}

// ---- 6. generator freshness (file-derived fields in sync with the folders) ----------------------------------------
try {
  const fresh = buildManifest(root, manifest).text;
  if (fs.readFileSync(manifestFile, 'utf8') !== fresh) err('clubs.json is not what make-clubs.mjs would produce from the current folders (run: node make-clubs.mjs)');
} catch (e) {
  err(`freshness check failed: ${e.message}`);
}

// ---- 7. legacy compatibility with the app's existing club codes (read-only) ---------------------------------------------
const legacyOwner = new Map(clubs.flatMap((c) => (c.legacy || []).map((l) => [l, c])));
const appInfo = [];
if (appCheck) {
  const read = (f) => {
    try {
      return fs.readFileSync(path.join(root, f), 'utf8').replace(/\r/g, '');
    } catch {
      warn(`app check: cannot read ${f}`);
      return null;
    }
  };
  // itemRe picks the code out of each item; the default matches a flat list of quoted codes.
  const codesOf = (label, text, re, itemRe = /'([A-Z]{2,4})'/g) => {
    if (text === null) return;
    const m = text.match(re);
    if (!m) return warn(`app check: could not locate ${label}`);
    const codes = [...m[1].matchAll(itemRe)].map((x) => x[1]);
    const missing = codes.filter((x) => !legacyOwner.has(x));
    appInfo.push(`${label}: ${codes.length} codes, ${codes.length - missing.length} resolve`);
    for (const x of missing) err(`app check: ${label} uses code "${x}" which has no legacy mapping in clubs.json`);
  };

  const dataJs = read('data.js');
  if (dataJs !== null) {
    const b = dataJs.match(/const BRANDS=\{(.*?)\};/s);
    if (!b) warn('app check: could not locate BRANDS in data.js');
    else {
      const brands = [...b[1].matchAll(/(\w+):\['([^']+)','(#[0-9A-Fa-f]{6})'\]/g)];
      let ok = 0;
      for (const [, code, name, color] of brands) {
        const c = legacyOwner.get(code);
        if (!c) {
          err(`app check: BRANDS code "${code}" has no legacy mapping in clubs.json`);
          continue;
        }
        if (c.name !== name) err(`app check: ${code} display name is "${c.name}" in clubs.json but "${name}" in data.js`);
        else if (!c.color || c.color.toLowerCase() !== color.toLowerCase()) err(`app check: ${code} colour is ${c.color} in clubs.json but ${color} in data.js`);
        else ok++;
      }
      if (brands.length !== 19) warn(`app check: expected 19 BRANDS entries in data.js, found ${brands.length}`);
      for (const code of legacyOwner.keys()) if (!brands.some((x) => x[1] === code)) err(`app check: clubs.json legacy code "${code}" is not in data.js BRANDS`);
      appInfo.push(`data.js BRANDS: ${brands.length} codes, ${ok} match name and colour exactly`);
    }
  }
  codesOf('Pickers.jsx CLUBS_LIST', read('Pickers.jsx'), /CLUBS_LIST=\[(.*?)\]/s);
  codesOf('socialData.js CLUBS', read('socialData.js'), /export const CLUBS=\[(.*?)\];\n/s, /\['([A-Z]{2,4})','/g);
  codesOf('compData.js CL', read('compData.js'), /CL=\[(.*?)\]/s);
}

// ---- report ---------------------------------------------------------------------------------------------------------
const by = (l) => clubs.filter((c) => c.league === l);
const leagueList = [...new Set(clubs.map((c) => c.league))];
console.log(`Manifest: ${path.relative(process.cwd(), manifestFile) || manifestFile}`);
console.log(`Clubs: ${clubs.length}  (disk folders: ${disk.length})`);
for (const l of leagueList) {
  const cs = by(l);
  console.log(`  ${l.padEnd(15)} ${String(cs.length).padStart(2)} clubs | logos ${cs.filter((c) => c.logo).length} | home+away ${cs.filter((c) => c.home && c.away).length} | logo only ${cs.filter((c) => !c.home && !c.away).length}`);
}
console.log(
  `Totals: logos ${clubs.filter((c) => c.logo).length} | clubs with both jerseys ${clubs.filter((c) => c.home && c.away).length} | legacy codes ${legacyCodes.size} | ` +
    `colours set ${clubs.filter((c) => c.color).length}, null ${clubs.filter((c) => c.color === null).length}`,
);
console.log(`Names: existing ${clubs.filter((c) => c.nameSource === 'existing').length} | proposed ${clubs.filter((c) => c.nameSource === 'proposed').length} | unset ${clubs.filter((c) => c.nameSource === 'unset').length}`);
console.log(`Aliases: ${clubs.reduce((n, c) => n + (c.aliases || []).length, 0)} total; lookup keys: ${keyOwner.size}`);
for (const l of appInfo) console.log(`  ${l}`);
const reviews = clubs.filter((c) => c.review);
if (reviews.length) {
  console.log(`\nOpen review items (${reviews.length}):`);
  for (const c of reviews) for (const r of c.review) console.log(`  - ${c.id}: ${r}`);
}
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  - ${w}`);
}
if (errors.length) {
  console.log(`\nERRORS (${errors.length}):`);
  for (const e of errors) console.log(`  - ${e}`);
}
const failed = errors.length > 0 || (strict && warnings.length > 0);
console.log(`\n${failed ? 'VALIDATION FAILED' : 'VALIDATION PASSED'}${strict ? ' (strict)' : ''}: ${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(failed ? 1 : 0);
