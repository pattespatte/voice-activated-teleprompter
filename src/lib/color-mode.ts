// Color-mode preference (light / system / dark) kept apart from the resolved
// mode that drives the DOM: "system" resolves through the media query and keeps
// following it live, while an explicit light/dark choice overrides the system
// until changed. With no stored choice the preference defaults to "dark" so the
// app keeps its shipped dark-only look. The light palette is scoped behind the
// is-color-light class on <html> (is-* classes survive PurgeCSS) so light/dark
// compose with any future theme classes. The localStorage key must stay in
// sync with the inline flash-guard script in index.html <head> and with
// navbarSlice's setColorMode reducer.

export const COLOR_MODE_STORAGE_KEY = "teleprompter-color-mode"

export type ColorMode = "light" | "dark"
export type ColorModePreference = ColorMode | "system"

const DARK_THEME_COLOR = "#090a0c"
const LIGHT_THEME_COLOR = "#ffffff"

const prefersDark = window.matchMedia("(prefers-color-scheme: dark)")

/** Stored preference, or null when missing or invalid. */
function storedColorMode(): ColorModePreference | null {
  const stored = localStorage.getItem(COLOR_MODE_STORAGE_KEY)
  return stored === "dark" || stored === "light" || stored === "system"
    ? stored
    : null
}

function systemMode(): ColorMode {
  return prefersDark.matches ? "dark" : "light"
}

export function resolveMode(preference: ColorModePreference): ColorMode {
  return preference === "system" ? systemMode() : preference
}

/**
 * Applies the resolved mode to <html> (the is-color-light class scopes the
 * light palette; PurgeCSS safelists is-* classes) and the browser chrome.
 */
export function applyColorMode(mode: ColorMode): void {
  document.documentElement.classList.toggle("is-color-light", mode === "light")
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )
  if (meta) {
    meta.content = mode === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
  }
}

/** Restores before mount: stored choice, else dark (the shipped default). */
export function restoreColorMode(): ColorModePreference {
  return storedColorMode() ?? "dark"
}
