#!/usr/bin/env node
// make-clubs.mjs : builds clubs.json from the real folders under public/assets/football/.
//
// TOOLING ONLY. The app does not import this file or clubs.json yet.
//
// What it does
//   * Scans  public/assets/football/<league>/clubs/<dir>/  and records which of logo.png / home.png / away.png exist.
//   * Refreshes ONLY the file-derived fields on every run: league, dir, logo, home, away.
//     A missing jersey is omitted. Nothing is guessed or invented.
//   * Preserves everything curated that is already in clubs.json (id, name, legacy, aliases, color, nameSource, review),
//     matched by `dir`. Re-running never overwrites curated data.
//   * The SEED table below is used ONLY the first time a folder is seen. After that, edit clubs.json directly.
//   * A folder that is not in clubs.json or in SEED is added with name:null so the validator forces a decision.
//   * Entries whose folder has disappeared are KEPT and reported (use --prune to remove them).
//
// Usage
//   node make-clubs.mjs                 write clubs.json
//   node make-clubs.mjs --check         do not write; exit 1 if clubs.json is out of date
//   node make-clubs.mjs --prune         also drop entries whose folder no longer exists
//   node make-clubs.mjs --root <dir>    project root (default: the folder containing this script)
//   node make-clubs.mjs --out <file>    output file (default: <root>/clubs.json)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SCHEMA_VERSION = 1;
export const ASSET_BASE = '/assets/football';
export const LEAGUE_ORDER = ['premier-league', 'laliga', 'serie-a', 'bundesliga', 'ligue-1'];
export const NON_CLUB_DIRS = new Set(['players']);

// ---------------------------------------------------------------------------------------------------------------------
// Name normalisation used for every lookup key (ids, names, aliases, legacy codes).
// The Step 2 resolver must use exactly this function so the validator and the app can never disagree.
//   "Atlético Madrid" -> "atletico madrid"   "A.C. Milan" -> "ac milan"   "Brighton & Hove" -> "brighton and hove"
// ---------------------------------------------------------------------------------------------------------------------
export function clubKey(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['\u2019.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------------------------------------------------
// First-run curated data.
// Canonical id = folder name, except these two (approved): the folder names stay as they are in `dir`.
// ---------------------------------------------------------------------------------------------------------------------
const ID_OVERRIDES = {
  'hambuger-sv': 'hamburger-sv',
  'bayern-leverkusen': 'bayer-leverkusen',
};

// Entries flagged for human review. Nothing here is presented as confirmed.
const REVIEW = {
  'olympique-de-marseille-om': [
    'logo: not verified as the current official Olympique de Marseille crest. Confirm before presenting it as official branding.',
  ],
};

// [dir, display name, legacy codes, verified colour or null, aliases]
//  * The 19 clubs with a legacy code keep the exact display name and colour that data.js uses today
//    (validate-clubs.mjs re-checks this against data.js on every run).
//  * Every other display name is a PROPOSED name (nameSource "proposed") and is open to review.
//  * Aliases are only included when they identify exactly one club. Words shared by several clubs
//    (Bayern, Borussia, Deportivo, Madrid, Manchester, Milan, Olympique, Paris, Real, Stade, United, City ...)
//    are never aliases on their own; the validator enforces this.
//  * Colours stay null unless they are the verified colours already in data.js.
const SEED = [
  // ---- premier-league ----
  ['arsenal', 'Arsenal', ['ARS'], '#EF0107', ['Arsenal FC']],
  ['aston-villa', 'Aston Villa', [], null, ['Aston Villa FC']],
  ['bournemouth', 'AFC Bournemouth', [], null, ['Bournemouth']],
  ['brentford', 'Brentford', [], null, ['Brentford FC']],
  ['brighton', 'Brighton & Hove Albion', [], null, ['Brighton']],
  ['burnley', 'Burnley', [], null, ['Burnley FC']],
  ['chelsea', 'Chelsea', ['CHE'], '#034694', ['Chelsea FC']],
  ['coventry-city', 'Coventry City', [], null, ['Coventry']],
  ['crystal-palace', 'Crystal Palace', [], null, ['Crystal Palace FC']],
  ['everton', 'Everton', [], null, ['Everton FC']],
  ['fulham', 'Fulham', [], null, ['Fulham FC']],
  ['hull-city', 'Hull City', [], null, ['Hull']],
  ['leeds-united', 'Leeds United', [], null, ['Leeds']],
  ['liverpool', 'Liverpool', ['LIV'], '#C8102E', ['Liverpool FC']],
  ['manchester-city', 'Manchester City', ['MCI'], '#6CABDD', ['Man City', 'Manchester City FC']],
  ['manchester-united', 'Manchester United', ['MUN'], '#DA291C', ['Man United', 'Man Utd', 'Manchester Utd', 'Manchester United FC']],
  ['newcastle-united', 'Newcastle United', [], null, ['Newcastle', 'Newcastle Utd']],
  ['nottingham-forest', 'Nottingham Forest', [], null, ['Nottm Forest', 'Nottingham Forest FC']],
  ['sunderland', 'Sunderland', [], null, ['Sunderland AFC']],
  ['tottenham', 'Tottenham', ['TOT'], '#9AA7C7', ['Tottenham Hotspur', 'Spurs']],

  // ---- laliga ----
  ['athletic-club-bilbao', 'Athletic Club', [], null, ['Athletic Bilbao', 'Athletic Club Bilbao']],
  ['atletico-madrid', 'Atlético Madrid', ['ATM'], '#CB3524', ['Atletico de Madrid', 'Club Atletico de Madrid']],
  ['celta-vigo', 'Celta Vigo', [], null, ['Celta', 'RC Celta de Vigo']],
  ['deportivo-alaves', 'Deportivo Alavés', [], null, ['Alaves']],
  ['deportivo-la-coruna', 'Deportivo La Coruña', [], null, ['Deportivo de La Coruna', 'RC Deportivo', 'Depor']],
  ['elche-cf', 'Elche CF', [], null, ['Elche']],
  ['fc-barcelona', 'Barcelona', ['BAR'], '#A50044', ['FC Barcelona', 'Barca']],
  ['getafe-cf', 'Getafe CF', [], null, ['Getafe']],
  ['levante-ud', 'Levante UD', [], null, ['Levante']],
  ['malaga-cf', 'Málaga CF', [], null, ['Malaga']],
  ['osasuna', 'Osasuna', [], null, ['CA Osasuna']],
  ['racing-santander', 'Racing Santander', [], null, ['Racing de Santander', 'Real Racing Club de Santander']],
  ['rayo-vallecano', 'Rayo Vallecano', [], null, ['Rayo']],
  ['rcd-espanyol', 'RCD Espanyol', [], null, ['Espanyol']],
  ['real-betis', 'Real Betis', [], null, ['Betis']],
  ['real-madrid', 'Real Madrid', ['RMA'], '#E8E8F0', ['Real Madrid CF']],
  ['real-sociedad', 'Real Sociedad', [], null, []],
  ['sevilla-fc', 'Sevilla FC', [], null, ['Sevilla']],
  ['valencia-cf', 'Valencia CF', [], null, ['Valencia']],
  ['villarreal-cf', 'Villarreal CF', [], null, ['Villarreal']],

  // ---- serie-a ----
  ['ac-milan', 'AC Milan', ['MIL'], '#FB090B', []],
  ['ac-monza', 'AC Monza', [], null, ['Monza']],
  ['atalanta', 'Atalanta', [], null, ['Atalanta BC']],
  ['bologna', 'Bologna', [], null, ['Bologna FC']],
  ['cagliari', 'Cagliari', [], null, ['Cagliari Calcio']],
  ['como-1907', 'Como 1907', [], null, ['Como']],
  ['fiorentina', 'Fiorentina', [], null, ['ACF Fiorentina']],
  ['frosinone-calcio', 'Frosinone Calcio', [], null, ['Frosinone']],
  ['genoa', 'Genoa', [], null, ['Genoa CFC']],
  ['inter-milan', 'Inter', ['INT'], '#0068A8', ['Inter Milan', 'Internazionale']],
  ['juventus', 'Juventus', ['JUV'], '#9AA0A6', ['Juventus FC', 'Juve']],
  ['lazio', 'SS Lazio', [], null, ['Lazio']],
  ['lecce', 'Lecce', [], null, ['US Lecce']],
  ['napoli', 'Napoli', ['NAP'], '#12A0D7', ['SSC Napoli']],
  ['parma', 'Parma', [], null, ['Parma Calcio', 'Parma Calcio 1913']],
  ['roma', 'AS Roma', [], null, ['Roma']],
  ['sassuolo', 'Sassuolo', [], null, ['US Sassuolo']],
  ['torino', 'Torino', [], null, ['Torino FC']],
  ['udinese', 'Udinese', [], null, ['Udinese Calcio']],
  ['venezia-fc', 'Venezia FC', [], null, ['Venezia']],

  // ---- bundesliga ----
  ['1-fc-koln', '1. FC Köln', [], null, ['FC Koln', 'Koln', 'Cologne']],
  ['bayern-leverkusen', 'Leverkusen', ['LEV'], '#E32221', ['Bayer Leverkusen', 'Bayer 04 Leverkusen']],
  ['bayern-munich', 'Bayern Munich', ['BAY'], '#DC052D', ['FC Bayern Munich', 'FC Bayern Munchen', 'Bayern Munchen']],
  ['borussia-dortmund', 'Dortmund', ['BVB'], '#FDE100', ['Borussia Dortmund']],
  ['borussia-monchengladbach', 'Borussia Mönchengladbach', [], null, ['Gladbach', 'Monchengladbach']],
  ['eintracht-frankfurt', 'Eintracht Frankfurt', [], null, ['Frankfurt']],
  ['fc-augsburg', 'FC Augsburg', [], null, ['Augsburg']],
  ['hambuger-sv', 'Hamburger SV', [], null, ['HSV', 'Hamburg']],
  ['mainz-05', 'Mainz 05', [], null, ['Mainz', '1. FSV Mainz 05']],
  ['rb-leipzig', 'RB Leipzig', [], null, ['Leipzig']],
  ['sc-freiburg', 'SC Freiburg', [], null, ['Freiburg']],
  ['sc-paderborn-07', 'SC Paderborn 07', [], null, ['Paderborn']],
  ['schalke-04', 'Schalke 04', [], null, ['Schalke', 'FC Schalke 04']],
  ['sv-elversberg', 'SV Elversberg', [], null, ['Elversberg']],
  ['tsg-hoffenheim', 'TSG Hoffenheim', [], null, ['Hoffenheim', 'TSG 1899 Hoffenheim']],
  ['union-berlin', 'Union Berlin', [], null, ['1. FC Union Berlin']],
  ['vfb-stuttgart', 'VfB Stuttgart', [], null, ['Stuttgart']],
  ['werder-bremen', 'Werder Bremen', [], null, ['SV Werder Bremen', 'Bremen']],

  // ---- ligue-1 ----
  ['aj-auxerre', 'AJ Auxerre', [], null, ['Auxerre']],
  ['angers-sco', 'Angers SCO', [], null, ['Angers']],
  ['as-monaco', 'AS Monaco', [], null, ['Monaco']],
  ['fc-lorient', 'FC Lorient', [], null, ['Lorient']],
  ['le-havre-ac', 'Le Havre AC', [], null, ['Le Havre']],
  ['le-mans-fc', 'Le Mans FC', [], null, ['Le Mans']],
  ['losc-lille', 'Lille', ['LIL'], '#E0212A', ['LOSC Lille', 'LOSC']],
  ['ogc-nice', 'OGC Nice', [], null, ['Nice']],
  ['olympique-de-marseille-om', 'Marseille', ['OM'], '#2FAEE0', ['Olympique de Marseille', 'Olympique Marseille']],
  ['olympique-lyonnais', 'Olympique Lyonnais', [], null, ['Lyon']],
  ['paris-fc', 'Paris FC', [], null, []],
  ['paris-saint-germain-psg', 'PSG', ['PSG'], '#1E5AA8', ['Paris Saint-Germain']],
  ['rc-lens', 'RC Lens', [], null, ['Lens', 'Racing Club de Lens']],
  ['rc-strasbourg-alsace', 'RC Strasbourg Alsace', [], null, ['Strasbourg', 'RC Strasbourg']],
  ['stade-brestois-29', 'Stade Brestois 29', [], null, ['Brest', 'Stade Brestois']],
  ['stade-rennais', 'Stade Rennais', [], null, ['Rennes', 'Stade Rennais FC']],
  ['toulouse-fc', 'Toulouse FC', [], null, ['Toulouse']],
  ['troyes', 'ESTAC Troyes', [], null, ['Troyes', 'ES Troyes AC']],
];

const SEED_BY_DIR = new Map(SEED.map(([dir, name, legacy, color, aliases]) => [dir, { name, legacy, color, aliases }]));

// ---------------------------------------------------------------------------------------------------------------------
// Disk scan (exported so the validator uses the very same logic).
// ---------------------------------------------------------------------------------------------------------------------
export function scanDisk(root) {
  const base = path.join(root, 'public', 'assets', 'football');
  if (!fs.existsSync(base)) throw new Error(`Asset folder not found: ${base}`);
  const found = fs
    .readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !NON_CLUB_DIRS.has(d.name) && fs.existsSync(path.join(base, d.name, 'clubs')))
    .map((d) => d.name);
  const leagues = [...LEAGUE_ORDER.filter((l) => found.includes(l)), ...found.filter((l) => !LEAGUE_ORDER.includes(l)).sort()];
  const out = [];
  for (const league of leagues) {
    const clubsDir = path.join(base, league, 'clubs');
    const dirs = fs.readdirSync(clubsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    for (const dir of dirs) {
      const files = fs.readdirSync(path.join(clubsDir, dir));
      out.push({
        league,
        dir,
        logo: files.includes('logo.png'),
        home: files.includes('home.png'),
        away: files.includes('away.png'),
        extra: files.filter((f) => !['logo.png', 'home.png', 'away.png'].includes(f)),
      });
    }
  }
  return out;
}

export const assetPath = (league, dir, file) => `${ASSET_BASE}/${league}/clubs/${dir}/${file}`;

// ---------------------------------------------------------------------------------------------------------------------
// Build + serialise.
// ---------------------------------------------------------------------------------------------------------------------
const NOTES = {
  league:
    'Asset grouping only: the folder the artwork is filed under. It is NOT competition membership. Real membership must come from live fixture/API data.',
  id: 'Canonical internal slug. Equals dir except hamburger-sv and bayer-leverkusen. Treat as permanent once users can save it.',
  dir: 'Actual asset folder name. Asset folders are never renamed.',
  legacy:
    'Existing club codes that must keep resolving. For these clubs the app keeps writing the legacy code for now; saved data is never rewritten silently.',
  aliases: 'Only names that identify exactly one club. Words shared by several clubs are never aliases on their own.',
  color: 'Verified brand colour, or null. Never invented; the app applies its neutral fallback for null.',
  paths: 'URL paths served from the Vite public folder. home/away are omitted when the file does not exist.',
  nameSource: '"existing" = display name already used by the app. "proposed" = new name open to review. "unset" = needs a decision.',
  review: 'Open review items. An entry listed here must not be presented as confirmed.',
  providerIds: 'No provider team IDs are stored. They may only be added later from verified API data.',
  key: 'Lookup keys are produced by clubKey(): accents removed, lower-case, "&" -> "and", dots/apostrophes removed, other punctuation -> space.',
};

export function buildManifest(root, prev = null, { prune = false } = {}) {
  const disk = scanDisk(root);
  const prevClubs = prev && Array.isArray(prev.clubs) ? prev.clubs : [];
  const prevByDir = new Map(prevClubs.map((c) => [c.dir, c]));
  const diskDirs = new Set(disk.map((d) => d.dir));
  const warnings = [];
  const clubs = [];

  for (const d of disk) {
    const p = prevByDir.get(d.dir);
    const s = SEED_BY_DIR.get(d.dir);
    const e = {};
    e.id = p?.id ?? ID_OVERRIDES[d.dir] ?? d.dir;
    e.name = p?.name ?? s?.name ?? null;
    e.league = d.league;
    e.dir = d.dir;
    if (d.logo) e.logo = assetPath(d.league, d.dir, 'logo.png');
    if (d.home) e.home = assetPath(d.league, d.dir, 'home.png');
    if (d.away) e.away = assetPath(d.league, d.dir, 'away.png');
    e.legacy = p?.legacy ?? s?.legacy ?? [];
    e.aliases = p?.aliases ?? s?.aliases ?? [];
    e.color = p && 'color' in p ? p.color : s?.color ?? null;
    e.nameSource = p?.nameSource ?? (s ? (s.legacy.length ? 'existing' : 'proposed') : 'unset');
    const review = p?.review ?? REVIEW[d.dir] ?? [];
    if (review.length) e.review = review;
    clubs.push(e);

    if (!d.logo) warnings.push(`${d.league}/${d.dir}: logo.png is missing (no logo path written)`);
    if (d.extra.length) warnings.push(`${d.league}/${d.dir}: unexpected file(s) ignored: ${d.extra.join(', ')}`);
    if (!p && !s) warnings.push(`${d.league}/${d.dir}: new folder with no curated data (name:null). Fill it in clubs.json.`);
    if (d.home !== d.away) warnings.push(`${d.league}/${d.dir}: only one jersey present (home=${d.home}, away=${d.away})`);
  }

  const orphans = prevClubs.filter((c) => !diskDirs.has(c.dir));
  if (orphans.length) {
    for (const o of orphans) warnings.push(`${o.dir}: in clubs.json but its folder no longer exists${prune ? ' (pruned)' : ' (kept; use --prune to remove)'}`);
    if (!prune) clubs.push(...orphans);
  }

  const manifest = { schemaVersion: SCHEMA_VERSION, notes: NOTES, clubs };
  return { manifest, text: serialise(manifest), warnings, orphans };
}

const inline = (v) => (Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(', ')}]` : JSON.stringify(v));

export function serialise(m) {
  const notes = Object.entries(m.notes).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  const clubs = m.clubs
    .map((c) => '    {\n' + Object.entries(c).map(([k, v]) => `      ${JSON.stringify(k)}: ${inline(v)}`).join(',\n') + '\n    }')
    .join(',\n');
  return `{\n  "schemaVersion": ${m.schemaVersion},\n  "notes": {\n${notes}\n  },\n  "clubs": [\n${clubs}\n  ]\n}\n`;
}

export function readManifest(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw new Error(`Cannot parse ${file}: ${e.message}`);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
function main() {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const root = path.resolve(opt('--root') ?? path.dirname(fileURLToPath(import.meta.url)));
  const out = path.resolve(opt('--out') ?? path.join(root, 'clubs.json'));
  const check = args.includes('--check');
  const prune = args.includes('--prune');

  const prev = readManifest(out);
  const { manifest, text, warnings } = buildManifest(root, prev, { prune });
  const withJerseys = manifest.clubs.filter((c) => c.home && c.away).length;

  if (check) {
    const current = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
    if (current === text) {
      console.log(`clubs.json is up to date (${manifest.clubs.length} clubs).`);
      process.exit(0);
    }
    console.error('clubs.json is out of date. Run: node make-clubs.mjs');
    process.exit(1);
  }

  const changed = !fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== text;
  if (changed) fs.writeFileSync(out, text);
  console.log(`${changed ? 'Wrote' : 'Unchanged:'} ${path.relative(process.cwd(), out) || out}`);
  console.log(`Clubs: ${manifest.clubs.length}  |  with logo: ${manifest.clubs.filter((c) => c.logo).length}  |  with home+away jerseys: ${withJerseys}`);
  for (const l of [...new Set(manifest.clubs.map((c) => c.league))]) {
    const cs = manifest.clubs.filter((c) => c.league === l);
    console.log(`  ${l.padEnd(15)} ${String(cs.length).padStart(2)} clubs, ${cs.filter((c) => c.home && c.away).length} with jerseys`);
  }
  if (warnings.length) {
    console.log(`\nWarnings (${warnings.length}):`);
    for (const w of warnings) console.log('  - ' + w);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
