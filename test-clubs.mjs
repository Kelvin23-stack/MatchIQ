#!/usr/bin/env node
// test-clubs.mjs : tests for clubs.js. Dependency-free (node:assert only). READ-ONLY: it never writes any file.
//
// Run:  node test-clubs.mjs        Exit code 0 = all passed, 1 = at least one failure.
//
// Expectations come from files read independently of the resolver (clubs.json, data.js, the asset folders),
// plus a few hard-coded facts that were verified by hand (the 19 legacy codes and their canonical ids).

import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { register } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { clubKey as toolingClubKey } from './make-clubs.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const manifestPath = path.join(here, 'clubs.json')
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const manifestHashBefore = sha(manifestPath)

// Node refuses to import JSON without an import attribute, while Vite imports it natively (which is how the app will
// load it). So the test registers a tiny in-memory loader hook that serves clubs.json as a module to clubs.js.
// This lets the tests run the real, unmodified clubs.js.
const hookSource = `
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
let target = ''
export function initialize(d) { target = d.target }
export async function load(url, context, next) {
  if (url === target) return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(fileURLToPath(url), 'utf8') }
  return next(url, context)
}`
register('data:text/javascript,' + encodeURIComponent(hookSource), { data: { target: pathToFileURL(manifestPath).href } })
const C = await import('./clubs.js')

// ---- tiny runner ----------------------------------------------------------------------------------------------------
const results = []
let group = ''
let checks = 0
const section = (name) => (group = name)
const test = (name, fn) => {
  try {
    fn()
    results.push({ group, name, ok: true })
  } catch (e) {
    results.push({ group, name, ok: false, err: e })
  }
}
const is = (actual, expected, label) => {
  checks++
  assert.deepStrictEqual(actual, expected, label)
}
const truthy = (value, label) => {
  checks++
  assert.ok(value, label)
}
const throws = (fn, label) => {
  checks++
  assert.throws(fn, TypeError, label)
}

// ---- independent expectations ---------------------------------------------------------------------------------------
const M = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
const clubs = M.clubs
const read = (f) => fs.readFileSync(path.join(here, f), 'utf8').replace(/\r/g, '')

// The 19 existing legacy codes -> canonical ids (hand-verified against the asset folders in the audit).
const LEGACY_IDS = {
  ARS: 'arsenal', MCI: 'manchester-city', RMA: 'real-madrid', BAR: 'fc-barcelona', BAY: 'bayern-munich',
  BVB: 'borussia-dortmund', INT: 'inter-milan', JUV: 'juventus', LIV: 'liverpool', CHE: 'chelsea',
  PSG: 'paris-saint-germain-psg', OM: 'olympique-de-marseille-om', MUN: 'manchester-united', TOT: 'tottenham',
  ATM: 'atletico-madrid', NAP: 'napoli', MIL: 'ac-milan', LEV: 'bayer-leverkusen', LIL: 'losc-lille',
}
const dataJs = read('data.js')
const BRANDS = new Map([...dataJs.match(/const BRANDS=\{(.*?)\};/s)[1].matchAll(/(\w+):\['([^']+)','(#[0-9A-Fa-f]{6})'\]/g)].map((m) => [m[1], { name: m[2], color: m[3] }]))
const DATA_JS_FALLBACK = dataJs.match(/const FALLBACK='(#[0-9A-Fa-f]{6})'/)[1]
const altCase = (s) => [...s].map((ch, i) => (i % 2 ? ch.toLowerCase() : ch.toUpperCase())).join('')

// =====================================================================================================================
section('1. Module and manifest sanity')
test('clubs.json has 96 clubs with unique ids', () => {
  is(clubs.length, 96)
  is(new Set(clubs.map((c) => c.id)).size, 96)
})
test('clubs.js exports the required API (plus createClubResolver and CLUB_COLOR_FALLBACK)', () => {
  for (const n of ['clubKey', 'getClub', 'getClubLogo', 'getClubJersey', 'getClubColor', 'getClubName', 'getClubId', 'createClubResolver']) is(typeof C[n], 'function', n)
  is(typeof C.CLUB_COLOR_FALLBACK, 'string')
})
test('clubs.js is dependency-free: its only import is clubs.json, and it never touches storage, DOM or network', () => {
  const src = read('clubs.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
  const imports = src.split('\n').filter((l) => /^\s*import\s/.test(l))
  is(imports.length, 1)
  truthy(/['"]\.\/clubs\.json['"]/.test(imports[0]), 'imports clubs.json')
  is(/\b(localStorage|sessionStorage|indexedDB|document\.|window\.|fetch\(|XMLHttpRequest|require\()/.test(src), false)
})
test('only the approved integration files import clubs.js, each with exactly its approved bindings', () => {
  const approved = {
    'data.js': ['getClub', 'getClubColor'],
    'ui.jsx': ['getClub', 'getClubColor'],
    'Pickers.jsx': ['CLUB_GROUPS', 'getAllClubs', 'getClub', 'getClubStorageValue', 'searchClubs'],
  }
  const importers = fs.readdirSync(here).filter((f) => /\.(js|jsx|mjs)$/.test(f) && !['clubs.js', 'test-clubs.mjs'].includes(f))
    .filter((f) => /from\s*['"]\.\/clubs(\.js)?['"]/.test(read(f))).sort()
  is(importers, Object.keys(approved).sort())
  for (const f of importers) {
    const m = read(f).match(/import\s*\{([^}]*)\}\s*from\s*['"]\.\/clubs['"]/)
    truthy(m, `${f} uses a named import`)
    is(m[1].split(',').map((x) => x.trim()).filter(Boolean).sort(), approved[f], `${f} imports exactly its approved bindings`)
  }
})

// =====================================================================================================================
section('2. All 96 canonical IDs (and every other key each club owns)')
test('every club resolves by canonical id with the right id, name, logo, league and folder', () => {
  for (const c of clubs) {
    const club = C.getClub(c.id)
    truthy(club, `getClub(${c.id})`)
    is(club.id, c.id, c.id)
    is(C.getClubId(c.id), c.id, `getClubId ${c.id}`)
    is(C.getClubName(c.id), c.name, `getClubName ${c.id}`)
    is(C.getClubLogo(c.id), c.logo, `getClubLogo ${c.id}`)
    is(club.league, c.league, `league ${c.id}`)
    is(club.dir, c.dir, `dir ${c.id}`)
  }
})
test('every logo path returned exists on disk under public/', () => {
  for (const c of clubs) truthy(fs.existsSync(path.join(here, 'public', C.getClubLogo(c.id))), `logo file for ${c.id}`)
})
test('hamburger-sv and bayer-leverkusen keep their original folder names in dir', () => {
  is(C.getClub('hamburger-sv').dir, 'hambuger-sv')
  is(C.getClub('bayer-leverkusen').dir, 'bayern-leverkusen')
  is(C.getClubLogo('hamburger-sv'), '/assets/football/bundesliga/clubs/hambuger-sv/logo.png')
  is(C.getClubLogo('bayer-leverkusen'), '/assets/football/bundesliga/clubs/bayern-leverkusen/logo.png')
})
test('every display name, folder name, alias and legacy code resolves back to its own club', () => {
  for (const c of clubs) {
    is(C.getClubId(c.name), c.id, `name "${c.name}"`)
    is(C.getClubId(c.dir), c.id, `dir "${c.dir}"`)
    for (const a of c.aliases) is(C.getClubId(a), c.id, `alias "${a}" of ${c.id}`)
    for (const l of c.legacy) is(C.getClubId(l), c.id, `legacy "${l}" of ${c.id}`)
  }
})
test('the same club object is returned on every call, and it is frozen', () => {
  for (const c of clubs) {
    truthy(C.getClub(c.id) === C.getClub(c.name), `stable identity ${c.id}`)
    truthy(Object.isFrozen(C.getClub(c.id)), `frozen ${c.id}`)
  }
})

// =====================================================================================================================
section('3. The 19 legacy codes')
test('all 19 codes resolve to the expected canonical ids', () => {
  is(Object.keys(LEGACY_IDS).length, 19)
  for (const [code, id] of Object.entries(LEGACY_IDS)) {
    is(C.getClubId(code), id, code)
    is(C.getClub(code).legacy.includes(code), true, `${code} listed in legacy`)
  }
})
test('codes match case-insensitively and ignore surrounding spaces', () => {
  for (const [code, id] of Object.entries(LEGACY_IDS)) {
    for (const v of [code.toLowerCase(), altCase(code), `  ${code}  `]) is(C.getClubId(v), id, JSON.stringify(v))
  }
})
test('display names and colours are exactly the ones data.js uses today', () => {
  is(BRANDS.size, 19)
  for (const [code, b] of BRANDS) {
    is(C.getClubName(code), b.name, `name ${code}`)
    is(C.getClubColor(code).toLowerCase(), b.color.toLowerCase(), `colour ${code}`)
  }
})
test('the manifest has no legacy code beyond those 19', () => {
  is(clubs.flatMap((c) => c.legacy).sort(), Object.keys(LEGACY_IDS).sort())
})
test('the codes already used by the picker, communities and mock users all resolve', () => {
  const pick = (re) => [...read(re[0]).match(re[1])[1].matchAll(re[2])].map((m) => m[1])
  const groups = {
    CLUBS_LIST: pick(['Pickers.jsx', /CLUBS_LIST=\[(.*?)\]/s, /'([A-Z]{2,4})'/g]),
    communities: pick(['socialData.js', /export const CLUBS=\[(.*?)\];\n/s, /\['([A-Z]{2,4})','/g]),
    mockUsers: pick(['compData.js', /CL=\[(.*?)\]/s, /'([A-Z]{2,4})'/g]),
  }
  is(groups.CLUBS_LIST.length, 12)
  is(groups.communities.length, 9)
  is(groups.mockUsers.length, 15)
  for (const [g, codes] of Object.entries(groups)) for (const code of codes) truthy(C.getClub(code), `${g}: ${code}`)
})

// =====================================================================================================================
section('4. Display-name and alias lookups')
test('aliases, spellings and folder names resolve to the right club', () => {
  const cases = [
    ['Man Utd', 'manchester-united'], ['Manchester Utd', 'manchester-united'], ['Man United', 'manchester-united'],
    ['Man City', 'manchester-city'], ['Spurs', 'tottenham'], ['Tottenham Hotspur', 'tottenham'], ['Tottenham', 'tottenham'],
    ['Barcelona', 'fc-barcelona'], ['FC Barcelona', 'fc-barcelona'], ['Barca', 'fc-barcelona'], ['Barça', 'fc-barcelona'],
    ['Inter', 'inter-milan'], ['Inter Milan', 'inter-milan'], ['Internazionale', 'inter-milan'], ['AC Milan', 'ac-milan'],
    ['Juve', 'juventus'], ['Atlético Madrid', 'atletico-madrid'], ['Atletico de Madrid', 'atletico-madrid'], ['Atlético de Madrid', 'atletico-madrid'],
    ['Leverkusen', 'bayer-leverkusen'], ['Bayer Leverkusen', 'bayer-leverkusen'], ['Bayer 04 Leverkusen', 'bayer-leverkusen'],
    ['bayer-leverkusen', 'bayer-leverkusen'], ['bayern-leverkusen', 'bayer-leverkusen'],
    ['Bayern Munich', 'bayern-munich'], ['FC Bayern München', 'bayern-munich'], ['Bayern München', 'bayern-munich'],
    ['Dortmund', 'borussia-dortmund'], ['Borussia Dortmund', 'borussia-dortmund'], ['Gladbach', 'borussia-monchengladbach'],
    ['Mönchengladbach', 'borussia-monchengladbach'], ['Köln', '1-fc-koln'], ['1. FC Köln', '1-fc-koln'], ['Cologne', '1-fc-koln'],
    ['Hamburger SV', 'hamburger-sv'], ['HSV', 'hamburger-sv'], ['Hamburg', 'hamburger-sv'], ['hamburger-sv', 'hamburger-sv'], ['hambuger-sv', 'hamburger-sv'],
    ['PSG', 'paris-saint-germain-psg'], ['Paris Saint-Germain', 'paris-saint-germain-psg'], ['Paris Saint Germain', 'paris-saint-germain-psg'],
    ['Paris FC', 'paris-fc'], ['Marseille', 'olympique-de-marseille-om'], ['Olympique de Marseille', 'olympique-de-marseille-om'],
    ['Lille', 'losc-lille'], ['LOSC', 'losc-lille'], ['Lyon', 'olympique-lyonnais'], ['Olympique Lyonnais', 'olympique-lyonnais'],
    ['Brighton', 'brighton'], ['Brighton & Hove Albion', 'brighton'], ['Brighton and Hove Albion', 'brighton'],
    ["Nott'm Forest", 'nottingham-forest'], ['Nott\u2019m Forest', 'nottingham-forest'], ['Málaga', 'malaga-cf'], ['Alavés', 'deportivo-alaves'],
    ['Deportivo La Coruña', 'deportivo-la-coruna'], ['Depor', 'deportivo-la-coruna'], ['A.C. Milan', 'ac-milan'], ['AC Monza', 'ac-monza'],
    ['ESTAC Troyes', 'troyes'], ['Rennes', 'stade-rennais'], ['Brest', 'stade-brestois-29'], ['AS Roma', 'roma'], ['Roma', 'roma'], ['SS Lazio', 'lazio'],
  ]
  for (const [input, id] of cases) is(C.getClubId(input), id, input)
})
test('"Inter" (display name) resolves, while the shared word "Milan" does not', () => {
  is(C.getClubId('Inter'), 'inter-milan')
  is(C.getClub('Milan'), null)
})

// =====================================================================================================================
section('5. Accent, punctuation and spacing normalisation')
test('clubKey produces the expected keys', () => {
  const table = [
    ['Atlético Madrid', 'atletico madrid'], ['MÁLAGA CF', 'malaga cf'], ['A.C. Milan', 'ac milan'], ["Nott'm Forest", 'nottm forest'],
    ['Nott\u2019m Forest', 'nottm forest'], ['Brighton & Hove Albion', 'brighton and hove albion'], ['  Real   Madrid  ', 'real madrid'],
    ['Paris Saint-Germain', 'paris saint germain'], ['1. FC Köln', '1 fc koln'], ['Bayern München', 'bayern munchen'],
    ['Mönchengladbach', 'monchengladbach'], ['Deportivo La Coruña', 'deportivo la coruna'], ['', ''], [null, ''], [undefined, ''], [123, '123'],
  ]
  for (const [input, key] of table) is(C.clubKey(input), key, String(input))
})
test('differently written versions of one name give the same club', () => {
  const sets = [
    ['Paris Saint-Germain', 'paris saint germain', 'PARIS SAINT GERMAIN', 'Paris  Saint\u2013Germain', '  Paris Saint-Germain  '],
    ['Atlético Madrid', 'Atletico Madrid', 'ATLETICO MADRID', 'atlético-madrid', 'Atlético  Madrid'],
    ['Bayern München', 'Bayern Munchen', 'BAYERN MÜNCHEN'], ['1. FC Köln', '1 FC Koln', '1. FC KÖLN'], ['A.C. Milan', 'AC Milan', 'ac-milan'],
  ]
  for (const set of sets) is(new Set(set.map((v) => C.getClubId(v))).size, 1, set[0])
  for (const set of sets) truthy(C.getClubId(set[0]), `${set[0]} resolves`)
})
test('known limitation (characterisation): dots are deleted, not turned into spaces, so "1.FC Köln" with no space does not match', () => {
  is(C.clubKey('1.FC Köln'), '1fc koln')
  is(C.getClub('1.FC Köln'), null) // safe: no match rather than a wrong match
  is(C.getClubId('1. FC Köln'), '1-fc-koln')
})
test('clubs.js clubKey agrees with the tooling clubKey in make-clubs.mjs on every manifest string and on edge cases', () => {
  const strings = clubs.flatMap((c) => [c.id, c.dir, c.name, ...c.aliases, ...c.legacy])
  const edge = ['Atlético', 'Málaga', 'Mönchengladbach', 'Nott\u2019m', 'A.C.', 'Brighton & Hove', '  Ñandú  ', 'ß', 'İstanbul', '\ufb01', 'a\u0301', 'AT&T', "O'Brien", '', null, undefined, 0, 12]
  for (const s of [...strings, ...edge]) is(C.clubKey(s), toolingClubKey(s), String(s))
})

// =====================================================================================================================
section('6. Jerseys (missing ones are null, never invented)')
test('clubs with jerseys return exactly the manifest paths, for home and away', () => {
  for (const c of clubs.filter((x) => x.home && x.away)) {
    is(C.getClubJersey(c.id, 'home'), c.home, `home ${c.id}`)
    is(C.getClubJersey(c.id, 'away'), c.away, `away ${c.id}`)
    is(C.getClubJersey(c.id), c.home, `default type is home ${c.id}`)
    truthy(fs.existsSync(path.join(here, 'public', c.home)) && fs.existsSync(path.join(here, 'public', c.away)), `jersey files exist ${c.id}`)
  }
})
test('clubs without jerseys return null for both home and away', () => {
  const none = clubs.filter((c) => !c.home && !c.away)
  truthy(none.length > 0, 'there are logo-only clubs')
  for (const c of none) {
    is(C.getClubJersey(c.id, 'home'), null, `home ${c.id}`)
    is(C.getClubJersey(c.id, 'away'), null, `away ${c.id}`)
    is(C.getClubJersey(c.id), null, `default ${c.id}`)
  }
})
test('named examples: Arsenal has both, Roma and Dortmund have neither, Marseille has neither', () => {
  truthy(C.getClubJersey('ARS', 'home') && C.getClubJersey('ARS', 'away'))
  for (const v of ['roma', 'BVB', 'OM', 'LEV', 'LIL']) is([C.getClubJersey(v, 'home'), C.getClubJersey(v, 'away')], [null, null], v)
})
test('type is case-insensitive; any other type, or an unknown club, gives null', () => {
  is(C.getClubJersey('arsenal', 'HOME'), C.getClubJersey('arsenal', 'home'))
  is(C.getClubJersey('arsenal', ' Away '), C.getClubJersey('arsenal', 'away'))
  for (const t of ['third', '', ' ', null, 123, {}, 'homeaway']) is(C.getClubJersey('arsenal', t), null, String(t))
  is(C.getClubJersey('not a club', 'home'), null)
})

// =====================================================================================================================
section('7. Unknown clubs and unusable input (safe fallbacks, no crash)')
test('unknown strings give null / fallbacks and never throw', () => {
  for (const v of ['Wolves', 'West Ham', 'xyz', 'Unknown FC', 'a'.repeat(500)]) {
    is(C.getClub(v), null, v.slice(0, 20))
    is(C.getClubId(v), null)
    is(C.getClubLogo(v), null)
    is(C.getClubJersey(v, 'home'), null)
    is(C.getClubJersey(v, 'away'), null)
    is(C.getClubColor(v), C.CLUB_COLOR_FALLBACK)
  }
})
test('getClubName returns an unknown string trimmed and unchanged (as T[code][0] does today)', () => {
  is(C.getClubName('  Wolves  '), 'Wolves')
  is(C.getClubName('XYZ'), 'XYZ')
})
test('empty, blank and non-string values never throw and never match', () => {
  for (const v of ['', '   ', null, undefined, 0, 123, NaN, true, false, {}, [], ['ARS'], { id: 'arsenal' }, () => 'ARS', Symbol('ARS'), 10n]) {
    is(C.getClub(v), null, String(typeof v))
    is(C.getClubId(v), null)
    is(C.getClubLogo(v), null)
    is(C.getClubJersey(v, 'home'), null)
    is(C.getClubColor(v), C.CLUB_COLOR_FALLBACK)
    is(C.getClubName(v), typeof v === 'string' ? v.trim() : '')
  }
})

// =====================================================================================================================
section('8. Provider team IDs are never guessed or treated as club codes')
test('"T<id>" provider codes resolve to nothing, in any case', () => {
  for (const v of ['T1', 'T123', 't123', 'T99999999', ' T123 ']) {
    is(C.getClub(v), null, v)
    is(C.getClubId(v), null, v)
    is(C.getClubColor(v), C.CLUB_COLOR_FALLBACK, v)
  }
})
test('raw provider numbers resolve to nothing, as numbers or strings', () => {
  for (const v of [1, 123, 4567, '1', '123', '4567']) is(C.getClub(v), null, String(v))
})
test('real codes that merely start with T still work (TOT)', () => {
  is(C.getClubId('TOT'), 'tottenham')
  is(C.getClubId('tot'), 'tottenham')
})
test('even if a manifest listed a provider-style alias or code, it would be ignored', () => {
  const R = C.createClubResolver({ clubs: [{ id: 'dd', name: 'DD', legacy: ['T1'], aliases: ['T123', 't9'], color: null }] })
  is(R.getClub('T123'), null)
  is(R.getClub('t9'), null)
  is(R.getClub('T1'), null)
  is(R.getClubId('dd'), 'dd')
})

// =====================================================================================================================
section('9. Ambiguous lookups never resolve arbitrarily')
test('words shared by several clubs resolve to nothing', () => {
  const shared = ['Milan', 'Paris', 'Bayern', 'Madrid', 'Manchester', 'Real', 'Borussia', 'Deportivo', 'Olympique', 'Stade', 'United', 'City', 'FC', 'AC', 'SC', 'RC', 'AS', 'Athletic', 'Atletico']
  for (const v of shared) is(C.getClub(v), null, v)
})
test('the full real folder name "bayern-leverkusen" is a unique key, so it resolves, while "Bayern" alone does not', () => {
  is(C.getClubId('Bayern Leverkusen'), 'bayer-leverkusen')
  is(C.getClubId('bayern-leverkusen'), 'bayer-leverkusen')
  is(C.getClub('Bayern'), null)
  is(C.getClubId('Bayern Munich'), 'bayern-munich')
})
test('a key claimed by two clubs resolves to nothing, while every unambiguous key still works', () => {
  const mk = (id, extra = {}) => ({ id, name: id.toUpperCase(), league: 'x', dir: id, logo: `/l/${id}.png`, legacy: [], aliases: [], color: null, ...extra })
  const R = C.createClubResolver({ clubs: [mk('aa', { aliases: ['Shared', 'Aa Club'] }), mk('bb', { aliases: ['Shared', 'Bb Club'] }), mk('cc', { legacy: ['AA'] })] })
  is(R.getClub('Shared'), null)
  is(R.getClub('SHARED'), null)
  is(R.getClub('aa'), null) // id "aa" collides with legacy code "AA" of club cc
  is(R.getClubId('Aa Club'), 'aa')
  is(R.getClubId('Bb Club'), 'bb')
  is(R.getClubId('bb'), 'bb')
  is(R.getClubId('cc'), 'cc')
})
test('the order of clubs in the manifest never decides an ambiguous key', () => {
  const a = { id: 'aa', name: 'Aa', aliases: ['Twin'] }
  const b = { id: 'bb', name: 'Bb', aliases: ['Twin'] }
  is(C.createClubResolver({ clubs: [a, b] }).getClub('Twin'), null)
  is(C.createClubResolver({ clubs: [b, a] }).getClub('Twin'), null)
})

// =====================================================================================================================
section('10. Colours and the neutral fallback')
test('the 19 verified colours are returned exactly as in the manifest', () => {
  for (const c of clubs.filter((x) => x.color)) is(C.getClubColor(c.id), c.color, c.id)
  is(clubs.filter((x) => x.color).length, 19)
})
test('every club without a verified colour gets the neutral fallback', () => {
  const none = clubs.filter((c) => c.color === null)
  is(none.length, 77)
  for (const c of none) is(C.getClubColor(c.id), C.CLUB_COLOR_FALLBACK, c.id)
})
test('the fallback is the same neutral colour data.js uses for unknown teams', () => {
  is(C.CLUB_COLOR_FALLBACK, DATA_JS_FALLBACK)
  is(C.getClubColor('nobody'), DATA_JS_FALLBACK)
})
test('an invalid colour in a manifest is treated as unverified', () => {
  const R = C.createClubResolver({ clubs: [{ id: 'x1', name: 'X1', color: 'red' }, { id: 'x2', name: 'X2', color: '#12' }, { id: 'x3', name: 'X3', color: '#abcdef' }] })
  is(R.getClubColor('x1'), C.CLUB_COLOR_FALLBACK)
  is(R.getClubColor('x2'), C.CLUB_COLOR_FALLBACK)
  is(R.getClubColor('x3'), '#abcdef')
})

// =====================================================================================================================
section('11. Case-insensitive matching')
test('ids, names and legacy codes match in upper, lower and mixed case, with extra spaces', () => {
  for (const c of clubs) {
    for (const base of [c.id, c.name, ...c.legacy]) {
      for (const v of [base.toUpperCase(), base.toLowerCase(), altCase(base), `  ${base}  `]) is(C.getClubId(v), c.id, JSON.stringify(v))
    }
  }
})

// =====================================================================================================================
section('12. Robustness and data safety')
test('a missing or malformed manifest never throws and resolves nothing', () => {
  for (const data of [undefined, null, {}, { clubs: null }, { clubs: 'x' }, { clubs: [null, 1, 'x', {}, { id: '' }, { id: 5 }] }]) {
    const R = C.createClubResolver(data)
    is(R.getClub('arsenal'), null)
    is(R.getClubColor('arsenal'), C.CLUB_COLOR_FALLBACK)
  }
})
test('odd records are tolerated: first duplicate id wins, bad paths become null, missing name falls back to the id', () => {
  const R = C.createClubResolver({ clubs: [{ id: 'k1', name: 'First', logo: 123, home: '', away: null }, { id: 'k1', name: 'Second' }, { id: 'k2' }] })
  is(R.getClubName('k1'), 'First')
  is(R.getClubLogo('k1'), null)
  is(R.getClubJersey('k1', 'home'), null)
  is(R.getClubJersey('k1', 'away'), null)
  is(R.getClubName('k2'), 'k2')
})
test('returned clubs cannot be modified, so callers cannot corrupt the index', () => {
  const club = C.getClub('ARS')
  throws(() => { club.name = 'Hacked' }, 'name')
  throws(() => { club.legacy.push('X') }, 'legacy')
  throws(() => { club.aliases.push('X') }, 'aliases')
  is(C.getClubName('ARS'), 'Arsenal')
})
test('review notes are exposed: Marseille is flagged, Arsenal is not', () => {
  is(C.getClub('OM').review.length, 1)
  is(C.getClub('ARS').review, [])
})
test('club records carry no provider IDs', () => {
  for (const c of clubs) is('providerIds' in C.getClub(c.id), false, c.id)
})
test('clubs.json was not modified by importing clubs.js or running these tests', () => {
  is(sha(manifestPath), manifestHashBefore)
})

// =====================================================================================================================
section('13. Club picker API: groups, list and search')
test('CLUB_GROUPS: five country labels over the five asset folders, frozen', () => {
  is(C.CLUB_GROUPS.map((g) => [g.id, g.label]), [['premier-league', 'England'], ['laliga', 'Spain'], ['serie-a', 'Italy'], ['bundesliga', 'Germany'], ['ligue-1', 'France']])
  truthy(Object.isFrozen(C.CLUB_GROUPS) && C.CLUB_GROUPS.every((g) => Object.isFrozen(g)))
})
test('getAllClubs: all 96, unique, frozen, and every club belongs to a group (20/20/20/18/18)', () => {
  const all = C.getAllClubs()
  is(all.length, 96)
  is(new Set(all.map((c) => c.id)).size, 96)
  truthy(Object.isFrozen(all) && all.every((c) => Object.isFrozen(c)))
  is(C.CLUB_GROUPS.map((g) => all.filter((c) => c.league === g.id).length), [20, 20, 20, 18, 18])
  is(all.filter((c) => !C.CLUB_GROUPS.some((g) => g.id === c.league)).length, 0)
  is(all.map((c) => c.id).sort(), clubs.map((c) => c.id).sort())
})
test('"1. FC Köln" displays exactly, as one precomposed string with no list-number artefact', () => {
  is(C.getClubName('1-fc-koln'), '1. FC Köln')
  is([...C.getClubName('1-fc-koln')].map((ch) => ch.codePointAt(0)), [0x31, 0x2e, 0x20, 0x46, 0x43, 0x20, 0x4b, 0xf6, 0x6c, 0x6e])
  for (const c of C.getAllClubs()) {
    is(c.name, c.name.normalize('NFC'), `NFC ${c.id}`)
    is(c.name, c.name.trim(), `trimmed ${c.id}`)
  }
})
test('the requested common-name aliases find the right club first', () => {
  const cases = [['Roma', 'roma'], ['Lazio', 'lazio'], ['Lyon', 'olympique-lyonnais'], ['Bournemouth', 'bournemouth'], ['Brest', 'stade-brestois-29'],
    ['Spurs', 'tottenham'], ['Man Utd', 'manchester-united'], ['man u', 'manchester-united'], ['Barca', 'fc-barcelona'], ['Barça', 'fc-barcelona'], ['Atletico', 'atletico-madrid'],
    ['Gladbach', 'borussia-monchengladbach'], ['Mönchengladbach', 'borussia-monchengladbach'], ['Málaga', 'malaga-cf'], ['MALAGA', 'malaga-cf'], ['PSG', 'paris-saint-germain-psg'],
    ['Nice', 'ogc-nice'], ['Leipzig', 'rb-leipzig'], ['Inter', 'inter-milan'], ['Juve', 'juventus'], ['ARS', 'arsenal'], ['ars', 'arsenal'], ['OM', 'olympique-de-marseille-om'], ['HSV', 'hamburger-sv']]
  for (const [q, id] of cases) is((C.searchClubs(q)[0] || {}).id, id, q)
})
test('every spelling of 1. FC Köln (dots, accents, case, repeated or missing spaces) finds that club first', () => {
  for (const q of ['1.FC Köln', '1. FC Köln', 'FC Koln', 'FC Köln', '1 FC Koln', '1fckoln', 'fc  koln', '  1.  FC   KÖLN  ', '1-fc-koln', 'koln', 'Köln', 'cologne', 'COLOGNE']) {
    is((C.searchClubs(q)[0] || {}).id, '1-fc-koln', JSON.stringify(q))
  }
})
test('every club is found by its display name (first), and by each alias and legacy code', () => {
  for (const c of clubs) {
    is((C.searchClubs(c.name)[0] || {}).id, c.id, `name ${c.name}`)
    for (const a of c.aliases) truthy(C.searchClubs(a).some((x) => x.id === c.id), `alias ${a} -> ${c.id}`)
    for (const l of c.legacy) is((C.searchClubs(l)[0] || {}).id, c.id, `legacy ${l}`)
  }
})
test('ambiguous words return every matching club, never a single arbitrary one', () => {
  const ids = (q) => C.searchClubs(q).map((c) => c.id)
  truthy(['ac-milan', 'inter-milan'].every((i) => ids('milan').includes(i)))
  is(ids('real').slice(0, 3), ['real-betis', 'real-madrid', 'real-sociedad'])
  truthy(['paris-fc', 'paris-saint-germain-psg'].every((i) => ids('paris').includes(i)))
  truthy(['bayern-munich'].every((i) => ids('bayern').includes(i)))
  truthy(ids('manchester').includes('manchester-city') && ids('manchester').includes('manchester-united'))
  truthy(ids('madrid').includes('atletico-madrid') && ids('madrid').includes('real-madrid'))
})
test('words inside a name are found (substring), but a single letter only matches the start of a word', () => {
  is(C.searchClubs('ottingham')[0].id, 'nottingham-forest')
  is(C.searchClubs('burger')[0].id, 'hamburger-sv')
  is(C.searchClubs('rborussia').length, 0)
  for (const c of C.searchClubs('k')) truthy([c.name, ...c.aliases].some((n) => C.clubKey(n).split(' ').some((w) => w.startsWith('k'))), `single-letter match must be a word start: ${c.id}`)
})
test('even if a manifest listed a provider-style alias, searching a provider code finds nothing', () => {
  const R = C.createClubResolver({ clubs: [{ id: 'dd', name: 'DD Club', aliases: ['T123', 'Tee 9'] }] })
  is(R.searchClubs('T123'), [])
  is(R.searchClubs('t123'), [])
  is(R.searchClubs('dd').map((c) => c.id), ['dd'])
})
test('accents and case never change the result set', () => {
  for (const [a, b] of [['málaga', 'MALAGA'], ['Alavés', 'alaves'], ['Atlético', 'ATLETICO'], ['Bayern München', 'bayern munchen']]) is(C.searchClubs(a).map((c) => c.id), C.searchClubs(b).map((c) => c.id), a)
})
test('unusable queries and provider codes find nothing, and results cannot be mutated', () => {
  for (const q of ['', '   ', null, undefined, 123, {}, [], 'T123', 't101', 'zzzzqq']) is(C.searchClubs(q), [], String(q))
  const r = C.searchClubs('real')
  truthy(r.every((c) => Object.isFrozen(c)))
  r.length = 0
  is(C.searchClubs('real').length >= 3, true)
})
test('searchClubs and getAllClubs work on an injected manifest, and survive a malformed one', () => {
  const R = C.createClubResolver({ clubs: [{ id: 'aa', name: 'Alpha FC', aliases: ['Al'] }, { id: 'bb', name: 'Beta', aliases: ['Alpha Two'] }] })
  is(R.getAllClubs().map((c) => c.id), ['aa', 'bb'])
  is(R.searchClubs('alpha').map((c) => c.id), ['aa', 'bb'])
  for (const bad of [undefined, null, {}, { clubs: 'x' }]) {
    const X = C.createClubResolver(bad)
    is(X.getAllClubs(), [])
    is(X.searchClubs('arsenal'), [])
    is(X.getClubStorageValue('arsenal'), null)
  }
})

// =====================================================================================================================
section('14. getClubStorageValue: what a NEW selection saves')
test('the 19 legacy clubs save their legacy code, the other 77 save their canonical id, and every value resolves back', () => {
  let legacy = 0
  let ids = 0
  for (const c of clubs) {
    const expected = c.legacy[0] || c.id
    is(C.getClubStorageValue(c.id), expected, c.id)
    is(C.getClubId(expected), c.id, `round trip ${c.id}`)
    c.legacy.length ? legacy++ : ids++
  }
  is([legacy, ids], [19, 77])
})
test('any lookup format maps to the same storage value; folder typos never leak into storage', () => {
  for (const v of ['arsenal', 'ars', 'ARS', 'Arsenal FC', ' Arsenal ']) is(C.getClubStorageValue(v), 'ARS', v)
  is(C.getClubStorageValue('Roma'), 'roma')
  is(C.getClubStorageValue('hambuger-sv'), 'hamburger-sv')
  is(C.getClubStorageValue('Hamburger SV'), 'hamburger-sv')
  is(C.getClubStorageValue('bayern-leverkusen'), 'LEV')
  is(C.getClubStorageValue('sunderland'), 'sunderland')
})
test('unknown clubs, ambiguous words, provider codes and non-strings give null', () => {
  for (const v of ['Wolves', 'Milan', 'Paris', 'T1', 'T123', '', '   ', null, undefined, 42, {}]) is(C.getClubStorageValue(v), null, String(v))
})

// =====================================================================================================================
section('15. Pickers.jsx guarantees (static checks; behaviour is covered by the browser click-through)')
test('CLUBS_LIST, LeaguePicker and CountryPicker are unchanged; ClubPicker keeps its props', () => {
  const p = read('Pickers.jsx')
  truthy(p.includes("export const CLUBS_LIST=['ARS','CHE','LIV','MUN','MCI','TOT','RMA','BAR','BAY','PSG','JUV','MIL'];"))
  truthy(p.includes('export function ClubPicker({value,onChange}){'))
  truthy(p.includes('export function LeaguePicker({value,onChange}){') && p.includes('export function CountryPicker({value,onChange}){'))
})
test('legacy-safe selection logic: compare by canonical club, never write on re-select, save only via getClubStorageValue', () => {
  const p = read('Pickers.jsx')
  truthy(p.includes('const pick=c=>{if(sel&&sel.id===c.id)return;const v=getClubStorageValue(c.id);if(v)onChange(v)};'), 'pick() guard')
  is((p.match(/onChange\(/g) || []).length >= 1, true)
  const body = p.slice(p.indexOf('export function ClubPicker'), p.indexOf('export function LeaguePicker'))
  is((body.match(/onChange\(/g) || []).length, 1, 'ClubPicker calls onChange in exactly one place')
  truthy(!/useEffect/.test(body), 'no effect can write on mount')
  truthy(body.includes('const on=!!sel&&sel.id===c.id;'), 'selected tile is decided by canonical club, so ARS / ars / arsenal all highlight Arsenal')
  truthy(!body.includes('value===c'), 'no raw string comparison of the stored value')
})
test('Popular is the default view, All is paginated, and logos are lazy-loaded originals', () => {
  const p = read('Pickers.jsx')
  truthy(p.includes("?'popular':sel.league"), 'default chip is popular unless the saved club lives elsewhere')
  const page = Number((p.match(/const PAGE=(\d+);/) || [])[1])
  truthy(page > 0 && page < 96, `page size ${page} is smaller than the full list`)
  truthy(p.includes("setChip(c.id);setQ('');setLim({k:'',n:PAGE})") && p.includes("setQ(v);setLim({k:'',n:PAGE})"), 'leaving a view (chip or search change) resets pagination to one page')
  truthy(p.includes('<Crest k={c.id} s={40}/>'))
  truthy(read('ui.jsx').includes('loading="lazy"'))
})

// ---- report -------------------------------------------------------------------------------------------------------
const groups = [...new Set(results.map((r) => r.group))]
for (const g of groups) {
  const rs = results.filter((r) => r.group === g)
  console.log(`${rs.every((r) => r.ok) ? 'PASS' : 'FAIL'}  ${g}  (${rs.filter((r) => r.ok).length}/${rs.length})`)
  for (const r of rs) console.log(`        ${r.ok ? '\u2713' : '\u2717'} ${r.name}`)
}
const failed = results.filter((r) => !r.ok)
if (failed.length) {
  console.log('\nFAILURES')
  for (const r of failed) console.log(`  [${r.group}] ${r.name}\n    ${String(r.err && r.err.message).split('\n').slice(0, 6).join('\n    ')}`)
}
console.log(`\n${results.length - failed.length}/${results.length} tests passed, ${checks} individual checks`)
process.exit(failed.length ? 1 : 0)
