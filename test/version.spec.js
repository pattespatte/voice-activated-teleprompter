// The navbar shows the app version from package.json (SemVer, see AGENTS.md
// → Versioning). The title block is is-hidden-mobile, so desktop viewport only.
// Run with: bunx playwright test test/version.spec.js

import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

// Tests run from the repo root.
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))

test('navbar shows the app version before the source code link', async ({ page }) => {
  await page.goto('/')
  await page.waitForSelector('main.content-area')

  await expect(page.locator('.app-version')).toHaveText(`v${version}`)

  // The version sits first on the subtitle line, before the GitHub links
  // (the separators are &nbsp; entities, matched here by \s).
  const subtitle = page.locator('.is-size-6.is-hidden-mobile')
  const text = await subtitle.textContent()
  expect(text).toMatch(new RegExp(`^v${version.replace(/\./g, '\\.')}\\s*\\|\\s*Source code on GitHub`))
})
