# Tiffin

Tiffin is a games platform for cafes and restaurants. Guests scan a QR code on their table, play short solo, duo and group games while they wait for food, and earn **studs** that the cafe swaps for real treats (a cookie, a coffee, a side). Any cafe can sign up, configure its games and rewards, and print table QR cards. It is one platform for many venues, not a white-label app for a single restaurant.

Tagline: *Small games between bites.*

## Goal

Build the whole platform in this one Next.js app:

1. **Marketing site** (`/`): the landing page. Done as the first step.
2. **Player app** (planned, `/play`, `/t/[tableCode]`): a mobile-first PWA opened from the table QR. Guests play straight away with no sign-up; signing up (phone OTP or Google) keeps their studs, streaks and history. Guest sessions merge into the account on sign-up.
3. **Business console** (`/console`, first version Dec 2026): venue registration, tables and QR cards, which games are on, studs per run, rewards and their stud prices, daily caps, staff redemption, weekly stats. Built so far: overview (example numbers), redeem, games and studs per run, rewards and daily cap, tables with printable QR cards, settings. Until the database exists, settings live on the device in `src/lib/play/venue-config.ts` (`useVenueConfig`, `saveVenueConfig`) and the player app on the same device reads them, so the demo table follows the console. With the server on (see "Backend" below) the console signs staff in at `/console/login`, creates their cafe on first sign-in, saves settings through `/api/console/config`, confirms guests' codes and shows the last 7 days from the database. The console takes only a light brand touch: its page titles are Bungee, section headings are not.
4. **Platform admin** (planned, `/admin`): venues, abuse review, game catalogue.

### Product rules (do not break)

- **Studs are never bought, sold, wagered or cashed out.** Play is always free. This keeps Tiffin an online social game under India's Promotion and Regulation of Online Gaming Act, 2025. Prizes for top leaderboard spots need a legal check first.
- Studs are earned and spent **per venue**. A **visit** is the 3 hours after a table scan; all earning happens inside a visit, with per-visit caps.
- Rewards are redeemed with a 4-digit code that staff confirm.
- Weekly streaks with 2 freezes per 12 weeks. Guest tiers at a venue: Regular (3 visits), Local (10), Legend (25).
- Everyone earns something on every run. Rankings are a bonus, not the only reward.
- Personal data follows India's DPDP Act, 2023: collect the minimum (phone or Google, display name).

### Games (launch set)

Picked from what people actually play most on the Play Store, App Store and web game sites (research and sources: `docs/games-research.md`).

Solo: Sky Stack (id `brick-stack`), Timber, Block Fit, Daily Blocks (id `daily-brick`). Duo, two thumbs on one phone: Air Hockey, Tap Tug, Quick Draw, Four Up. Group, pass-and-play for 2 to 4: Ludo, Snakes & Ladders. Imposter and Most Likely To were dropped (Dec 2026): card-dealing and party-prompt games don't land at a cafe table. Plus **Table Cup**, a multi-game table tournament joined with a 4-letter room code (no I, L or O in codes).

Each game is an original take on a proven genre: copying a classic's rules is fine (Ludo, Snakes & Ladders are public-domain board games), but never copy a specific existing game's name, art, characters or levels. Games share one interface so scores can be replayed and checked on the server: `init(seed)`, `onInput(event)`, `result()`. Rounds last 1 to 3 minutes and must work one-thumb on a phone.

### Backend (Dec 2026)

Om's stack, chosen to keep costs near zero so games stay free: **Postgres on Neon** (project `tiffin`, branch `production`), **Drizzle** as the ORM, **Better Auth** on our own database for sign-in, and **Next.js route handlers** as the API. No separate backend.

- `NEXT_PUBLIC_TIFFIN_BACKEND=on` plus `DATABASE_URL` and `BETTER_AUTH_SECRET` (Vercel env vars, never in the repo) switch the app to the server. Without them every screen runs in the on-device demo mode as before (`src/lib/backend.ts`).
- Schema: `src/server/db/schema.ts`. Migrations: `drizzle-kit generate` writes SQL to `drizzle/`; apply it to Neon by hand (Neon console or MCP), then `drizzle/seed-demo.sql` seeds the public demo cafe (Copper Kettle, table CK07, `demo = true` so guests can confirm their own codes there).
- Stud rules run on the server in `src/server/core/players.ts`, using the same pure functions as the device (`src/lib/play/economy.ts`). Every stud change locks the player's row in a transaction and writes the `ledger`.
- Accounts: everyone is a Better Auth `user`. Guests get an anonymous account on first use (no personal data); staff use email and password; `venue_members` links staff to a cafe. When a guest signs in for real, `mergeGuest` moves their studs. Google sign-in for guests (button on `/play/me`) switches on with `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (set in Vercel, Production, Dec 18); the Google OAuth client's redirect URI is `https://playtiffin.vercel.app/api/auth/callback/google`; phone OTP needs an SMS provider and isn't wired.
- Presence checks (Dec 18, Om picked these three; `src/server/core/presence.ts`): (1) each table QR carries `?k=`, an HMAC of the table code with `venues.table_secret`; no key or a wrong key pays nothing, and "Make new QR codes" in Tables & QR makes a new secret. (2) When the cafe sets its map pin in Settings (`venues.lat/lng/radius_m`), check-in asks the phone for its position; outside the radius (plus up to 100 m of reported accuracy), or with location refused, the visit starts with `verified = false` and plays without studs until a later scan passes. (3) Treats need a real account (Google): anonymous guests get `need: "signin"` from redeem. The demo cafe (`demo = true`) skips all three. Migration `drizzle/0001_presence.sql`, applied to Neon Dec 18.
- Spend card (Dec 18, Om): `src/server/core/spend.ts`. Each visit gets a 4-digit `bill_code`; staff type it with the bill total on Console > Spend card. Rupees fill `spend_cards` across visits (new cards start with a head start, default 20%); a full card means the cafe's treat, handed over at once. One bill per verified visit, a per-bill ceiling, an undo for the latest bill, a log in `spend_entries`. Spend never turns into studs. Rules live in `venues.spend_card`.
- Monthly leaderboards (Dec 18, Om): `src/server/core/boards.ts`. A board per solo game (best score) plus "overall" (studs from games), per cafe and IST month, from runs in verified visits only. The cafe sets a prize and winners per board in `venues.board`; staff mark prizes given (`prize_claims`). Guests see `/play/leaders`. Scores are still trusted as sent, so server score checks matter before prizes get big. Migration `drizzle/0002_spend_boards.sql`, applied to Neon Dec 18.
- Score checks (Dec 18, Om): `src/server/core/checks.ts`. Pressing Play calls `/api/play/start`, which issues a one-use ticket with the seed (daily puzzles get the day's IST seed). The finished run posts the ticket and the host's full input log; the server replays the sim and uses its own score, and the run must not finish faster than its ticks take in real time. Runs that fail (`runs.checked = false`, reason in `check_note`) pay no studs, set no best and stay off leaderboards. Board games (Ludo, Snakes & Ladders) aren't sims: ticket plus 20 s minimum. Keep sims to + - * / and Math.sqrt so phone and server agree. Migration `drizzle/0003_score_checks.sql`, applied to Neon Dec 18.
- API: `/api/play/*` (state, check-in, run, redeem, cancel, name, leave, confirm-demo) and `/api/console/*` (config, codes, confirm, overview, venue, me, presence, bills, boards) and `/api/play/boards`, `/api/play/start`. Helpers in `src/server/http.ts`.
- The client store (`src/lib/play/store.ts`) and venue config (`src/lib/play/venue-config.ts`) keep the same hooks in both modes; actions return promises.
- Neon Realtime (live SQL queries) is on for the branch and is the plan for live multiplayer rooms and Table Cup. Neon object storage is on too, for later (cafe logos).

### Mobile app (`mobile/`, Dec 2026)

An optional Expo app (SDK 58, expo-router, TypeScript) for guests who come back: one wallet for all their cafes, a built-in QR scanner, reminders, and studs that survive a lost browser tab. The web player app stays the front door; nothing may require the app.

- Its own pnpm project with its own lockfile. The root `tsconfig.json` and ESLint skip it. In `mobile/`: `pnpm start`, `pnpm typecheck`, `pnpm lint`, `pnpm run doctor`.
- **Never build APKs or IPAs on a dev machine (Om). Always EAS**: `pnpm build:dev`, `pnpm build:preview`, `pnpm build:production`. EAS project `@zudlab/tiffin`, id in `mobile/app.json`, profiles in `mobile/eas.json`, app id `com.zudlab.tiffin`.
- Aliases: `~/` is `mobile/src`, `@/` is this repo's `src`. The app imports shared code (stud rules, API types, games) instead of copying it, so a change in `src/lib/play` or `src/games` changes the app too. `metro.config.js` makes shared files use the app's own packages.
- It always talks to the server (`EXPO_PUBLIC_API_URL`, default the live site); there is no on-device demo mode. State is in `mobile/src/lib/store.ts`, sessions in the phone's secure storage (`@better-auth/expo`, scheme `tiffin://`).
- **Games run in an Expo DOM component** (`mobile/src/features/game/game-dom.tsx`): the same canvas host, boards and sims as the web, bundled for offline use, so scores replay on the server. Everything around the game is native. Run `pnpm game-assets` in `mobile/` after changing board styles or sounds: it rebuilds `features/game/generated/`.
- Design tokens are repeated in `mobile/src/theme/index.ts`; keep them in step with `globals.css`. Components are in `mobile/src/ui/`.
- Server side for the app: `/api/play/handoff` and `/api/play/claim` move a guest's studs between phones (`src/server/core/account.ts`, a signed 15-minute token), `/api/play/delete-account` (the app stores require it), and `/.well-known/assetlinks.json` and `apple-app-site-association`, which answer 404 until `ANDROID_CERT_SHA256` and `APPLE_TEAM_ID` are set. `scripts/test-handoff.ts` checks these against a local server.
- Reminders are local notifications planned on the phone (`features/me/reminder-plan.ts`): off by default, two a week at most, 10:00 to 20:00. There is no push server.
- Set `site.app` in `src/lib/site.ts` once the app is in a store; the "Tiffin has an app" card on `/play/me` then shows.

### Planned architecture

- Next.js (this repo) for the site, player PWA, console and admin.
- A TypeScript API (route handlers first; split into Hono or Fastify if needed).
- Realtime rooms for duo and group games (Cloudflare Durable Objects or Socket.IO).
- Postgres (Neon) for venues, players, visits, runs, studs ledger and rewards; Redis (Upstash) sorted sets for leaderboards; R2 or S3 for assets.
- Auth: phone OTP plus Google; guest sessions first.
- Billing for venues: Razorpay.
- Anti-cheat: server-issued seeds, input logs replayed on the server, per-visit stud caps, rate limits.

The full plan, game research and data model live in the Tiffin plan doc; the brand lives in the Tiffin design system. Ask the owner for the links if needed.

## Brand and design system

The brand is built from toy bricks: coral, lemon and sky blue on a warm paper ground, big tight black headlines, and brick buttons with a darker 4px bottom lip that shrinks when pressed. Never use the word LEGO or imitate any toy maker's marks; say "bricks" and "studs".

**The brick look is for the brand only**: the landing page, marketing and light accents in the player hub and console chrome. **Games never use it.** Each game is drawn in the natural, familiar look of its genre (a forest for Timber, an arcade table for Air Hockey, a printed board for Ludo), with its own colours. Shared game drawing helpers are in `src/games/core/paint.ts` (gradients) and `src/games/board/kit.tsx` (dice, setup, winner banner).

- Tokens and component classes are in `src/app/globals.css`: colours (`--ground`, `--surface`, `--ink`, `--brick-blue|yellow|coral` and their `-deep` partners, `--action`), lips (`--lip-*`), `--lift`, and the `tf-` component classes (`tf-btn`, `tf-chip`, `tf-tile`, `tf-studs`, `tf-code`, `tf-board__row`, `tf-streak__tier`, `tf-progress`, `tf-rail`). Tailwind utilities map to the same tokens (`bg-ground`, `text-muted-foreground`, `bg-blue`, and so on). Use them; do not hard-code new colours.
- Light and dark themes: `<html data-theme="dark">`, set by the theme switch (`src/lib/theme.ts`), light by default.
- Type (Om's pick, Dec 2026): **Bungee** for headings (`--font-heading`; one weight, caps by design, no negative tracking) and **Space Grotesk** for body text (`--font-sans`). An unlayered rule in `globals.css` puts every h1 to h3 in Bungee, so Tailwind weight and tracking classes on headings don't apply. Geist Mono stays for room and redemption codes. Games are not brand: anything inside `.tf-game-surface` (the game canvas and React game boards) uses `--font-game` (Geist), and Pixi games read their font from that element. Numbers use tabular numerals (`tf-num`).
- Corners: 4px for buttons and chips, 6px cards, 12px tiles, 28px app icon. Round shapes are for studs only.
- Mode colours are fixed: solo is blue, duo is coral, group is yellow.
- White text is only allowed on `--action` (#2a62e0). Yellow and coral buttons take ink text.
- Voice: short, warm, a little cheeky. Sentence case. Numbers beat adjectives ("3 more visits for a free coffee").
- **UI components come from shadcn registries** (shadcn CLI 4, `components.json`). Add with `pnpm dlx shadcn@latest add @<registry>/<item>`. In use: Magic UI (`@magicui`: blur-fade, marquee, animated-list, number-ticker, dot-pattern), React Bits (`@react-bits/RotatingText-TS-TW`), Aceternity (`@aceternity/glowing-effect`, recoloured to the brick palette). shadcn's theme variables (`--background`, `--primary`, `--muted-foreground`, ...) are mapped onto the Tiffin tokens in `globals.css`, so registry components inherit the brand. Use `text-muted-foreground` for secondary text.
- Registry code is copied into `src/components/ui/` and is ours to edit. With Cache Components on, nothing may call `Math.random()` or `Date.now()` during render (it breaks prerendering); make such values deterministic or move them into effects.
- Landing layout rule: one continuous ground, no hard borders or alternating background bands between sections. Separate sections with space, and use soft tint fields that straddle section edges.
- **3D bricks without a 3D library** (`src/components/bricks/`): `geometry.ts` projects boxes and stud cylinders orthographically (camera yaw -24°, pitch 27°, taken from the brand reference's Brick Studio) and `brick-scene.tsx` draws them as SVG polygons in painter's order. `BrickScene`/`Brick3D` are pure, so they render on the server with no client JS. `Imprint` prints text on a brick's front face with an affine `matrix()`. `brick-button.tsx` is the 3D call-to-action. Prefer these over flat coloured squares. If this look ever moves to real 3D (Three.js), keep the same camera.
- The hero phone is Magic UI's iPhone mockup (`src/components/ui/iphone.tsx`, extended to take live `children`), wrapped by `src/components/landing/phone.tsx` with a status bar. Size it by width only; it keeps its 433:882 proportions.
- Logo files are in `public/brand/`; the mark is also a React component in `src/components/logo.tsx`.

## Working in this repo

- Package manager: **pnpm**. `pnpm dev`, `pnpm build`, `pnpm lint`.
- Next.js 16 with the App Router, `src/` directory, Cache Components and Partial Prefetching on (see `next.config.ts`). Tailwind CSS v4.
- Live at https://playtiffin.vercel.app (renamed from tiffin-weld on Dec 18). Site-wide constants (name, URL, contact email) are in `src/lib/site.ts`. The domain and email are placeholders until the domain is registered.
- Keep `pnpm lint` and `pnpm build` clean before pushing. Deploys go to Vercel.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
