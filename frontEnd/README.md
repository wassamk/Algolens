# AlgoLens web client

React 19 + Vite 8 + TypeScript, styled with Tailwind CSS v4 and daisyUI 5. It talks to the API in `../backEnd` (`VITE_API_URL`, default `http://localhost:4000/api/v1`).

## Scripts

- `npm run dev`: dev server on http://localhost:5173
- `npm run build`: type-check and build to `dist/`
- `npm run typecheck`: `tsc -b`
- `npm run lint` / `npm run lint:fix`: ESLint 9 (type-aware, with jsx-a11y)
- `npm test` / `npm run test:watch`: Vitest + jsdom

See `../CLAUDE.md` for the architecture and conventions.
