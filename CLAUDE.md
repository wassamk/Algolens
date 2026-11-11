# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Two independent npm projects; there is no root `package.json` and no workspace tooling. Install and run commands separately in each directory.

- `backEnd/` — Express 5 + Mongoose (MongoDB) REST API, ESM (`"type": "module"`). Entry: `backEnd/index.js`, listens on hardcoded port 4000.
- `frontEnd/` — React 19 + TypeScript + Vite 8 app. Early stage: `src/App.tsx` is a temporary backend connection check and `src/components/` holds page stubs.

## Frontend ↔ backend

- The frontend calls the API cross-origin (no Vite proxy). The backend's CORS policy allows `CORS_ORIGIN` (default `http://localhost:5173`) with credentials; if Vite runs on another port, update `CORS_ORIGIN` in `backEnd/.env`.
- `frontEnd/.env.development` sets `VITE_API_URL` (default `http://localhost:4000/api/v1`); override in `.env.development.local`.
- All requests go through `src/lib/api.ts`: `api<T>(path, { method, body })` sends `credentials: 'include'`, attaches the in-memory access token, refreshes once on a 401 and throws `ApiError` (`status`, `code`, `message`, `fields`) for the backend's error shape. Never store the access token in `localStorage`; on app start call `restoreSession()`, which uses the refresh cookie.
- `.claude/launch.json` defines `backend` (port 4000) and `frontend` (port 5173) launch configs.

Requirements come from the project SRS and ERD (kept outside the repo). Code comments cite SRS requirement IDs (`UAM-6`, `CAT-7`, `ADM-8`, `SEC-7`, `BR-6`, …); keep doing that when implementing a requirement.

## Commands

Backend (`backEnd/`):
- `npm run dev` — `node --watch index.js`. No build step.
- The server blocks at startup until MongoDB is reachable (top-level `await` in `models/index.ts`); if it never prints `http://localhost:4000`, the database is down.
- There is no test or lint script. `node --check <file>` catches syntax errors in the `.js` files.

Frontend (`frontEnd/`):
- `npm run dev` — Vite dev server.
- `npm run build` — `tsc -b && vite build` (type-checks via the project references in `tsconfig.app.json` / `tsconfig.node.json`, then bundles).
- `npm run lint` — ESLint flat config (`eslint.config.js`).
- `npm run preview` — serve the production build.
- There is no test runner configured.

## Backend architecture

- **Runtime:** routes, middleware and helpers are plain `.js`; models and `types.ts` are TypeScript, imported with explicit `.ts` extensions. This works only because Node 24 strips types natively — there is no TS loader or build. Keep `.ts` files to erasable syntax (no enums, namespaces or parameter properties) and use `import type` for type-only imports in files that execute.
- **Request pipeline (`index.js`):** Helmet → CORS → `/api` rate limiter → JSON body (100 kb) → `cookie-parser` → `sanitizeBody` (strips `$`/dotted keys) → `Routes/index.js` at `/api/v1` → JSON 404 → `errorHandler`. `GET /` returns a plain health string.
- **Routers (`Routes/`), all under `/api/v1`:**
  - `auth.js` → `/auth`: register, verify-email, resend-verification, login, refresh, logout, forgot-password, reset-password.
  - `me.js` → `/me`: profile/preferences, password change, account deletion; it mounts `activity.js`, so `/me/bookmarks`, `/me/feedback`, `/me/runs`, `/me/exports`, `/me/datasets` all inherit `requireAuth`.
  - `catalogue.js` → `/courses`, `/algorithms`, `/algorithms/:slug`, `/algorithms/:slug/presets`; public, with `optionalAuth` for bookmark flags.
  - `admin.js` → `/admin/*`: `requireAuth` + `requireRole('ADMIN')` on everything. Content collections use the local `crud()` helper; also users (suspend/activate), feedback, built-in datasets, stats, audit logs.
- **Errors:** throw `HttpError` (or the `badRequest`/`unauthorized`/`forbidden`/`notFound`/`conflict` helpers in `lib/http.js`) from handlers — Express 5 forwards async rejections, so no try/catch or wrapper is needed. `errorHandler` renders the SRS shape `{ error: { code, message, fields } }` and also maps Mongoose validation/cast errors and duplicate keys.
- **Input handling:** read query params through `qs()` (strings only, so `?a[$ne]=` can't inject operators), validate ids with `assertObjectId`, whitelist body fields with `pick()`, and escape user text with `escapeRegex` before building a `RegExp`.
- **Auth (`lib/auth.js`, `middleware/auth.js`):** bcrypt passwords (cost 12); 15-minute JWT access token sent as `Authorization: Bearer`; 7-day refresh token in an HTTP-only cookie scoped to `/api/v1/auth`, rotated on every refresh. Verify/reset/refresh tokens are random, stored only as SHA-256 hashes in `AuthToken`, and consumed atomically by `consumeToken`. `requireAuth` reloads the user each request, so suspension takes effect immediately. `requireVerified` gates feedback and dataset upload. Return users through `publicUser()` so `password_hash` is never sent.
- **Rate limits (`middleware/security.js`):** 100 req/min per IP on `/api`; `credentialLimiter` (5 failed attempts / 15 min per IP+e-mail, counting only 400/401 so the 423 "locked" response stays visible) on login and reset-password; `resetRequestLimiter` counts every forgot-password request, because that endpoint always answers 200. Limits are in memory and reset on restart. Account lockout (5 bad passwords → `locked_until` +15 min) is separate and stored on the user.
- **Catalogue visibility:** an algorithm is visible to learners only if it, its topic and its course are all published. Use `findVisibleAlgorithm` / `requireVisibleAlgorithmId` from `lib/catalogue.js` instead of querying `Algorithm` directly in learner-facing routes.
- **Guest access (accounts are paid, no free tier):** guests see the whole catalogue, but `GET /algorithms` marks algorithms without `Algorithm.guest_access` as `is_locked`, and opening one (`/algorithms/:slug`, `/presets`) returns 401 `ACCOUNT_REQUIRED` via `assertCanOpen`. Guests get no `parameters` (`access.custom_input: false`), so they can only run presets. Any new learner-facing algorithm route must call `assertCanOpen`. Admins set `guest_access` through the algorithms CRUD.
- **Admin writes:** every create/update/delete/suspend/activate must call `audit(req, action, targetType, targetId)` from `lib/audit.js`. Deletes enforce references: courses with topics, topics with algorithms, and algorithms referenced by runs/bookmarks/feedback (BR-6) return 409.
- **Datasets (`lib/datasets.js`):** CSV upload via multer (memory, field `file`, 1 MB), parsed with `csv-parse`, limited to 500 rows / 20 columns, formula-like cells neutralised, then stored in the GridFS bucket `datasets`; `Dataset.file_ref` is the GridFS file id. `owner_id` empty means a built-in dataset. Always delete the GridFS file together with the document (`removeFile`, `removeDatasetsOwnedBy`).
- **Account deletion (`lib/users.js` `deleteUserData`):** removes the user's tokens, runs, bookmarks, exports and datasets (with files); feedback is kept with `user_id` set to null.
- **E-mail (`lib/mailer.js`):** Nodemailer over SMTP when `SMTP_HOST` is set; otherwise links are printed to the server console (and sending throws in production).

## Models

- **Database access goes through `models/index.ts`:** importing it opens the Mongoose connection with top-level `await` and exports a single `db` object of models. Routes should import `db` from there rather than defining models themselves.
- **Schema/type pattern:** each file in `models/` exports a Mongoose `Schema` plus a model built with `mongoose.models.X || model(...)`. The matching TypeScript types live in `backEnd/types.ts`, derived via `InferSchemaType`. When adding a model, update all three: the model file, `models/index.ts` (both the `db` object and the `satisfies` map), and `types.ts`.
- **Entities (13, per the ERD):** `User` (roles `LEARNER`/`ADMIN`, status `ACTIVE`/`SUSPENDED`, `locked_until`, `failed_login_attempts`, `theme`, `animation_speed`), `AuthToken` (`VERIFY`/`RESET`/`REFRESH`, TTL index on `expires_at`), `AuditLog`, `Course`, `Topic`, `Algorithm` (unique `slug`), `AlgorithmParameter`, `PresetExample` (optional `expected_output`, hidden from learner responses), `Dataset`, `SimulationRun`, `Bookmark` (unique per user+algorithm), `Export`, `Feedback` (at most one `RATING` per user+algorithm, enforced by upsert in the route).
- Collection names are Mongoose's pluralisation — e.g. `Feedback` → `feedbacks` — so check `db.X.collection.name` before querying raw collections.

## Environment

- `backEnd/.env` (untracked) holds `MONGODB_URI` (currently a local MongoDB on 27017), `MONGODB_USERNAME`, `MONGODB_PASSWORD` and `JWT_SECRET`. Optional: `MONGODB_DB` (database name, default `algolens`; the Atlas URI has no path), `DNS_SERVERS` (comma-separated; Node's resolver on this machine refuses the SRV lookup `mongodb+srv://` needs, so it is set to public DNS), `CORS_ORIGIN` (comma-separated, default `http://localhost:5173`), `APP_URL` (used in e-mail links, same default), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `NODE_ENV`. Do not copy any values into code, commits, or docs.
- There is no public admin sign-up (BR-4); the first `ADMIN` user has to be inserted directly into the database.
- Git: `.gitattributes` sets `* text=auto`. Note that `backEnd/node_modules` is partly tracked in git and shows as modified, so avoid staging it accidentally.
