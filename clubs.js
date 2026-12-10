// clubs.js : club identity resolver. Pure and dependency-free: it reads clubs.json and nothing else.
//
// STANDALONE. No React component imports this yet. It never touches localStorage, the network or the DOM,
// and it never changes saved data: it only answers "which club does this value mean?".
//
// Accepted lookup values (case-insensitive, accents and punctuation ignored, surrounding spaces ignored):
//   canonical id        "arsenal", "hamburger-sv"
//   legacy code         "ARS", "psg", "OM"
//   display name        "Atlético Madrid", "AS Roma"
//   alias               "Man Utd", "Spurs", "Barça"
//   asset folder name   "hambuger-sv"  (the real folder, kept in `dir`)
//
// Never resolved:
//   provider team codes ("T123"), numbers, and anything that is not a string. Provider IDs are never guessed.
//   words shared by several clubs ("Milan", "Paris", "Bayern", "Real" ...). A key claimed by two clubs resolves to nothing.

import manifest from './clubs.json'

// The neutral colour data.js already uses for teams without a verified brand colour.
export const CLUB_COLOR_FALLBACK = '#7A857E'

// Picker groupings: the asset folders the artwork is filed under, labelled by country.
// These are NOT claims about a club's current league or competition.
export const CLUB_GROUPS = Object.freeze([
  Object.freeze({ id: 'premier-league', label: 'England' }),
  Object.freeze({ id: 'laliga', label: 'Spain' }),
  Object.freeze({ id: 'serie-a', label: 'Italy' }),
  Object.freeze({ id: 'bundesliga', label: 'Germany' }),
  Object.freeze({ id: 'ligue-1', label: 'France' }),
])

// Lookup-key normalisation. This MUST stay identical to clubKey() in make-clubs.mjs, which builds and validates the
// manifest with the same rules (test-clubs.mjs fails if the two ever disagree).
//   "Atlético Madrid" -> "atletico madrid"   "A.C. Milan" -> "ac milan"   "Brighton & Hove" -> "brighton and hove"
export function clubKey(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['\u2019.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// "T123" is how the app names a live provider team. It is never a club code, so it is never looked up.
const PROVIDER_TEAM_CODE = /^t\d+$/i
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/

const text = (v) => (typeof v === 'string' && v.trim() ? v : null)
const list = (v) => Object.freeze((Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x.trim()))

// Builds a resolver from a manifest object. Exported so the logic can be tested with any manifest;
// the named exports below use the real clubs.json. The manifest is only read, never modified.
export function createClubResolver(data) {
  const byKey = new Map() // lookup key -> club, or null when two clubs claim the same key (ambiguous)
  const byId = new Map()

  for (const raw of data && Array.isArray(data.clubs) ? data.clubs : []) {
    const id = raw && text(raw.id)
    if (!id || byId.has(id)) continue
    const club = Object.freeze({
      id,
      name: text(raw.name) || id,
      league: text(raw.league), // asset grouping only, NOT competition membership
      dir: text(raw.dir),
      logo: text(raw.logo),
      home: text(raw.home),
      away: text(raw.away),
      legacy: list(raw.legacy),
      aliases: list(raw.aliases),
      color: typeof raw.color === 'string' && HEX_COLOR.test(raw.color) ? raw.color : null,
      review: list(raw.review), // open review items; non-empty means "not confirmed"
    })
    byId.set(id, club)

    const keys = new Set([club.id, club.dir, club.name, ...club.aliases, ...club.legacy].map(clubKey))
    for (const key of keys) {
      if (!key || PROVIDER_TEAM_CODE.test(key)) continue
      if (!byKey.has(key)) byKey.set(key, club)
      else if (byKey.get(key) !== club) byKey.set(key, null)
    }
  }

  const getClub = (value) => {
    if (typeof value !== 'string') return null
    const raw = value.trim()
    if (!raw || PROVIDER_TEAM_CODE.test(raw)) return null
    return byKey.get(clubKey(raw)) || null
  }

  // ---- list + search (used by the club picker) --------------------------------------------------------------------
  const all = Object.freeze([...byId.values()])
  // Search ignores spaces entirely, so "1.FC Köln", "FC Koln" and "1. FC Köln" all reach the same club.
  const squash = (v) => clubKey(v).replace(/ /g, '')
  const forms = (club) => [club.name, ...club.aliases].map((s) => ({ sq: squash(s), tokens: clubKey(s).split(' ').filter(Boolean) }))
  const index = all.map((club) => ({ club, forms: forms(club), legacy: club.legacy.map(squash) }))

  // Every club that matches the query, best match first. Ambiguous words ("milan", "real") return all their clubs.
  // Rank: 0 exact name/alias/code, 1 name starts with, 2 alias or code starts with, 3 every word is the start of a word, 4 contains.
  const searchClubs = (query) => {
    if (typeof query !== 'string') return []
    const qk = clubKey(query)
    if (!qk || PROVIDER_TEAM_CODE.test(qk)) return []
    const qs = qk.replace(/ /g, '')
    const qt = qk.split(' ')
    const hits = []
    for (const e of index) {
      let s = 9
      if (e.forms.some((f) => f.sq === qs) || e.legacy.includes(qs)) s = 0
      else if (e.forms[0].sq.startsWith(qs)) s = 1
      else if (e.forms.some((f) => f.sq.startsWith(qs)) || e.legacy.some((l) => l.startsWith(qs))) s = 2
      else if (e.forms.some((f) => qt.every((t) => f.tokens.some((w) => w.startsWith(t))))) s = 3
      else if (qs.length >= 2 && e.forms.some((f) => f.sq.includes(qs))) s = 4
      if (s < 9) hits.push([s, e.club])
    }
    return hits.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name, 'en', { sensitivity: 'base' })).map((h) => h[1])
  }

  return {
    // The club record (frozen), or null when unknown, ambiguous, a provider code, or not a string.
    getClub,
    // Every club in the manifest (frozen list of frozen records), in manifest order.
    getAllClubs: () => all,
    // Clubs matching a typed query (name, alias or legacy code; accents, punctuation, case and spaces ignored).
    searchClubs,
    // The value to SAVE when a user newly picks a club: the legacy code for the 19 existing clubs, else the canonical id.
    // null for anything that is not a known club. Never used to rewrite a value that is already stored.
    getClubStorageValue: (value) => {
      const club = getClub(value)
      return club ? club.legacy[0] || club.id : null
    },
    // Canonical id, or null.
    getClubId: (value) => (getClub(value) || { id: null }).id,
    // Canonical display name. Unknown strings come back trimmed and unchanged (the same thing T[code][0] shows
    // today for an unknown code); anything that is not a string gives ''.
    getClubName: (value) => {
      const club = getClub(value)
      return club ? club.name : typeof value === 'string' ? value.trim() : ''
    },
    // Logo URL path, or null.
    getClubLogo: (value) => (getClub(value) || { logo: null }).logo,
    // Jersey URL path for type 'home' (default) or 'away', or null when the club, the file or the type is unknown.
    getClubJersey: (value, type = 'home') => {
      const t = typeof type === 'string' ? type.trim().toLowerCase() : ''
      if (t !== 'home' && t !== 'away') return null
      const club = getClub(value)
      return club ? club[t] : null
    },
    // Verified brand colour, or the neutral fallback for unknown clubs and for clubs without a verified colour.
    getClubColor: (value) => {
      const club = getClub(value)
      return club && club.color ? club.color : CLUB_COLOR_FALLBACK
    },
  }
}

const resolver = createClubResolver(manifest)

export const getClub = resolver.getClub
export const getAllClubs = resolver.getAllClubs
export const searchClubs = resolver.searchClubs
export const getClubStorageValue = resolver.getClubStorageValue
export const getClubId = resolver.getClubId
export const getClubName = resolver.getClubName
export const getClubLogo = resolver.getClubLogo
export const getClubJersey = resolver.getClubJersey
export const getClubColor = resolver.getClubColor
