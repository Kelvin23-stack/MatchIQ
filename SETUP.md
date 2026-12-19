# Live football data setup (Highlightly)

All MatchIQ football data (fixtures, scores, lineups, events, statistics, standings, players) comes from the **Highlightly Football API** through a small server function, so the secret key never reaches the browser. There is no demo mode and no built-in sample football data.

| Piece | File | Runs on |
|---|---|---|
| Server proxy (holds the key, validates requests, caches, merges pages) | `api/football.js` | Server only (Vercel Function, or the Vite dev middleware) |
| Browser data layer (cache, de-duplication, error handling) | `footballApi.js`, `dataMode.js` | Browser |
| Provider response -> MatchIQ structures | `liveData.js` | Browser |
| Provider match -> UI match adapter, multi-day hooks | `liveMatch.js` | Browser |
| Live screens | `LiveMatches.jsx`, `LiveMatchPage.jsx`, `LivePlayers.jsx`, `LiveBits.jsx` | Browser |

The endpoint path stays `/api/football`. Only the provider behind it changed.

## 1. Key and plan
Create an account at https://highlightly.net, subscribe to the **Football API** and copy your key. Do not paste it into any source file. This app uses the **direct Highlightly** base URL `https://soccer.highlightly.net` with the header `x-rapidapi-key` (the `x-rapidapi-host` header is only for RapidAPI and is not sent). Check your plan's daily quota and restrictions in the Highlightly dashboard; the Basic/Free plan has restrictions.

## 2. Find your competition ids
Ids are never hard-coded. Look them up once and put them in `HIGHLIGHTLY_LEAGUES`:
```
export HL_KEY="your_key"
curl -s "https://soccer.highlightly.net/leagues?leagueName=Premier%20League&countryName=England" -H "x-rapidapi-key: $HL_KEY"
```
Repeat for La Liga (Spain), Bundesliga (Germany), Serie A (Italy), Ligue 1 (France) and UEFA Champions League. Use the `id` of each result. Competition names and logos are then read from the API (`/leagues/{id}`), and users switch between them with the chips in Match Centre. The first id is the default.

## 3. Local development
```
npm install
cp .env.example .env     # set HIGHLIGHTLY_API_KEY and HIGHLIGHTLY_LEAGUES
npm run dev
```
`.env` is git-ignored and read by the Vite **server process** only. Open **Settings -> Data source -> Test connection** to see the configured competitions, your plan tier and the requests left today.

## 4. Deploy on Vercel
1. Put the project in a GitHub repository. The repo root must contain `package.json`, `index.html`, `vite.config.js` and the folder `api/` with `football.js` inside (exactly this name and place; Vercel only detects functions there). Everything else is flat in the same folder.
   - Uploading through the GitHub website: drag the files in, then use **Add file -> Create new file**, type `api/football.js` (the slash creates the folder) and paste the file contents.
2. In Vercel choose **Add New -> Project**, import the repo. The framework is detected as Vite (build `vite build`, output `dist`). No `vercel.json` is needed.
3. Before the first deploy, open **Environment Variables** and add (Production and Preview): `HIGHLIGHTLY_API_KEY` (mark Sensitive), `HIGHLIGHTLY_LEAGUES` (comma-separated numeric ids, first = default), and optionally `HIGHLIGHTLY_SEASON`. Do not add any `VITE_` variable for the key.
4. Deploy. Variables are only read by a new deployment, so after changing one you must redeploy.
5. Check `https://YOUR-APP.vercel.app/api/football?action=config`. It should show `"configured":true` and your league ids. Then open the app and use Settings -> Data source -> Test connection.
The proxy keeps every request under 10 seconds (it stops merging extra pages if the provider is slow), so it fits even the older Hobby function limit.

## 5. Endpoints used (all through `/api/football?action=...`)
| action | Highlightly endpoint | Used for |
|---|---|---|
| fixtures | `GET /matches?leagueId&date[&timezone&season]` | Today, Yesterday, Live, Upcoming, Finished, date picker. Pages are merged server-side until `pagination.totalCount` is reached (max 5 pages). |
| fixture | `GET /matches/{id}` | Match page: venue, referee, **events and team statistics (inline)**, top players |
| lineups | `GET /lineups/{matchId}` | Starting XI, formation, substitutes |
| standings | `GET /standings?leagueId&season` | League table |
| leagues | `GET /leagues/{id}` | Competition name, logo, country |
| players | `GET /players?name` | Player search |
| player | `GET /players/{id}` | Profile |
| playerStats | `GET /players/{id}/statistics` | Per-competition and per-club statistics |
| h2h | `GET /head-2-head?teamIdOne&teamIdTwo` | Match page > H2H. Last ten meetings (not paginated). Ids are sorted server-side so A-v-B and B-v-A share one cache entry. TTL 6 h. |
| lastFive | `GET /last-five-games?teamId` | Match page > Form. Last five finished games of one team; called once per team (home and away are independent). TTL 30 min. |
| status | `GET /leagues?limit=1` | Plan tier and quota headers (Highlightly has no status endpoint) |

Anything else returns 400. All parameters are validated server-side; league ids must be in `HIGHLIGHTLY_LEAGUES`.

## 6. How the quota is protected
- **Highlightly's `/matches` takes a single date**, so there is no "live" or "next N" query. *Live* filters today's matches by state (refreshed about once a minute while that tab is open and visible). *Upcoming* and *Finished* load 3 days at a time with a "Show 3 more days" button. The Overview and Landing page scan forward day by day only until enough matches are found (max 7 requests, each cached for an hour).
- Server TTLs (`Cache-Control: s-maxage`): live 45 s, today 5 min, future dates 1 h, past dates 6 h, match detail 60 s (6 h once finished), lineups 5 min (6 h once finished), standings 1 h, leagues 24 h, player search 30 min, player profile and statistics 24 h.
- Per-instance memory cache on the server, plus a browser cache (memory + sessionStorage) with in-flight de-duplication.
- Failures are not retried automatically. After a rate-limit error the browser pauses for a minute (10 minutes after a daily-quota error). Cached data shown after a failure is labelled "cached".
- The banner above live lists shows the requests left today from the provider's `x-ratelimit-requests-remaining` header, and any plan notice returned in the response's `plan.message`.

## 7. What Highlightly does not provide (so MatchIQ does not show it)
- No per-match player ratings and no full per-match player table. The Player Stats tab shows the provider's **top players** for the match with their highlighted statistics.
- No squad lists, no top-scorer or top-assist lists, no "form" string in standings. Player Discover is a name search (3+ letters). Goal difference is computed from goals for/against.
- Team country and competition are not part of `/teams`; team logos and names come from the match data.
- Shirt numbers appear in match lineups only, not on player profiles. Venue and referee exist only on the match detail, not in lists.
- Lineups are published from about 40 minutes before kickoff; before that the lineup tab shows an unavailable state.

## 8. Verify the key is not exposed
1. `npm run build`, then `grep -r "YOUR_ACTUAL_KEY" dist` must print nothing; also `grep -ri "x-rapidapi-key" dist` must print nothing.
2. In DevTools -> Network, requests go to `/api/football?...` only. Nothing is sent to `soccer.highlightly.net` from the browser.
3. `git log -p | grep "YOUR_ACTUAL_KEY"` prints nothing and `.env` is in `.gitignore`.
If a key was ever committed or pasted somewhere public, rotate it in the Highlightly dashboard.

## 9. Still to verify with a real key
The proxy and normalisers follow the Highlightly OpenAPI spec (Football API v8.2.7) and are tested against payloads validated against that spec, **not against live responses**. Confirm on your first real responses:
- Season numbering (is `2026` the 2026/27 season?). Override it in Settings if standings come back empty.
- Statistic units: values (e.g. possession, shot accuracy) are shown exactly as returned; the spec's example for "Shots accuracy" is `0.62`.
- Substitution events: the app shows `player / substituted` without claiming which player came on.
- Lineup pitch orientation (home left-to-right) and whether `initialLineup` arrives as rows or as a flat list (both are handled).
- Which endpoints your plan includes (a 403 is shown with the provider's message).

## 10. Phase 1 scope notes
Points, accuracy, streak, XP, badges, leaderboards, community users/posts/chats and the Landing page marketing numbers are placeholders until Phase 2. They are not football data. Predictions are stored in the browser by real match id.

## 11. Match details sections
Tabs: Overview, Statistics, Lineups, Timeline, H2H, Form, Standings (`lmatch/{id}/{tab}`, ids `overview|stats|lineups|timeline|h2h|form|standings`). Code: `LiveMatchPage.jsx` (page, Overview, Timeline, Statistics) and `MatchSections.jsx` (tab bar, H2H, Form, Standings).
- Only the open tab requests data. Overview, Timeline and Statistics reuse the single `/matches/{id}` response. Opening H2H costs 1 request, Form 2, Standings 1 (each cached; revisiting a tab costs 0).
- Standings use the **match's own** competition id and season, never the Match Centre filter or the Settings season override. If the match has no season, no request is made.
- Cups and competitions without a table (provider 404/400 or empty groups) show "Standings not available", not an error.
- Matches that are unfinished, have no readable score, or do not involve the right teams are left out of H2H and Form and are never counted as 0-0.
- Statistics currently shows the previous team statistics and top players; the redesigned Match Statistics page is separate work.

## 12. Home screen and access
- Opening the site goes straight to the match feed (`#matches`). `Landing.jsx` is kept at `#landing` but nothing links to it any more.
- Open to everyone without an account: `matches`, `lmatch/*`, `players`, `lplayer/*`, `overview`. Everything else (predictions, competition, community, messages, profile, settings) sends a guest to Log in, then returns them to the page they wanted (`matchiq.returnTo` in sessionStorage).
- Predicting needs an account (`openPick` in `App.jsx`). Favourites are stored in the browser, so they work without one.
- New accounts still go through onboarding; returning users skip it and keep their saved clubs and favourites.
- The feed defaults to **All** enabled competitions (remembered as `matchiq.feedAll`). Each competition costs one request per day shown; choose a single competition in the chips to save requests.
- Header search covers today's fixtures in every enabled competition (same cached requests as the feed), favourites and competition names. Players link to the existing Player Intelligence search.

## 13. Mobile viewport rules (index.css, "Mobile viewport foundations")
- Touch devices: every text field is at least 16px (`@media (pointer:coarse)`), because iOS Safari zooms into smaller ones. Pinch-zoom stays enabled: never add `maximum-scale` or `user-scalable=no` to the viewport meta.
- `html, body { overflow-x: clip }` stops anything (slide animations, drawers) from panning the page sideways. Note: because overflow is clipped, `document.scrollWidth` can no longer be used to detect overflow; measure element rectangles instead.
- `min-h-screen` / `h-screen` use `dvh`, and `max-h-[..dvh]` is used for sheets, so layouts do not jump when browser toolbars show/hide or the phone rotates.
- Landscape notches: `body` and every fixed overlay respect `env(safe-area-inset-*)` (helpers: `.safe-sides`, `.inset-x-safe`, `.pop-right`).
- Grids with no column template get a shrinkable default column (`:where(.grid)`), and form controls may shrink (`min-width:0`). Do not put a transform/filter on a wrapper that contains `position:fixed` elements.

## 14. Design system (index.css + tailwind.config.js + ui.jsx)
- **Palette (dark):** near-black page `--bg`, charcoal layers `--bg2` / `--card`, hairlines `--line`, text `--fg` / `--mute`. Lime (`--brand`, `#A3FF12`) is reserved for actions, live state, selection and progress; everything else stays neutral. Light theme tokens are unchanged.
- **Surfaces:** `.surface-base` (card), `.surface-glow` (dark card lit from within), `.surface-hero` (the lime feature card), `.surface-live` (a match in play). Every existing `bg-card` also gets a faint top-light automatically. Radii: `rounded-2xl` = 1.25rem, `rounded-3xl` = 1.75rem (`rounded-card`, `rounded-hero` in Tailwind).
- **Controls:** `Btn` (`.btn-lime` primary, secondary outline, 44px minimum height), `Pill` / `.pill` / `.pill-on` (categories, dates, filters), `ProgressBar` (`.progress-fill`), `Surface`, `Eyebrow` in `ui.jsx`. Type helpers: `.display`, `.eyebrow`, `.num`.
- **Motion:** `live-dot`, `mascot-*`, `count-pop`, `check-in`, `confetti`, `ring-pulse`. All of it is disabled under `prefers-reduced-motion`.

## 15. Streak architecture (mock data today, Supabase later)
```
streakMock.js  (source: where the data comes from)      <- the ONLY file that knows the data is fake
streakLogic.js (rules: dates, current/longest, week, milestones, completeDay)   pure functions, no React / storage / network
streakStore.js (state: load, completeToday(), celebration, useStreak())          tiny external store, no Provider
StreakExperience.jsx / StreakCelebration.jsx / StreakMascot.jsx                  presentation only
```
- **Meaning of the numbers:** a *day streak* is consecutive days on which the user saved a **new** prediction (editing an old one does not count). Milestones (1, 3, 7, 14, 30, 100) are rules in `streakLogic.js`; "unlocked" is always computed from the best run, never stored.
- **Mock source:** seeded from the existing `ME.streak` / `ME.longest` / `WEEKS` / `RECENT` in `compData.js` (5 days ending yesterday, best 11). It is stored in this browser only (`matchiq.streak.mock.v1:<userId>` in localStorage). It is not saved to an account or synced across devices, and the UI says so.
- **Connecting Supabase later:** write an object with `{id, persistent:true, load(userId, today) -> data | Promise<data>, save(userId, data) -> void | Promise}` and call `setStreakSource(thatObject)`. `data` is `{v:1, activeDates:['YYYY-MM-DD'], longestEver, history:{weeks, recent}}` (one row per active day is enough). No component, rule or screen changes. The store already handles async sources, errors and out-of-order responses.
- **Demo tools:** `localStorage.setItem('matchiq.streakDemo','1')` and reload the Streak screen to get buttons that set any streak count, complete today, or reset (mock source only; hidden for normal users).
- **Where it is wired:** `App.jsx` calls `completeToday()` when a new prediction is saved and mounts `StreakCelebrationHost`; the header chip, Overview, Profile and the Competition card read `useStreak()`.

