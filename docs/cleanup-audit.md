# Cleanup audit — 2026-12-18

Audit for the staged cleanup pass (branch `cleanup/dead-code`). Evidence: `knip`, `depcheck`, `jscpd`, `madge` (reports in `tmp/`, gitignored — key results inlined below), verified by grepping for usages including dynamic imports, `index.html`, `public/sw.js`, config files, string-based references, `window.__store__`, and localStorage keys. Each item is rated **confidence / risk**. Removal stages follow the cleanup playbook: B = safe removals, C = consolidation, D = simplification.

Playwright's default `testMatch` is `*.spec.*`; `test/test-*.js` are plain scripts, not specs — never run by the suite.

## Baseline (safety-net status on main)

- **Build**: green — `tsc && vite build` → single-file `dist/index.html` (315 kB) + verbatim PWA assets.
- **Test suite**: 148 tests across 12 spec files (debug-panel speech simulation, ChordPro directives, markdown, mobile/responsive, URL-param load, wake-lock), run on the untouched baseline: **chromium fully green**; **webkit 11 failed / 135 total passed / 2 skipped (1.8m)** — all 11 failures are `[webkit] chordpro-directives.spec.js`, caused by a race in the shared `uploadMarkdown` helper (see §6). **Firefox is broken on this machine for environmental reasons**: the bundled `firefox-1497` build fails at headless launch (`browserType.launch: Timeout 180000ms`, `sandbox_extension_issue_file_to_process … Operation not permitted`, `RenderCompositorSWGL failed mapping default framebuffer`) — reproduced on the untouched baseline, persists after `playwright install firefox --force`, and is independent of the shell sandbox. All pre-existing, nothing to do with this cleanup. The firefox project stays configured for other machines; gates in this cleanup run chromium + webkit with the policy **"no new failures vs this baseline"**.
- **Lint: broken gate.** `bun run lint` fails with 160 errors on untouched main:
  - ~120 `no-undef` false positives in the spec files — `page.evaluate()` callbacks use browser globals (`console`, `document`, `setTimeout`, `fetch`, `requestAnimationFrame`, `getComputedStyle`, …) that the flat config's `**/*.{test,spec}.*` block does not declare.
  - ~30 errors from the four dead debug scripts listed in §1 (including all four `no-useless-escape` in `test/test-autoscroll.js:50`).
  - 8 errors from `tmp/lyrics-cdp.mjs` — gitignored but scanned; `eslint.config.js` ignores only `dist/`, `node_modules/`, itself.
  - 13 real findings in src/root: `Content.tsx:431` unused `array` param; `vite.config.ts:3` unused `resolve` import + 5 `no-explicit-any`; `store.ts:35` `(window as any)`; `contentSlice.ts:145` `as any`; `NavBar.tsx` `React.ChangeEvent`/`React.RefObject` UMD type refs + missing `setTimeout` global; missing `fetch`/`setTimeout`/`clearTimeout`/`requestAnimationFrame` in the src globals block.
  - Net effect: lint is permanently red, so new errors are invisible. **Fix in Stage B** before any removals: repair the config (globals + `tmp/**` ignore), fix the real findings, and only then trust the gate.
- **Type-check: fake green.** The `type-check` script runs `tsc --noEmit` against the root `tsconfig.json`, which is solution-style (`files: []` + project references) — references are not followed without `--build`, so it checks nothing and always passes. The `build` script's `tsc` is the same no-op. A real check (`tsc -b`) fails with two unused-variable errors (`Content.tsx:431 'array'`, `vite.config.ts:3 'resolve'`). **Fix in Stage B**: `tsc -b` in both scripts; drop nonexistent `vite.ssr.config.ts` from `tsconfig.node.json` `include`.

## 1. Dead code

### Files (high confidence, low risk — Stage B)

| File | Evidence |
|---|---|
| `test/test-autoscroll.js` | Never matched by Playwright `testMatch`; manual tokenizer simulation that drifted from `src/lib/word-tokenizer.ts` (e.g. lacks the closing-bracket guard at word-tokenizer.ts:22). knip: unused file. |
| `test/test-scroll-behavior.js` | Same — stale scroll-debug simulation, drifted tokenize copy. knip: unused file. |
| `check-aria-expanded.js` | Root one-off DevTools script from a past a11y session; referenced nowhere (README, docs, tests, src, index.html). knip: unused file. |
| `debug-scrolling.js` | Root one-off scroll-debugging script; contains a third drifted `tokenize` copy. Referenced nowhere. knip: unused file. |
| `donate.png` | Zero references repo-wide (grep; only eslint's own donate URLs inside `package-lock.json`). Leftover from upstream's donate button, never wired. |
| `.eslintrc.json` | Legacy config, unused under ESLint 9 flat config (AGENTS.md documents this); references `eslint-config-react-app` + `eslint-plugin-react`, which are not even installed (knip/depcheck: "missing dependencies"). Deleting it clears both knip findings. |
| `content/public-domain/amazing-grace.txt`, `content/speeches/keynote-demo.txt`, `content/poetry/spoken-word.txt` | Older plain-text duplicates of the `.md` versions; referenced only by the dead debug scripts. **User decision 2026-12-18: delete.** `content/public-domain/amazing-grace.md` stays — `test/url-param-load.spec.js` fetches its GitHub raw URL. |

### Code (high confidence, low risk — Stage B/C)

- **`markdownToHtml`** (`src/lib/markdown-processor.ts:575`) — zero callers (only `markdownToHtmlWithWordSpans` is used, from `contentSlice.ts:96`). Has drifted: it does **not** apply chord processing while the sync variant does. knip: unused export. Delete.
- **`markdownToHtmlSync`** (`markdown-processor.ts:590`) — zero callers; docstring says "for backward compatibility". knip: unused export. Delete.
- **`lastHighlightedIndexRef`** (`Content.tsx:75`) — write-only ref (set at :230, never read). Delete.
- **`first` class** (`NavBar.tsx:211`) — no `.first` rule exists in any stylesheet. Remove from the className.
- **Flip feature** (user decision 2026-12-18: remove) — commented-out JSX `NavBar.tsx:329–353` plus commented imports/selectors (lines 10–11, 19–20, 60–61); `flipHorizontally`/`flipVertically` reducers + `horizontallyFlipped`/`verticallyFlipped` state + selectors in `navbarSlice.ts`; the `transform: scale(…)` in `Content.tsx:404` with its selector reads. No CSS classes, no tests, no UI path — reachable only via `window.__store__` console dispatch. knip: both actions unused exports.
- **Exported-but-internal helpers** — `stripFrontmatter`, `parseFrontmatter`, `parseChordProDirectives` (`markdown-processor.ts`): used only inside the module. Un-export (keep functions).
- **Externally-unused exports** (knip; low risk): `makeStore` (`store.ts:22`, used internally only), `selectChordProRejected`/`selectChordProDismissed` (`contentSlice.ts:196–197` — `ChordProConfirmBanner.tsx` uses inline `state.content.*` reads instead), and types `AppStore`, `ContentSliceState`, `DebugSliceState`, `NavBarSliceState`. Un-export / remove the unused selector entries.

### CSS

No dead classes found — commit 932b046 already pruned dead CSS, and a sweep of class names against `src/index.scss` found no orphans (the `first` class above is the reverse case: a class without a rule). Note only: dev-only `.is-info`/`.is-success`/`.is-warning` (~35 lines) ship in the prod bundle via the `is-` safelist — left alone (safelist convention per AGENTS.md).

## 2. Unused dependencies

Verified by both knip and depcheck + grep:

- **`jsdom`** — no unit-test runner exists in this repo; zero references. Remove.
- **`baseline-browser-mapping`** — zero references. Remove.
- **`eslint-plugin-prettier`** — not imported by `eslint.config.js` (which uses only `eslint-config-prettier`) or any other config; leftover from the legacy `.eslintrc.json` era. Formatting runs via `bun run format`. Remove.
- **`@types/dom-speech-recognition`** — flagged unused because `speech-recognizer.ts:7–76` hand-declares the entire Web Speech API surface, making the package redundant. Not removed in Stage B; Stage C decides which type source survives (see §3).
- Inverse finding: **`@eslint/js`** is imported directly by `eslint.config.js` but undeclared (it works via transitive eslint deps). Declare it as a devDependency.

## 3. Duplicated logic

- **`detectLanguage` ×2** — `contentSlice.ts:37–48` vs `navbarSlice.ts:29–47` (jscpd clone). Drifted: the navbarSlice copy has the "best match" locale fallback (`fr-CA` → `fr-FR`), the contentSlice copy doesn't — so a `fr-CA` browser gets the placeholder text in `en-US` while recognition runs `fr-FR`. Proposed single home: `src/lib/locale.ts`, using navbarSlice's best-match behavior for both callers. Confidence high / risk medium (placeholder-language behavior changes for non-exact-match locales — that is the point of consolidating).
- **Web Speech API types ×2** — hand-written block `speech-recognizer.ts:7–76` vs `@types/dom-speech-recognition` (auto-included; `tsconfig.app.json` has no `types` array). Proposed resolution: delete the hand-written block and rely on the maintained package. Gate: `tsc -b` green + full test suite. Fallback if the package misses a member: keep the local block, remove the package instead. Confidence high / risk low-medium (types only, runtime untouched).
- **`tokenize` copies ×3** — inside the dead debug scripts; resolved by deleting those files in Stage B.
- `DebugPanel.tsx` simulate handlers (jscpd clone, :46–64 vs :76–99) — share a compute/dispatch/log skeleton. Dev-only tool; **skipped** (low value, would churn a working dev tool).
- `index.scss` banner geometry mirrors (`.chordpro-confirm-banner` ↔ `.url-load-error-banner`, buttons likewise) — intentional, documented ("Mirrors the ChordPro banner geometry"). **Skipped** (a shared base class adds PurgeCSS safelist risk for ~20 lines).

## 4. Obsolete workarounds, commented-out code, TODOs

- **`vite.config.ts` padding rewrites** — `fixStyleCrossorigin` applies five regexes rewriting `padding: auto !important` → `0`. Nothing in `src/`, `index.html`, or `content/` emits `padding: auto` (grep), and **verified empirically**: building with the five rewrites removed produces a byte-identical `dist/index.html`. High confidence — the rewrites are dead. Remove them in Stage B; the `crossorigin`-stripping half of the plugin stays (live — vite-plugin-singlefile emits `crossorigin` on inlined styles). Update `docs/ARCHITECTURE.md:48`.
- **`playwright.config.ts:50–63`** — commented-out browser projects (Mobile Safari, Edge, Chrome). Remove.
- **`package.json` `packageManager: "yarn@1.22.22"`** — contradicts `package-lock.json` reality; AGENTS.md carries a workaround note ("ignore it"). Remove the field, then the AGENTS.md note.
- **`tsconfig.node.json`** — `include` lists nonexistent `vite.ssr.config.ts`. Remove.
- **Stale comments** — "Detect browser language and default to pt-BR if Portuguese" on both `detectLanguage` copies; the code defaults to `en-US` (with best-match in navbarSlice). Fix alongside §3 consolidation.
- No TODO/FIXME/HACK markers anywhere in src/test/docs (grep).
- **Gate repairs** (see Baseline): `eslint.config.js` missing browser globals + `tmp/**` ignore; `package.json` scripts `tsc` → `tsc -b`; the 13 real lint/type findings listed there; the `uploadMarkdown` race fix (§6) that makes the webkit baseline deterministic.

## 5. Over-abstraction

- `makeStore` (`store.ts:22`) — single internal use; comment claims test reuse that never materialized. Keep as the RTK-conventional wrapper, but un-export (knip finding).
- `createAppSlice` (`src/app/createAppSlice.ts`, 6 lines) — mandated by AGENTS.md store conventions. Keep.
- `use-collapsible` — single consumer (NavBar) but purposeful and documented. Keep.
- `levenshtein.ts` — vendored js-levenshtein with MIT attribution. Keep (swapping in an npm dep would be worse).
- No other single-use wrappers/factories found.

## 6. Inconsistent patterns

- **`uploadMarkdown` helper race** (`test/chordpro-directives.spec.js:10–30`) — the helper's `setInputFiles` (line 12) already fires `onChange` → `handleFileUpload` → content loads **and the navbar auto-collapses**; lines 17–18 then click `button[title="Open"]` and `button[title="Upload text file"]` — vestigial clicks from the pre-open-sheet flow that only succeed if they land before the collapse. Chromium wins that race; webkit loses it, producing 11 deterministic `[webkit] chordpro-directives` failures on the untouched baseline. Fix in Stage B's gate-repair commit: drop lines 17–19 (the two clicks + the 300 ms wait) — the content is already loaded; coverage is unchanged (arguably made deterministic).
- **DebugPanel index offset** — `DebugPanel.tsx:61` dispatches the computed token index as-is, while real speech mode (`thunks.ts:115`) dispatches `index - 1`. The debug panel may run one token ahead of speech mode. **Not touched in this cleanup** (behavior); flagged for a separate decision.
- `{showChords ? "Chords" : "Chords"}` (`NavBar.tsx:376`) — identical ternary branches. Stage D micro-fix.
- `.replace(/\s+/, " ").trim()` in `speech-matcher.ts` (×3) — the replace collapses only the leading space produced by the reduce join; equivalent to `.trim()` since tokens never contain whitespace. Stage D micro-fix, low value.
- Locale list has no compile-time link between `SUPPORTED_LOCALES` (navbarSlice) and `initialTextTranslations` keys (contentSlice) — they must be kept in sync manually. Noted for a possible type-level constraint later; out of scope here.

## Needs human decision — resolved during planning (2026-12-18)

- Flip feature → **remove entirely** (git history preserves it).
- `content/*.txt` duplicates → **delete**.

## Open for the maintainer (outside this cleanup)

- DebugPanel `-1` offset question (§6).
- Possible type-level tie between `SUPPORTED_LOCALES` and `initialTextTranslations` (§6).

## Deliberately skipped (with reasons)

- Dev-only `.is-info/.is-success/.is-warning` CSS shipping in prod — safelist convention; PurgeCSS regression risk outweighs ~35 lines.
- `index.scss` banner geometry mirrors — intentional, documented.
- DebugPanel handler consolidation — dev-only tool, low value.
- `levenshtein.ts` vendoring — attributed MIT code; a new dependency would be worse.
- `makeStore` inlining — RTK convention; un-export is the minimal fix.
- `@types/dom-speech-recognition` removal — deferred to Stage C where it pairs with the type-block consolidation.
