# HoopStats

HoopStats is a mobile-first basketball stat tracker. Log games with **Quick Tap** (live, one tap per stat) or **Manual Entry**, organize them into seasons, see averages and shooting splits, import/export CSV, print a blank paper stat sheet, and share a read-only link with family and coaches.

Live: https://hoopstats-27xz.vercel.app/

## Tech stack

- React 19 + Vite 7
- Tailwind CSS 3 (compiled at build time via PostCSS)
- Firebase Authentication (Google sign-in) and Cloud Firestore (project `mystats-388fd`)
- Hosted on Vercel

## Data model

Each user's data lives under `users/{uid}/games/{docId}` in Firestore:

- One document per game (date, opponent, result, score, box-score stats, notes, `videoUrl`, `seasonId`)
- `_CONFIG_`: player display name
- `_SEASONS_`: season list and the active season

Access is enforced by [`firestore.rules`](./firestore.rules): only the signed-in owner can write their data; anyone with a share link (`/?uid=<uid>`) can read it.

## Local development

Requires Node.js 20.19+ (22 recommended).

```bash
npm install
npm run dev       # start the dev server
npm run lint      # ESLint
npm run build     # production build to dist/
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

## Deployment

- **Vercel**: every push to a branch creates a preview deployment, and merges to `main` deploy to production. Security headers are set in [`vercel.json`](./vercel.json). Google sign-in uses a popup, so do not add a `Cross-Origin-Opener-Policy: same-origin` header.
- **Firebase**: any domain that serves the app must be listed under Firebase Console > Authentication > Settings > Authorized domains.
- **Firestore rules**: the rules are version-controlled here. Deploy changes with the Firebase CLI:

  ```bash
  npx firebase-tools deploy --only firestore:rules
  ```

## CI

GitHub Actions ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) runs `npm ci`, `npm run lint` and `npm run build` on every pull request and on pushes to `main`.
