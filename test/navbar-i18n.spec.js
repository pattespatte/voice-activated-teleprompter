// Navbar controls follow the language selected in the language selector.
// Playwright's browser locale is en-US, so English labels stay the default.
// Run with: bunx playwright test test/navbar-i18n.spec.js

import { test, expect } from '@playwright/test'

test.describe('navbar language switching', () => {
  test('navbar controls relabel immediately on language change', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('main.content-area')

    // English labels by default.
    await expect(page.locator('button[title="Open"]')).toBeVisible()
    await expect(page.locator('label[for="font-size-slider"]')).toHaveText('Font size:')

    await page.locator('.language-selector select').selectOption('sv-SE')

    // Buttons, tooltips and slider labels switch to Swedish right away.
    await expect(page.locator('button[title="Öppna"]')).toBeVisible()
    await expect(page.locator('button[aria-label="Öppna en fil eller URL"]')).toBeVisible()
    await expect(page.locator('button[aria-label="Redigera texten"]')).toBeVisible()
    await expect(page.locator('button[title="Börja om från början"]')).toBeVisible()
    // Chords are shown by default, so the tooltip offers to hide them.
    await expect(page.locator('button[title="Dölj ackord"]')).toBeVisible()
    await expect(
      page.locator('button[title="Starta telepromptern (kortkommando: P)"]'),
    ).toBeVisible()
    await expect(page.locator('label[for="font-size-slider"]')).toHaveText('Textstorlek:')
    await expect(page.locator('label[for="margin-slider"]')).toHaveText('Marginal:')
    await expect(page.locator('label[for="brightness-slider"]')).toHaveText('Ljusstyrka:')
    await expect(page.locator('.language-selector select[title="Välj språk"]')).toBeVisible()
    // The initial placeholder text follows the language too.
    await expect(page.locator('div.content')).toContainText('Klicka på knappen "Redigera"')

    // The Open sheet follows the language as well.
    await page.locator('button[title="Öppna"]').click()
    const sheet = page.locator('.open-sheet')
    await expect(sheet).toBeVisible()
    await expect(sheet).toHaveAttribute('aria-label', 'Öppna innehåll')
    await expect(sheet.getByRole('button', { name: /Från enheten/ })).toBeVisible()
    await expect(sheet.getByRole('button', { name: /Från URL/ })).toBeVisible()
  })
})
