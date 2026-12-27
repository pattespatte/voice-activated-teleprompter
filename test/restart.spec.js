// Restart button behaviour: resets the transcription to the top of the
// currently loaded transcript (plain text and ChordPro) without reloading it.
// Run with: bunx playwright test test/restart.spec.js

import { test, expect } from '@playwright/test'

const scrollTop = (page) =>
  page.evaluate(() => document.querySelector('div.content').scrollTop)

const storeState = (page) =>
  page.evaluate(() => {
    const { content } = window.__store__.getState()
    return {
      finalIndex: content.finalTranscriptIndex,
      interimIndex: content.interimTranscriptIndex,
      rawTextLength: content.rawText.length,
    }
  })

const jumpToWord = (page, index) => {
  return page.evaluate((i) => {
    const store = window.__store__
    store.dispatch({ type: 'content/setFinalTranscriptIndex', payload: i })
    store.dispatch({ type: 'content/setInterimTranscriptIndex', payload: i })
  }, index)
}

// Uploading content collapses the toolbar (the navbar-menu hides on all
// viewport sizes), and Restart lives inside it. Re-open it via the burger —
// as a real user would — before clicking Restart. Clicking the burger is
// safe even mid-collapse: the collapsible hook cancels in-flight animations.
const openToolbar = async (page) => {
  await page.locator('.navbar-burger').click()
  await expect(page.locator('.navbar-menu.is-active')).toBeVisible()
}

test.describe('Restart button', () => {
  test('resets a long plain-text transcript to the top', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('main.content-area')

    const words = Array.from({ length: 800 }, (_, i) => `word${i}`).join(' ')
    await page.locator('input[type="file"]').setInputFiles({
      name: 'long.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(words),
    })
    await page.waitForSelector('div.content > span')

    const rawTextLength = (await storeState(page)).rawTextLength
    const spanCount = await page.locator('div.content > span').count()
    await jumpToWord(page, 400)
    await expect
      .poll(() => scrollTop(page), { timeout: 5000 })
      .toBeGreaterThan(0)

    await openToolbar(page)
    await page.locator('button[title="Restart from the beginning"]').click()

    await expect.poll(() => scrollTop(page), { timeout: 5000 }).toBe(0)
    const state = await storeState(page)
    expect(state.finalIndex).toBe(-1)
    expect(state.interimIndex).toBe(-1)
    // The loaded transcript itself must survive the restart untouched.
    expect(state.rawTextLength).toBe(rawTextLength)
    await expect(page.locator('div.content > span')).toHaveCount(spanCount)
    await expect(
      page.locator('div.content > span.final-transcript, div.content > span.interim-transcript'),
    ).toHaveCount(0)
    // Restart does not start or stop playback on its own.
    expect(await page.evaluate(() => window.__store__.getState().navbar.status)).toBe('stopped')
  })

  test('clears highlight classes on a long ChordPro transcript', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('main.content-area')

    const verses = []
    for (let v = 0; v < 30; v++) {
      const words = Array.from({ length: 20 }, (_, i) => `word${v * 20 + i}`).join(' ')
      verses.push(`{start_of_verse}\n[G]${words}\n{end_of_verse}\n`)
    }
    const content = `{title: Restart Song}\n${verses.join('')}`
    await page.locator('input[type="file"]').setInputFiles({
      name: 'song.cho',
      mimeType: 'text/plain',
      buffer: Buffer.from(content),
    })
    await page.waitForSelector('.markdown-content')

    // Dismiss the ChordPro toast so it cannot auto-confirm mid-test. The toast
    // auto-applies [Correct] after 3 s; if it disappears mid-click the default
    // already applied, so a failed click is fine.
    const correctRadio = page.locator('input[name="chordpro-confirm"][value="correct"]')
    if (await correctRadio.isVisible().catch(() => false)) {
      await correctRadio.click({ timeout: 2000 }).catch(() => {})
    }

    const rawTextLength = (await storeState(page)).rawTextLength
    await jumpToWord(page, 300)
    await expect
      .poll(() => scrollTop(page), { timeout: 5000 })
      .toBeGreaterThan(0)
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              document.querySelectorAll(
                '.markdown-content .final-transcript, .markdown-content .interim-transcript',
              ).length,
          ),
        { timeout: 5000 },
      )
      .toBeGreaterThan(0)

    await openToolbar(page)
    await page.locator('button[title="Restart from the beginning"]').click()

    await expect.poll(() => scrollTop(page), { timeout: 5000 }).toBe(0)
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              document.querySelectorAll(
                '.markdown-content .final-transcript, .markdown-content .interim-transcript',
              ).length,
          ),
        { timeout: 5000 },
      )
      .toBe(0)
    const state = await storeState(page)
    expect(state.finalIndex).toBe(-1)
    expect(state.interimIndex).toBe(-1)
    expect(state.rawTextLength).toBe(rawTextLength)
    // The ChordPro transcript is still loaded and rendered.
    await expect(page.locator('.markdown-content [data-word-index]')).not.toHaveCount(0)
  })

  test('stops a running teleprompter and returns to the top', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('main.content-area')

    const words = Array.from({ length: 800 }, (_, i) => `word${i}`).join(' ')
    await page.locator('input[type="file"]').setInputFiles({
      name: 'long.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(words),
    })
    await page.waitForSelector('div.content > span')

    // Open the toolbar BEFORE starting playback: clicking the burger while
    // playing would stop the teleprompter, and the test must exercise the
    // Restart button while the teleprompter is running.
    await openToolbar(page)
    await jumpToWord(page, 400)
    await expect
      .poll(() => scrollTop(page), { timeout: 5000 })
      .toBeGreaterThan(0)

    // Start the teleprompter (speech recognition is unsupported in the test
    // browser, so it runs in manual mode), then restart while playing.
    await page.evaluate(() => window.__store__.dispatch({ type: 'navbar/start' }))
    expect(await page.evaluate(() => window.__store__.getState().navbar.status)).toBe('started')
    await page.locator('button[title="Restart from the beginning"]').click()

    await expect.poll(() => scrollTop(page), { timeout: 5000 }).toBe(0)
    const state = await storeState(page)
    expect(state.finalIndex).toBe(-1)
    expect(await page.evaluate(() => window.__store__.getState().navbar.status)).toBe('stopped')
  })
})
