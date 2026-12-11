// Regression test: the hamburger toggles the navbar menu and the menu stays
// in the state the toggle requested.
// Run with: bunx playwright test test/mobile-navbar.spec.js
import { test, expect } from '@playwright/test';

for (const [width, height] of [
  [1280, 720],
  [411, 914],
  [360, 640],
]) {
  test.describe(`navbar menu at ${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    test('hamburger toggles the menu closed and open repeatedly', async ({
      page,
    }) => {
      await page.goto('/');
      await page.waitForSelector('main.content-area');
      const burger = page.locator('button[aria-label="menu"]');
      const menu = page.locator('.navbar-menu');

      // Desktop starts open (toolbar beside the text); phones start closed.
      const startsOpen = width > 768;
      await expect(burger).toHaveAttribute(
        'aria-expanded',
        startsOpen ? 'true' : 'false',
      );
      await expect(menu).toBeVisible({ visible: startsOpen });

      // Each toggle must land on the opposite state and stay there.
      for (const expected of [!startsOpen, startsOpen, !startsOpen]) {
        await burger.click();
        await expect(burger).toHaveAttribute(
          'aria-expanded',
          expected ? 'true' : 'false',
        );
        // Past the 250ms height animation: the menu must not snap away.
        await page.waitForTimeout(450);
        await expect(menu).toBeVisible({ visible: expected });
        await expect(burger).toHaveAttribute(
          'aria-expanded',
          expected ? 'true' : 'false',
        );
      }
    });

    test('an open menu on a phone does not cover the content', async ({
      page,
    }) => {
      test.skip(width > 768, 'phone layout only');
      await page.goto('/');
      await page.waitForSelector('main.content-area');
      await page.locator('button[aria-label="menu"]').click();
      await page.waitForTimeout(450);

      const boxes = await page.evaluate(() => ({
        menu: document.querySelector('.navbar-menu').getBoundingClientRect(),
        content: document.querySelector('main.content-area').getBoundingClientRect(),
      }));
      expect(boxes.content.top).toBeGreaterThanOrEqual(boxes.menu.bottom - 1);
      // The content area still fills the rest of the viewport.
      expect(boxes.content.bottom).toBeCloseTo(height, 0);
    });

    test('Open sheet offers device file and URL', async ({ page }) => {
      await page.goto('/');
      await page.waitForSelector('main.content-area');
      if (width <= 768) {
        await page.locator('button[aria-label="menu"]').click();
      }
      await page.locator('button[title="Open"]').click();

      const sheet = page.getByRole('dialog', { name: 'Open content' });
      await expect(sheet).toBeVisible();
      await expect(
        sheet.getByRole('button', { name: /From device/ }),
      ).toBeVisible();
      await expect(
        sheet.getByRole('button', { name: /From URL/ }),
      ).toBeVisible();

      // From URL reveals the URL field and closes the sheet.
      await sheet.getByRole('button', { name: /From URL/ }).click();
      await expect(sheet).toBeHidden();
      await expect(page.locator('input[aria-label="URL to load"]')).toBeVisible();
    });
  });
}
