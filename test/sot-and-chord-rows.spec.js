// Test rendering of {sot} tab environments and chord-only rows.
// Run with: bunx playwright test test/sot-and-chord-rows.spec.js

import { test, expect } from '@playwright/test'

/** Upload markdown content and dismiss the ChordPro confirm banner. */
const uploadMarkdown = async (page, content, filename = 'test.md') => {
  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles({
    name: filename,
    mimeType: 'text/markdown',
    buffer: Buffer.from(content),
  })
  await page.locator('button[title="Open"]').click()
  await page.locator('button[title="Upload text file"]').click()
  await page.waitForTimeout(300)

  const correctRadio = page.locator('input[name="chordpro-confirm"][value="correct"]')
  if (await correctRadio.isVisible().catch(() => false)) {
    await correctRadio.click()
    await page.waitForTimeout(200)
  }

  await page.waitForSelector('.markdown-content')
}

test.describe('{sot} tab environments', () => {
  test('bare {sot} emits no generated "Tab" heading; content still renders', async ({ page }) => {
    await page.goto('http://localhost:5173/')
    await page.waitForSelector('main.content-area')

    const content = `{title: Test}
{start_of_verse}
[G]First lyric line
{end_of_verse}
{sot}
e|---------|
B|---------|
{eot}
[G]Second lyric line
`
    await uploadMarkdown(page, content)

    const html = await page.locator('.markdown-content').innerHTML()
    // Verse keeps its default label, tab does not get one
    expect(html).toMatch(/Verse/)
    expect(html).not.toMatch(/<h2[^>]*>Tab<\/h2>/)
    // Tab content itself is still shown (the "e" gets a word-span wrapper,
    // so match on the dash rows rather than the leading string letter)
    expect(html).toMatch(/\|---------\|/)
  })

  test('labeled {start_of_tab: Riff} keeps its heading', async ({ page }) => {
    await page.goto('http://localhost:5173/')
    await page.waitForSelector('main.content-area')

    const content = `{title: Test}
{start_of_tab: Intro riff}
e|--0--2---|
{end_of_tab}
`
    await uploadMarkdown(page, content)

    const html = await page.locator('.markdown-content').innerHTML()
    expect(html).toMatch(/Intro riff/)
    expect(html).not.toContain('{start_of_tab')
  })
})

test.describe('chord-only rows', () => {
  test('marked chord-only, hidden entirely by the hide-chords toggle', async ({ page }) => {
    await page.goto('http://localhost:5173/')
    await page.waitForSelector('main.content-area')

    const content = `{title: Test}
[G] [C/G] [G] [C/G] [G]
[G]Wise [C]men [G]say
`
    await uploadMarkdown(page, content)

    const contentArea = page.locator('.markdown-content')
    const html = await contentArea.innerHTML()

    // The chord-only row is marked; the lyric line is not
    expect(html).toMatch(/class="has-chords chord-only"/)
    expect(html).toMatch(/class="has-chords"[^>]*>.*Wise/s)

    // With chords hidden the whole chord-only row disappears, while the
    // lyric words of a normal chord line stay visible. The navbar menu
    // auto-collapsed on an outside click (the banner dismissal) — reopen it.
    const burger = page.locator('button[aria-label="menu"]')
    if ((await burger.getAttribute('aria-expanded')) === 'false') {
      await burger.click()
      await page.waitForTimeout(300)
    }
    await page.locator('button[title="Hide chords"]').click()
    await page.waitForTimeout(200)

    const chordOnly = contentArea.locator('.chord-only')
    await expect(chordOnly).toBeHidden()
    await expect(chordOnly).toHaveCount(1) // hidden, not removed from DOM

    // Lyric words of a normal chord line stay visible (word spans separate
    // the words, so assert per word rather than the whole phrase)
    for (const word of ['Wise', 'men', 'say']) {
      await expect(contentArea.getByText(word, { exact: true })).toBeVisible()
    }
  })
})
