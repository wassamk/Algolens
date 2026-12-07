# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

AlgoLens is a final-year project (SZABIST): a web platform that visualizes algorithms from five core CS courses (DSA, DAA, OS, DBMS transaction management, AI/ML) step by step. Requirements live in the SRS (v1.1) and ERD (v2), both kept outside the repo except the ERD sources in `docs/erd/`. Code comments cite SRS requirement IDs (`UAM-6`, `CAT-9`, `ADM-8`, `SEC-7`, `BR-6`, …); keep doing that when implementing a requirement.

Product rules that shape the code: accounts are **paid** (no free tier; payment is not implemented yet, TBD-7), guests get limited access (see *Guest access*), and classrooms/quizzes are out of scope.

**Built:** the full REST API and data model; the web client's auth pages (login with Google and two-step codes, sign-up, e-mail verification, forgot/reset password, Security settings), home page (guest/learner/admin views) and learner/admin dashboards.
**Not built yet:** the catalogue and algorithm workspace UI, the step-trace visualization engine and course modules (planned: D3.js / Plotly.js, client-side trace generators), the Python FastAPI ML service, the dashboard section pages (`SectionPage` is a "Coming soon" placeholder) and payments.

## Repository layout

Two independent npm projects; there is no root `package.json` or workspace tooling. Install and run commands separately in each directory.

- `backEnd/` — Express 5 + Mongoose 9 REST API, ESM (`"type": "module"`). Entry `index.js`, hardcoded port 4000.
- `frontEnd/` — React 19 + TypeScript + Vite 8 SPA with React Router 7 and the React Compiler (Babel preset in `vite.config.ts`).
- `docs/erd/` — ERD sources: `erd-data.js` (the data), `algolens-erd.html` (renders it; print to PDF) and `generate-drawio.mjs` (writes the `.drawio`).
- `.claude/launch.json` — `backend` (port 4000) and `frontend` (port 5173) launch configs.

## Commands

Backend (`backEnd/`):
- `npm run dev` — `node --watch index.js`. No build step, no test or lint script; `node --check <file>` catches syntax errors in `.js` files.
- The server blocks at startup until MongoDB is reachable (see *Database connection*); if it never prints `http://localhost:4000`, the database is down. MongoDB is not a Windows service on the dev machine, so it must be started by hand after a reboot.

Frontend (`frontEnd/`):
- `npm run dev` — Vite on port 5173 with `strictPort` (fails instead of moving to 5174, which CORS would block).
- `npm run build` — `tsc -b && vite build`. Use `npx tsc -b` and `npm run lint` (ESLint flat config) to check changes; there is no test runner.

ERD (`docs/erd/`): edit `erd-data.js`, run `node generate-drawio.mjs`, then print `algolens-erd.html` to `AlgoLens-ERD-v2.pdf` with headless Edge (command in the HTML file's header comment). Mark rows added in the current version with `true` as the fourth row field. Keep the ERD in step with `backEnd/models/`.

## Frontend ↔ backend

- The frontend calls the API cross-origin (no Vite proxy). CORS allows `CORS_ORIGIN` (default `http://localhost:5173`) with credentials.
- `frontEnd/.env.development` sets `VITE_API_URL` (default `http://localhost:4000/api/v1`); override in `.env.development.local`.
- All requests go through `src/lib/api.ts`: `api<T>(path, { method, body, signal })` sends `credentials: 'include'`, attaches the in-memory access token, refreshes once on a 401 and throws `ApiError` (`status`, `code`, `message`, `fields`) for the backend's error shape. Never store the access token in `localStorage`; `AuthProvider` calls `restoreSession()` on start, which uses the refresh cookie.

## Frontend architecture

- **Auth state:** `src/auth/` — `AuthProvider` (user, loading, login, logout), `useAuth()`, and guards `RequireRole` (redirects guests to `/login` with `state.from`, UAM-12) and `GuestOnly` (sends logged-in users to `from` or their dashboard). The backend enforces the same rules; guards only decide what to show.
- **Routes (`App.tsx`):** `/` (`Home` → `Landing` for guests and learners, a short admin welcome for admins), `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback` (Google), `/learner/*` and `/admin/*`. Dashboard items with a real page are listed in `builtPages` in `App.tsx` (so far `security`); the rest render `SectionPage`.
- **Navigation:** `src/navigation.ts` is the single source for each role's dashboard items (path, label, description, icon); it drives the role nav bar, the dashboard quick links and the routes. Add a dashboard page there.
- **Data loading:** `useApi<T>(path)` in `src/lib/useApi.ts` (loading/error/data, aborts on unmount); display helpers in `src/lib/format.ts`. Shared dashboard pieces (`StatTile`, `Panel`, `QuickLinks`, `Badge`) are in `components/DashboardParts.tsx`.
- **Static content:** `src/content/courses.ts` (course contents from the SRS, shown while the DB catalogue is empty) and `src/content/plans.ts` (guest access list and the paid plan; the price is a placeholder until TBD-7 is decided).
- **Lint rule to remember:** `react-refresh/only-export-components` — a `.tsx` file that exports components must not also export plain functions or constants; put those in `src/lib/` or `src/content/`.

### Styling

- Plain CSS, no Tailwind or CSS framework. Simple light theme: tokens (`--text`, `--muted`, `--border`, `--bg`, `--surface`, `--accent`, `--warning`, `--danger`) and base styles in `src/index.css`; all layout and component classes in `src/App.css`, grouped by page with a `Responsive` section at the end.
- Reuse existing classes before adding new ones: `.btn` (`.btn-primary`, `.btn-sm`, `.btn-block`, label in `.btn-label`), `.field` / `.field-error` / `.field-hint` / `.form-error` for forms, `.auth-page` / `.auth-card`, `.panel`, `.stat-tile`, `.badge-*`, `.callout`.
- Icons: `@phosphor-icons/react`, imported by their `…Icon` names (e.g. `SignInIcon`), with `aria-hidden` when decorative.
- Pages must work at phone width (375px) without horizontal scrolling.

## Backend architecture

- **Runtime:** routes, middleware and helpers are plain `.js`; models and `types.ts` are TypeScript, imported with explicit `.ts` extensions. This works only because Node 24 strips types natively — there is no TS loader or build. Keep `.ts` files to erasable syntax (no enums, namespaces or parameter properties) and use `import type` for type-only imports in files that execute.
- **Request pipeline (`index.js`):** `dotenv/config` → Helmet → CORS → `/api` rate limiter → JSON body (100 kb) → `cookie-parser` → `sanitizeBody` (strips `$`/dotted keys) → `Routes/index.js` at `/api/v1` → JSON 404 → `errorHandler`. `GET /` returns a plain health string.
- **Routers (`Routes/`), all under `/api/v1`:**
  - `auth.js` → `/auth`: register, verify-email, resend-verification, login, refresh, logout, forgot-password, reset-password.
  - `me.js` → `/me`: profile/preferences (`PATCH /me`), password change, account deletion; it mounts `activity.js`, so `/me/bookmarks`, `/me/feedback`, `/me/runs`, `/me/exports`, `/me/datasets` all inherit `requireAuth`.
  - `catalogue.js` → `/courses`, `/algorithms`, `/algorithms/:slug`, `/algorithms/:slug/presets`; public, with `optionalAuth`.
  - `admin.js` → `/admin/*`: `requireAuth` + `requireRole('ADMIN')` on everything. Content collections use the local `crud()` helper; also users (suspend/activate), feedback, built-in datasets, stats, audit logs.
- **Errors:** throw `HttpError` (or the `badRequest`/`unauthorized`/`forbidden`/`notFound`/`conflict` helpers in `lib/http.js`) from handlers — Express 5 forwards async rejections, so no try/catch or wrapper is needed. `errorHandler` renders `{ error: { code, message, fields } }` and also maps Mongoose validation/cast errors and duplicate keys.
- **Input handling:** read query params through `qs()` (strings only, so `?a[$ne]=` can't inject operators), validate ids with `assertObjectId`, whitelist body fields with `pick()`, and escape user text with `escapeRegex` before building a `RegExp`.
- **Auth (`lib/auth.js`, `middleware/auth.js`):** bcrypt passwords (cost 12); 15-minute JWT access token sent as `Authorization: Bearer`; 7-day refresh token in an HTTP-only, SameSite=Strict cookie scoped to `/api/v1/auth`, rotated on every refresh. Verify/reset/refresh tokens are random, stored only as SHA-256 hashes in `AuthToken`, and consumed atomically by `consumeToken`. `requireAuth` reloads the user each request, so suspension takes effect immediately. `requireVerified` gates feedback and dataset upload. Return users through `publicUser()` so `password_hash` is never sent. Every way of logging in ends in `startSession(res, user)`.
- **Two-step login (e-mail codes):** when `User.two_factor_enabled`, `POST /auth/login` answers `{ two_factor_required, challenge_token }` instead of a session and e-mails a 6-digit code; `POST /auth/2fa/verify` (and `/2fa/resend`) finish it. Codes are `AuthToken` rows of type `TWO_FACTOR` with a `purpose` (`LOGIN`/`ENABLE`/`DISABLE`/`DELETE`): `token_hash` is the challenge handed to the client, `code_hash` an HMAC of the code, 10-minute TTL, 5 attempts. Use `issueCodeChallenge` / `verifyCodeChallenge` in `lib/auth.js` for any new "confirm by e-mail code" action. Settings: `/me/2fa/enable`, `/me/2fa/disable`, `/me/2fa/confirm`.
- **Google sign-in (`lib/google.js`):** server-side authorization-code flow with PKCE, no SDK. `GET /auth/google` redirects to Google (state + verifier in a 10-minute `SameSite=Lax` cookie); `GET /auth/google/callback` finds the user by `google_id`, else links by verified e-mail (clearing the password of a never-verified account), else creates a verified `LEARNER`. It answers with redirects: `/auth/callback` (the refresh cookie is set, `AuthProvider` restores the session), `/login#challenge=…` when two-step login is on, or `/login?error=…`. `password_hash` is optional: Google-only accounts set one via forgot-password, and confirm account deletion with an e-mailed code (`POST /me/delete-code`).
- **Rate limits (`middleware/security.js`):** 100 req/min per IP on `/api`; `credentialLimiter` (5 failed attempts / 15 min per IP+e-mail, counting only 400/401 so the 423 "locked" response stays visible) on login and reset-password; `resetRequestLimiter` counts every forgot-password request, because that endpoint always answers 200. Limits are in memory and reset on restart. Account lockout (5 bad passwords → `locked_until` +15 min) is separate and stored on the user.
- **Catalogue visibility (CAT-7):** an algorithm is visible only if it, its topic and its course are all published. Use `findVisibleAlgorithm` / `requireVisibleAlgorithmId` from `lib/catalogue.js` instead of querying `Algorithm` directly in learner-facing routes.
- **Guest access (CAT-9, CAT-10, BR-2):** guests see the whole catalogue, but `GET /algorithms` marks algorithms without `Algorithm.guest_access` as `is_locked` (`?guest=true` lists only open ones), and opening one (`/algorithms/:slug`, `/presets`) returns 401 `ACCOUNT_REQUIRED` via `assertCanOpen`. Guests get no `parameters` (`access.custom_input: false`), so they can only run presets. Any new learner-facing algorithm route must call `assertCanOpen`. Admins set `guest_access` through the algorithms CRUD.
- **Admin writes (ADM-9, BR-6):** every create/update/delete/suspend/activate must call `audit(req, action, targetType, targetId)` from `lib/audit.js`. Deletes enforce references: courses with topics, topics with algorithms, and algorithms referenced by runs/bookmarks/feedback return 409.
- **Datasets (`lib/datasets.js`):** CSV upload via multer (memory, field `file`, 1 MB), parsed with `csv-parse`, limited to 500 rows / 20 columns and 10 uploads per learner (BR-8), formula-like cells neutralised, then stored in the GridFS bucket `datasets`; `Dataset.file_ref` is the GridFS file id. `owner_id` empty means a built-in dataset. Always delete the GridFS file together with the document (`removeFile`, `removeDatasetsOwnedBy`).
- **Account deletion (`lib/users.js` `deleteUserData`):** removes the user's tokens, runs, bookmarks, exports and datasets (with files); feedback is kept with `user_id` set to null.
- **E-mail (`lib/mailer.js`):** Nodemailer over SMTP when `SMTP_HOST` is set (Gmail with an app password; settings in `.env.example`), with text + inline-styled HTML bodies and an SMTP check at startup; otherwise e-mails are printed to the server console (and sending throws in production).

## Models and database

- **Database connection:** `models/index.ts` calls `mongoose.connect(process.env.MONGODB_URI)` with a top-level `await`, so the connection opens when the first router imports `db` and `app.listen` waits for it. There is no `dbName` option, so the URI must name the database (`…/algolens`).
- **Database access goes through `models/index.ts`:** it exports a single `db` object of models. Routes import `db` from there rather than defining models themselves.
- **Schema/type pattern:** each file in `models/` exports a Mongoose `Schema` plus a model built with `mongoose.models.X || model(...)`. The matching TypeScript types live in `backEnd/types.ts`, derived via `InferSchemaType`. When adding a model or field, update the model file, `models/index.ts` (both the `db` object and the `satisfies` map), `types.ts`, and `docs/erd/erd-data.js`.
- **Entities (13, per ERD v2):** `User` (roles `LEARNER`/`ADMIN`, status `ACTIVE`/`SUSPENDED`, `locked_until`, `failed_login_attempts`, `theme`, `animation_speed`), `AuthToken` (`VERIFY`/`RESET`/`REFRESH`, TTL index on `expires_at`), `AuditLog`, `Course`, `Topic`, `Algorithm` (unique `slug`, `guest_access`), `AlgorithmParameter`, `PresetExample` (optional `expected_output`, hidden from learner responses), `Dataset`, `SimulationRun`, `Bookmark` (unique per user+algorithm), `Export`, `Feedback` (at most one `RATING` per user+algorithm, enforced by upsert in the route).
- Collection names are Mongoose's pluralisation — e.g. `Feedback` → `feedbacks` — so check `db.X.collection.name` before querying raw collections.
- Known quirk: `AuditLog` has a stray `log_id: { type: Number, requied: true }` field (typo, unused; `_id` is the real id).

## Environment

- `backEnd/.env` (git-ignored; template in `.env.example`) holds `MONGODB_URI` (currently a local MongoDB on 27017, database `algolens`) and `JWT_SECRET`. Optional: `CORS_ORIGIN` (comma-separated, default `http://localhost:5173`), `APP_URL` (used in e-mail links, same default), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `NODE_ENV`. Never copy values into code, commits, docs or chat output.
- MongoDB Atlas (`mongodb+srv://`) was tried: on this machine Node's DNS resolver refuses the SRV lookup even though Windows resolves it, so switching to Atlas needs `dns.setServers([...])` before connecting, the database name in the URI, and the machine's IP in Atlas Network Access.
- There is no public admin sign-up (BR-4); the first `ADMIN` user has to be inserted directly into the database.
- For manual testing, create throwaway accounts with `@example.test` addresses and delete them (and their `AuthToken` and `AuditLog` documents) afterwards; the database also holds the developers' real accounts.

## Git

- `.gitattributes` sets `* text=auto`.
- `backEnd/.gitignore` and `frontEnd/.gitignore` ignore `.env` files and `node_modules`; `backEnd/.env.example` lists the variables. Run `npm install` after cloning.
- Older commits (before the untracking commit) contain a `backEnd/.env` whose `JWT_SECRET` has since been rotated; that old value is dead, so don't rewrite history for it. If a secret is ever committed again, rotate it rather than relying on deletion.
