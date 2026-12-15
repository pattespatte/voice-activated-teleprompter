# AGENTS.md

Voice-activated teleprompter: Vite + React 19 + Redux Toolkit + TypeScript SPA that auto-scrolls text as you read aloud via the Web Speech API. Based on [Julien Lecomte's original](https://github.com/jlecomte/voice-activated-teleprompter). Production build = one self-contained HTML file, plus the `public/` PWA assets (`manifest.webmanifest`, `sw.js`, `icons/`) copied verbatim to `dist/`.

## Commands

- Prefer `bun` (npm also works; repo has `package-lock.json`). Ignore `packageManager: yarn` in `package.json` — contradictory legacy metadata, no `yarn.lock` exists.
- `bun run dev` — Vite dev server (<http://localhost:5173>)
- `bun run build` — type-check + single-file prod bundle · `preview` — preview prod build
- `bun run test` — Playwright E2E (auto-starts dev server); single file: `bunx playwright test <file>`; browser: `--project=chromium|firefox|webkit`
- `bun run lint` / `lint:fix` / `type-check` / `format` (Prettier; no semicolons)

## Hard constraints

- ESLint 9 flat config (`eslint.config.js`) is active; legacy `.eslintrc.json` is unused — never rely on it.
- Never import `useSelector`/`useStore`/`useDispatch` from `react-redux`; use pre-typed `useAppDispatch`/`useAppSelector` from `src/app/hooks.ts` (ESLint-enforced).
- **No CSS framework.** Bulma-looking classes (`is-*`, `has-*`, `navbar-*`, `button`) are hand-written SCSS in `src/index.scss` mimicking Bulma naming — do NOT install Bulma; add styles to `src/index.scss` or component SCSS.
- PurgeCSS (prod only) strips class names that appear only in JS/TS: new dynamic classes must appear verbatim in scanned source or be added to the `safelist` in `postcss.config.mjs`, else they silently vanish in prod. `is-*` prefix is safelisted — keep new helper classes under it.
- Store (`src/app/store.ts`) uses `combineSlices` (not `combineReducers`); create slices via `createAppSlice` (`src/app/createAppSlice.ts`).
- Console logging only in dev: guard with `process.env.NODE_ENV === 'development'`.
- Web Speech API requires a secure context (HTTPS/localhost, not `file://`); reliable only in Chromium browsers; app tested in Chrome.

## Conventions

- Selectors `select{X}`; actions `set{X}` / `toggle{X}` / `reset{X}`; thunks `verb{Feature}`.
- Async thunks that callers branch on return a typed promise (e.g. `loadContentFromUrl` → `Promise<string | null>`, `null` = success) — no racy selector reads.
- `window.__store__` exposed on the store for speech-free console testing (README → "Silent Testing").
- TypeScript strict mode; type-only imports via `import type`.
- Keyboard: **P** toggles play/pause; screen-reader-only text uses `is-sr-only` class.

## Structure & behavior

- See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for system design: content sources, processing pipeline, ChordPro directive routing, speech matching, scrolling, build plugins, key files.
- `src/app/` — store, hooks, thunks · `src/features/{content,navbar,debug}/` — slices + components (`debug` = dev panel simulating speech input) · `src/lib/` — pure utils (`word-tokenizer`, `speech-recognizer`, `speech-matcher` (Levenshtein), `markdown-processor`, `html-word-injector`) · `test/` — Playwright tests.
- Content enters via edit/upload/URL (all funnel into the same slice actions); `?content=<url>` auto-loads on mount; failures → `setUrlLoadError` → dismissable `UrlLoadErrorBanner`.
- Pipeline order: ingest → tokenize → markdown render → ChordPro (chords above lyrics; only `title` + section-label directives render, all other metadata → ℹ popover) → word-span injection → render/scroll.
- Scrolling is unidirectional (never rewinds on recognition errors); clicking a word jumps the transcript index.
- i18n: 7 locales in `SUPPORTED_LOCALES` (`navbarSlice.ts`); auto-detect `navigator.language`, persist to localStorage as `teleprompter-language`; translatable placeholder text lives in the slices (no separate module).
