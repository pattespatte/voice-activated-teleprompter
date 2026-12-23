# Architecture

Reference detail for the voice-activated teleprompter. Commands, constraints, and conventions live in [AGENTS.md](../AGENTS.md).

## Content sources

All three paths funnel into the same slice actions:

- Manual edit — paste/type into the content area (Edit mode)
- File upload — `NavBar` file input, read via `FileReader`
- URL load — `loadContentFromUrl` thunk (`src/app/thunks.ts`), shared by the "From URL" choice in the Open sheet and the `?content=<url>` query-param auto-load on mount. Validates the scheme is `http(s)`, fetches, routes by pathname extension via `hasRichTextExtension` (`.md`/`.markdown` and the ChordPro extensions load through the markdown + ChordPro pipeline), dispatches `setContent` + `resetTranscriptionIndices`. On failure (bad scheme, HTTP non-2xx, CORS/network) dispatches `setUrlLoadError`, surfaced by `UrlLoadErrorBanner.tsx` as a dismissable `role="alert"` banner. Query param stays in the address bar on success (shareable). Returns `Promise<string | null>`: `null` = success, error string = failure, so callers don't need a racy selector read.

File upload and URL load share one entry point: the navbar's **Open** button shows a sheet with "From device" (clicks the hidden `<input type="file">`, which opens the system file picker on Android, iOS and desktop) and "From URL" (reveals the URL field). `.md`/`.markdown` and ChordPro files (`.cho`, `.crd`, `.chopro`, `.chord`, `.pro`, `.chordpro` — the list is `RICH_TEXT_EXTENSIONS` in `markdown-processor.ts`) load through the markdown + ChordPro pipeline, other files as plain text.

## Navbar menu

- The hamburger toggles `.navbar-menu` between open and closed; `src/lib/use-collapsible.ts` animates the height with the Web Animations API and manages `display` inline while animating, so the closed state is genuinely `display: none`.
- The menu starts open on desktop (≥769px) and closed on phones. It collapses after a file/URL load or after saving an edit.
- On phones (≤768px) the menu sits in the navbar's flow, so an open menu pushes the content down instead of covering it; `.content-area` fills the remaining height (`flex: 1`).

## Processing pipeline

1. Ingestion — a source above populates `rawText` in `contentSlice`
2. Tokenization (`src/lib/word-tokenizer.ts`) — splits raw text into `TextElement[]` (tokens vs delimiters)
3. Markdown detection & rendering (`src/lib/markdown-processor.ts`) — auto-detects Markdown, renders with `marked`
4. ChordPro handling:
   - Paste-time `[G]`/`[C]`-style chord detection → confirm banner (`ChordProConfirmBanner.tsx`); chords are positioned above lyrics ([ChordPro chords](https://www.chordpro.org/chordpro/chordpro-chords/)); a chord attaches to the word after it whether glued (`[G]word`) or separated by a space (`[G] word`)
   - Directives routed by `stripChordProDirectives` (`markdown-processor.ts`): only `title` and structural section labels (`{start_of_chorus}`, `{start_of_verse}`, `{start_of_bridge}`, …) render as headers in the reading view. Every other metadata directive — `subtitle`, `comment`, `key`, `time`, `composer`, `year`, `capo`, … — is silent (consumed, not shown) and surfaced instead in the ℹ metadata popover (`Content.tsx`, via `parseAllMetadata`/`parseChordProDirectives`). `comment` collects every occurrence (frontmatter + mid-song cues); other keys keep the first value.
5. HTML word injection (`src/lib/html-word-injector.ts`) — clickable per-word spans
6. Rendering (`src/features/content/Content.tsx`) — display + scroll-to-word logic

## Speech matching

- `SpeechRecognizer` (`src/lib/speech-recognizer.ts`) — wraps the Web Speech API lifecycle
- `SpeechMatcher` (`src/lib/speech-matcher.ts`) — Levenshtein-based (`src/lib/levenshtein.ts`); matches spoken words to text continuing from the last recognized position rather than resetting

## Scrolling

- Unidirectional — only scrolls forward during speech; never jumps back on recognition errors
- Click navigation — clicking a word resets the transcript index to that position
- Smart positioning — centers the active word based on the scroll-offset preference (navbar slice)
- Manual mode — works without speech recognition (user can still scroll/click)

## Build

- Single self-contained HTML in `dist/` via `vite-plugin-singlefile` — CSS, JS, and assets inlined; Terser minification
- PWA: `public/manifest.webmanifest` + `public/icons/` (192/512/maskable/Apple, generated from the favicon SVG) and `public/sw.js` are copied to `dist/` verbatim. The worker precaches `index.html` and serves navigations network-first (cached copy is the offline fallback, so deploys apply immediately when online); cross-origin `?content=` fetches are never intercepted. Registration lives in `src/main.tsx`, production-only with a relative path so it resolves under the GitHub Pages subpath. Bump `CACHE` in `sw.js` when its precache list changes. While playing, `src/lib/wake-lock.ts` holds a Screen Wake Lock (acquired/released in the `startTeleprompter`/`stopTeleprompter` thunks, re-acquired on `visibilitychange` after a system release) so the phone display does not sleep mid-song; feature-detected, no-ops where unsupported.
- `vite.config.ts` custom post-build plugin: strip `crossorigin` attributes from inlined `<style>` tags
- PostCSS + PurgeCSS (`postcss.config.mjs`): class names that appear only in JS/TS (not static HTML) are stripped unless verbatim in scanned files (`index.html`, `src/**/*.{js,ts,jsx,tsx}`, `content/**/*.md`) or matching a safelist pattern. Safelist: `/^is-/`, `/^final-transcript/`, `/^interim-transcript/`, `navbar-burger`, `navbar-menu`, `navbar-brand`, `navbar-end`, `is-active`, `content`, `button`, `markdown-content`, `is-sr-only`, `/^meta-info/`, plus CSS variables/keyframes/font-face. (`.url-load-error-*` classes are safe: verbatim in `UrlLoadErrorBanner.tsx` + `index.scss`.)

## Key files

- `src/main.tsx` — React entry point with Redux provider
- `src/App.tsx` — main component, keyboard shortcuts (P = play/pause)
- `src/app/store.ts` — `combineSlices` store; sets `window.__store__` for console testing
- `src/app/thunks.ts` — start/stop recognition thunks, `loadContentFromUrl`
- `src/app/hooks.ts` — pre-typed `useAppDispatch`/`useAppSelector`
- `src/features/navbar/` — `NavBar.tsx` (controls/settings UI, Open sheet, `?content=` auto-load on mount), `navbarSlice.ts` (playback status, edit mode, font size, scroll offset, language, translation settings, `urlLoadError`), `UrlLoadErrorBanner.tsx`
- `src/lib/use-collapsible.ts` — height animation for the navbar menu
- `src/features/content/` — `Content.tsx` (display, scrolling, ℹ metadata popover), `contentSlice.ts` (raw text, speech status, transcript index, tokens, translatable placeholder text), `ChordProConfirmBanner.tsx`
- `src/features/debug/` — `DebugPanel.tsx`, `debugSlice.ts` (dev tool for simulating speech input)
- `src/index.scss` — hand-written Bulma-style SCSS
