// Test the ?content=<url> query-parameter auto-load path.
// Run with: bunx playwright test --project=chromium test/url-param-load.spec.js

import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

// Served from the bundled example rather than fetched from GitHub, so the test
// needs no network and does not depend on this branch being on `main`. The .pro
// path also covers ChordPro extension detection for URL loads.
const AMAZING_GRACE_URL = 'https://example.test/amazing-grace.pro'
// Tests run from the repo root.
const AMAZING_GRACE = readFileSync('content/chordpro/amazing-grace.pro', 'utf8')

test.describe('URL-param content load (?content=)', () => {
  test('loads song from ?content= on page load with no click', async ({ page }) => {
    await page.route(AMAZING_GRACE_URL, route =>
      route.fulfill({
        status: 200,
        contentType: 'text/plain',
        headers: { 'access-control-allow-origin': '*' },
        body: AMAZING_GRACE,
      })
    )

    // Navigate with the content param — the app should fetch and render.
    await page.goto(`http://localhost:5173/?content=${encodeURIComponent(AMAZING_GRACE_URL)}`)
    await page.waitForSelector('.markdown-content', { timeout: 15000 })

    const html = await page.locator('.markdown-content').innerHTML()

    // Title renders (ChordPro {t: Amazing Grace} → <h1>)
    expect(html).toMatch(/Amazing Grace/)

    // Lyrics present (word-span injector splits words, check individually)
    expect(html).toMatch(/grace/)

    // Chords rendered as ruby
    expect(html).toContain('ruby')
    expect(html).toContain('rt>')

    // No raw directive text leaked
    expect(html).not.toMatch(/\{[\w-]+/)

    // The ?content= param persists in the URL (shareable/bookmarkable)
    expect(page.url()).toContain('content=')
  })

  test('shows visible error banner on network failure', async ({ page }) => {
    // Point at a port with nothing listening — deterministic network failure
    // (fetch throws TypeError), no external dependency or flakiness.
    await page.goto('http://localhost:5173/?content=http://localhost:9/nothing.md')
    await page.waitForSelector('.url-load-error-banner', { timeout: 15000 })

    const banner = page.locator('.url-load-error-banner')
    await expect(banner).toBeVisible()
    const text = await banner.textContent()
    expect(text.length).toBeGreaterThan(0)
    // Should mention cross-origin/CORS or unreachable
    expect(text).toMatch(/cross-origin|unreachable|load/i)
  })

  test('rejects non-http(s) schemes (javascript:)', async ({ page }) => {
    await page.goto('http://localhost:5173/?content=javascript:alert(1)')
    await page.waitForSelector('.url-load-error-banner', { timeout: 15000 })

    const banner = page.locator('.url-load-error-banner')
    await expect(banner).toBeVisible()
    const text = await banner.textContent()
    expect(text).toMatch(/http/i)
  })

  test('dismiss button clears the error banner', async ({ page }) => {
    await page.goto('http://localhost:5173/?content=javascript:alert(1)')
    await page.waitForSelector('.url-load-error-banner', { timeout: 15000 })

    await page.locator('.url-load-error-dismiss').click()
    await expect(page.locator('.url-load-error-banner')).toHaveCount(0)
  })
})
