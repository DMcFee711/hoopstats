# HoopStats

HoopStats is a mobile-first basketball stat tracker. Log games with **Quick Tap** (live, one tap per stat) or **Manual Entry**, organize them into seasons, see averages and shooting splits, import/export CSV, print a blank paper stat sheet, and share a read-only link with family and coaches.

Live: https://gethoopstats.app/

## Tech stack

- React 19 + Vite 7
- Tailwind CSS 3 (compiled at build time via PostCSS)
- Firebase Authentication (Google and email/password sign-in) and Cloud Firestore (project `mystats-388fd`)
- Hosted on Vercel

## Data model

Each account still has one original player. That player's data is unchanged, so existing accounts and share links keep working with no migration:

- `users/{uid}/games/{gameId}` — one document per game (date, opponent, result, score, box-score stats, notes, `videoUrl`, `seasonId`). Games with no `playerId` belong to the original player.
- `users/{uid}/games/_CONFIG_` — original player's display name
- `users/{uid}/games/_SEASONS_` — original player's season list and active season

A Gameday Pass can add a second and third player (3 total). Only one player is tracked per game.

- `users/{uid}/meta/roster` — `{ playerIds, activePlayerId }`. `playerIds[0]` is always `legacy` (the original player). At most 3 ids. Rules count this document because rules cannot query a collection. It sits under `meta` so the path is a valid Firestore document.
- `users/{uid}/players/{playerId}` — extra players only (`playerId` like `p_<digits>`). Fields: `name`, `seasons`, `activeSeasonId`. Their games stay in `users/{uid}/games` with `playerId` set, so the original collection and `/?uid=<uid>` links do not move.

Gameday Pass state stays at `users/{uid}/billing/gameday` (owner read, Stripe webhook write). The same pass gates Quick Tap and adding a player past the first. Owner uid `1no0iWdpUkSCA39mQus19MdRhim2` is complimentary in both `src/lib/billing.js` and `firestore.rules`.

[`firestore.rules`](./firestore.rules) is the proposed ruleset for this model. It is **not deployed** to `mystats-388fd`. Until it is published, the app keeps reading and writing the original player exactly as before, and saving an additional player is denied. Do not run a data migration against the live project: the original player is recognized in the client by the missing `playerId`, and nothing rewrites existing game documents.

Share links (`/?uid=<uid>`) still open the original player's games. After the rules are deployed, a shared view can switch players in read-only mode. Public read of `games` is unchanged.

Local and Vercel preview hosts can open a sample roster that never touches Firestore: `/?preview=roster` (free, one player) and `/?preview=roster&pass=1` (pass, two players). `gethoopstats.app` ignores that parameter.

## Local development

Requires Node.js 20.19+ (22 recommended).

```bash
npm install
npm run dev       # start the dev server
npm run lint      # ESLint
npm run build     # production build to dist/
npm run test:rules  # Firestore rules against the local emulator (does not touch mystats-388fd)
npm run preview   # serve the production build locally
```

## Environment variables

Firebase web config is read from `VITE_FIREBASE_*` variables (see [`.env.example`](./.env.example)). Copy it to `.env.local` for local overrides. If a variable is not set, the app falls back to the built-in `mystats-388fd` config, so builds work without any env vars.

| Variable | Purpose |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Firebase web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Auth domain (e.g. `mystats-388fd.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |

Firebase web config values are not secrets; security comes from the Firestore rules.

### Gameday Pass (server-side variables)

The **Gameday Pass** ($4.99 / year) unlocks Quick Tap live tracking. Everything else stays free. Billing runs through Stripe Checkout and three Vercel Serverless Functions in [`api/`](./api): `create-checkout-session`, `create-portal-session` and `stripe-webhook`. These variables are **server-side secrets**: set them in Vercel (never prefix with `VITE_`, never commit them). Without them the app still works and checkout returns a "Billing is not configured yet" error.

| Variable | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Signing secret (`whsec_...`) of the webhook endpoint `/api/stripe-webhook` |
| `STRIPE_GAMEDAY_PRICE_ID` | Recurring price ID (`price_...`) of the $4.99/year Gameday Pass |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Firebase service account JSON (full JSON or base64) used by the Admin SDK to verify sign-in tokens and write billing state |

Alternatively to `FIREBASE_SERVICE_ACCOUNT_JSON`, set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`.

Stripe webhook events to send to `/api/stripe-webhook`: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`.

Pass state lives at `users/{uid}/billing/gameday`. Clients can read their own document but never write it; only the webhook (Admin SDK) does. Owner accounts listed in `src/lib/billing.js` always have complimentary access.

## Deployment

- **Vercel**: every push to a branch creates a preview deployment, and merges to `main` deploy to production. Security headers are set in [`vercel.json`](./vercel.json). Google sign-in uses a popup, so do not add a `Cross-Origin-Opener-Policy: same-origin` header.
- **Firebase**: any domain that serves the app must be listed under Firebase Console > Authentication > Settings > Authorized domains.
- **Firestore rules**: the rules are version-controlled here. The multi-player rules in this file are a proposal and are not deployed. Deploy only when you intend to publish them:

  ```bash
  npx firebase-tools deploy --only firestore:rules
  ```

## CI

GitHub Actions ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) runs `npm ci`, `npm run lint` and `npm run build` on every pull request and on pushes to `main`.
