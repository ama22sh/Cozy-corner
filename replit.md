# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### book-stacker (web)
Cozy library-themed 2D drag-and-drop puzzle game. Frontend-only (React + Vite, wouter routing, framer-motion animations, lucide-react icons, localStorage progress).

- 80 generated cabinet levels, shipped ready-made in `src/game/cabinetLevels.data.json` (read by `src/game/levels.ts`). The generator (`src/game/cabinetLevels.ts`, fixed seeds) is not run by the game: building them on the phone froze the first launch for ~9 s on an old phone. After changing the generator, run `pnpm --filter @workspace/book-stacker run levels` — but changing levels players already have shifts their progress.
- Smooth on phones (measured on two Android phones via the Expo perf log): no frosted-glass blur on touch screens; decorations pause while a book is carried (`body[data-carrying]`); the drag preview lives in a small store (`createHoverStore`, Shelf.tsx) so moving across cells redraws only the highlight; the level list uses CSS, not framer-motion, and text stars.
- Game logic & placement validation in `src/game/gameLogic.ts`, including `anyBookFits` for auto game-over when no remaining book has any legal spot
- Components: `Book`, `Shelf`, `BookTray`, `HUD`, `CompleteOverlay`, `AmbientDust`
- Pages: `Title`, `LevelSelect`, `Game`, `HowToPlay`, `Settings`
- Game state managed via `useReducer` in `pages/Game.tsx`
- Progress + settings persisted via `src/lib/storage.ts` under key `book-stacker-progress-v1`
- Theme: warm mahogany / amber / oxblood, dark only (no light mode). Optional "Ocean Blue" colour skin for the level screen and level list (Settings → Colour theme; src/skins.css, src/lib/skin.ts)
- Interaction: hybrid drag-and-drop + click-to-place. A floating ghost follows the cursor while dragging; cells highlight green for valid / red for invalid in real time. A pure tap (no movement) keeps the book held for click-to-place.
- Audio: `src/lib/audio.ts`. Sound effects are mp3s in `public/audio/sfx/`; music tracks are in `public/audio/music/` (`MUSIC_TRACKS`). The three jazz tracks are from Pixabay (Pixabay Content License: free for commercial use, no credit required): "Coffee Shop Jazz" by Alex Morgan (#564252), "Cozy Coffee" by andriih (#568234) and "Jazz Piano Fog" by ornave (#595002).
- Ambient: floating dust motes, subtle camera-breathe scaling, wooden cupboard frames with crown/base lips, books rendered with stacked-segment dividers, gradient spines, gold edge caps, and slight per-id tilt.
- `CozyRoom` background renders an SVG reading-room scene behind gameplay: warm window with mullions and curtains, flickering floor lamp halo, indoor plant, side table with steaming teacup and a small book stack, plus a vignette.
- Drag placement uses an offset-aware probe: the floating ghost is centered on the cursor, and `elementsFromPoint` is called at `(cursor - ((W-1)/2, (H-1)/2)*cellSize)` so the ghost's top-left cell index matches the placed position exactly. This eliminates the off-by-one snap for any multi-cell book.
- Keyboard: `R` rotate, `Esc` restart, `Ctrl/⌘+Z` or `U` undo

## Story Mode + Kids Mode (added)
- New routes: `/library`, `/read/:id`, `/kids`, `/kids/listen`, `/kids/quiz`
- Story content in `src/story/stories.ts` — 10 hand-written short stories across 6 categories (adventure, mystery, history, science, fantasy, motivational), 7 daily facts, and a 12-question kids quiz bank. Free vs premium stories; premium unlocked with coins.
- `pickDaily()` deterministically chooses today's story or fact from a date seed; rendered on Title and Library as "Today's pick" with a +5 coin daily claim button (streak tracked).
- `src/lib/economy.ts` — separate localStorage namespace `book-stacker-economy-v1` for coins, unlocked stories, story page progress, daily streak, and quiz stats.
- `StoryReader` shows a 3D-perspective hardcover with a parchment two-page spread, animated page-flip rotateY, drop-cap first letter, page numbers, click zones for paging on mobile, keyboard arrows, and a coin reward on first finish per story.
- `Kids` is a separate, brighter section with pastel `kids-bg`, large rounded cards, friendly typography. `KidsListen` uses the browser's `window.speechSynthesis` to narrate stories with live word highlighting; `KidsQuiz` is a 5-question fill-in-the-blank round with cheerful/correct hint sounds and a results screen awarding 1 coin per correct.
- New audio in `audio.ts`: `bookOpen` (filtered noise sweep + warm sine), `pageFlip` (high-passed noise rustle), `correct` (rising triangle arpeggio), `wrong` (gentle descending sine), plus the existing button `click` global hook.

## Backend: guests + cloud save (Phase 1)
- **Tables** (`lib/db/src/schema/players.ts`): `players`, `auth_tokens` (SHA-256 hashes only), `saves` (one JSON save per player with a `version`).
- **Schema changes**: edit the schema, `pnpm --filter @workspace/db run generate` (writes SQL to `lib/db/migrations/`, commit it), then `run migrate`. Never `push` against production.
- **Local database**: `pnpm --filter @workspace/db run dev-db` starts an embedded Postgres (PGlite) on port 5433; `artifacts/api-server/dev-local.mjs` uses it by default.
- **API** (`artifacts/api-server/src/routes/player.ts`, `config.ts`):
  - `POST /api/auth/guest` → `{ playerId, token }` (20 per IP per hour)
  - `POST /api/auth/logout`, `GET /api/me`, `DELETE /api/me` (deletes the player and their save)
  - `GET /api/save`, `PUT /api/save { data, baseVersion }` → 409 with the cloud copy if another device saved first
  - `GET /api/config` → min/latest app version, maintenance message, server time (from env vars `MIN_CLIENT_VERSION`, `LATEST_CLIENT_VERSION`, `MAINTENANCE_MESSAGE`)
- **Security**: tokens in the `Authorization` header (no cookies), helmet headers, 600 requests / 15 min per IP, 16 KB body limit (900 KB for saves, read only after sign-in), allow-list of save keys, errors never expose internals. Set `TRUST_PROXY` to the number of proxies in front: Railway alone = 2 (its edge adds two hops; tested), add 1 if Cloudflare goes in front.
- **Game side** (`artifacts/book-stacker/src/lib/cloud.ts`): signs in as a guest silently, uploads changed save keys every 30 s and when hidden; a fresh device takes the cloud copy if it has more progress. Settings → Cloud save shows status and the player ID. The packed Android game needs `VITE_API_URL` at build time; without it cloud save is off there.
- **Production**: Railway project `cozy-corner`, service `api` (US East), config in `.railway/railway.ts`; public URL https://api-production-b645a4cf.up.railway.app. Pushes to `main` that touch server files redeploy it; migrations run before each release. Database: Neon project `flat-sound-80359511` (aws-us-east-1). On Windows run `railway config plan/apply` from PowerShell with `$env:_` set to the full path of `railway.exe` (its version check fails otherwise).

## Accounts: email + password (Phase 2, part 1)
- **Tables** (`lib/db/src/schema/accounts.ts`): `password_logins` (one per player; email unique, lower-cased; scrypt hash), `email_codes` (6-digit codes, HMAC-hashed, 15 min, single use, 5 tries).
- **API** (`artifacts/api-server/src/routes/account.ts`): `GET/PATCH /api/me`; `POST /api/auth/register` (turns the signed-in guest into an account, same player), `/auth/login`, `/auth/verify-email/send`, `/auth/verify-email`, `/auth/password/forgot`, `/auth/password/reset`, `/auth/password/change`. Wrong email and wrong password answer alike; per-IP and per-email limits (10 failed logins per email per 15 min); password change/reset signs out other devices.
- **Email**: `lib/mailer.ts` sends through Resend when `RESEND_API_KEY` (+ `MAIL_FROM`) is set. Without it, development logs each email (codes visible in the server log) and production answers 503 for code emails. `CODE_SECRET` (32+ chars) is required in production.
- **Game** (`src/lib/account.ts`, `src/pages/Account.tsx`, route `/account`, entry in Settings): create account, confirm email, sign in, forgot/reset/change password, rename, sign out, delete. Signing in where both the device and the account have progress asks which to keep. Sign-out starts the device fresh as a guest.

## Server control, save checks, Google sign-in (Phase 2, part 2)
- **Age**: no age question in the game. On Google Play the target audience is **13 and over** (Play Console → App content → Target audience: 13–15, 16–17, 18+; do not tick under-13 groups), so the app stays out of the Families programme. Ads stay at content rating Teen (`MaxAdContentRating.T`, mobile/ads.tsx) and are not marked child-directed. The privacy policy should say the game is meant for players 13+. If under-13s are ever targeted, switch ads to child-directed + rating G and stop collecting emails from them. (`players.age_confirmed_at` is an old column, no longer set.)
- **`/api/config` in the game** (`src/lib/serverConfig.ts`, `components/ServerNotices.tsx`): Railway variables `MIN_CLIENT_VERSION` (blocking update screen), `LATEST_CLIENT_VERSION` (optional update note), `MAINTENANCE_MESSAGE` (note + cloud save paused). The app version is `mobile/app.json` `expo.version` (`__APP_VERSION__`). Daily rewards and lives use the server's clock when the phone's is off by 2+ minutes.
- **Save checks** (`api-server/src/lib/saveChecks.ts`): uploads with impossible values (stars > 3, coins outside 0..50M, notes outside 0..500k) or too-fast growth (coins, notes, completed levels per hour since the last save) are refused with 422 and logged with the rule.
- **Google sign-in**: table `google_logins`; `POST /api/auth/google { idToken }` (`lib/google.ts` checks the token against Google's keys, audience `GOOGLE_CLIENT_IDS`). A new Google account attaches to the signed-in player; a known one signs in (with the which-progress choice). In development, `dev-google:<id>` tokens stand in for real ones (never in production).
- **Android app** (`mobile/App.tsx`): native Google sign-in (`@react-native-google-signin/google-signin`, needs a real build, not Expo Go) with `extra.googleWebClientId` in app.json; the game asks via `postMessage` and gets a `cozy-native` event back. Store links for updates open through the app.
- **Google Cloud** (project CozyCorner-Project): Web client "Cozy Corner server" (its id is in app.json and Railway), Android client "Cozy Corner Android" for `com.cozycorner.bookstacker` with the EAS upload key's SHA-1. When the app is on Google Play, add another Android client with Play's app-signing SHA-1 (Play Console → App integrity). Sign-in screen is in Testing (test users only) until a homepage and privacy policy are added.

## Ads (AdMob)
- **Where**: rewarded ads ("Watch an ad") for +1 Life (lives card, Out of Lives, after a lost level), to double a won level's coins, for +1 power-up when one runs out or from the "Watch ad" button under the power-ups (the level clock stops meanwhile), and to claim a missed daily reward and keep the streak (only when exactly one day was missed). Full-screen ads when leaving a finished level, won or lost. A native ad on the open book on the reading stand in the home room, where the Kids Corner play tent was (`AD_PAGES` in `RoomMenu.tsx`; hidden while any popup is open; a compact row layout on phones, picture on top on tablets).
- **Rules** (`artifacts/book-stacker/src/lib/ads.ts`): max 10 rewarded a day; no full-screen ad in the first 5 finished levels, then at most every 3 levels, 4+ minutes apart, never within 2 minutes of a rewarded ad. Music and sounds pause during ads.
- **Android app** (`mobile/ads.ts`, `react-native-google-mobile-ads`): Google's consent form at launch (EEA/UK/Switzerland), ads rated Teen, "Ad privacy choices" in Settings. Bridge messages `ad-show {kind}`, `ad-privacy` and `ad-book {room, rect|null}` (the app draws the native ad over the book's pages). Needs a real build, not Expo Go.
- **AdMob**: app "Cozy Corner" (`ca-app-pub-7953563086039765~5283112534`, in the app.json plugin entry), ad units in app.json `extra.admob`. European consent message is published in AdMob → Privacy & messaging.
- **Test ads only in test builds**: development and the EAS `preview` profile (`EXPO_PUBLIC_TEST_ADS=1`) always use Google's test ads. Never tap real ads in your own app. The `production` profile (Play Store bundle) uses the real ads.
- In a browser during development a stand-in ad appears instead, so the flows can be tried.
- Before ads serve fully: link the app to its Play Store listing in AdMob (app review), and publish `app-ads.txt` on the developer website.
- **Room picture**: `public/menu_room_day.png` now has the reading stand instead of the play tent (only that corner was repainted; the rest is pixel-identical, so the tap areas still line up).

## Welcome, loading and profile
- **Welcome screen** (`pages/Welcome.tsx`, `lib/welcome.ts`): shown first until the player is signed in or picks "Play as a guest" (`cozy-welcome-done`, device-only; signing out shows it again). Sign in / Create account / Google open the Account page in "welcome mode" (`setWelcomeStart`), which returns to `/` when done. Background: `public/menu_day.png`.
- **Loading screen** (`components/LoadingScreen.tsx`): after the welcome and at every launch; waits ~2 s and for `menu_room_day.png` (max 6 s). `App.tsx` `Gate` runs welcome → loading → game.
- **Profile** (Settings → Testing, `lib/profile.ts`): picture from 12 cozy characters (`book-stacker-avatar`, cloud-saved), account name, and the player title from `playerTitle()`.
- **Expo Go sign-in** uses the local API and its local database: start it with `pnpm --filter @workspace/db run dev-db` (port 5433). Accounts there are test-only, separate from the live server.
