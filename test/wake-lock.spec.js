// Wake Lock Test for Voice-Activated Teleprompter
// Run with: bunx playwright test test/wake-lock.spec.js
//
// Mocks navigator.wakeLock (not implemented/reliable headless) and records
// requests, so we can assert play acquires a "screen" lock, stop releases
// it, and a system release while playing is re-acquired on return.

import { test, expect } from '@playwright/test';

test.describe('Wake Lock', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      globalThis.__wakeLockRequests = [];
      globalThis.__wakeLockSentinels = [];
      class MockSentinel extends EventTarget {
        released = false;
        async release() {
          this.released = true;
          this.dispatchEvent(new Event('release'));
        }
      }
      Object.defineProperty(navigator, 'wakeLock', {
        configurable: true,
        value: {
          request: async (type) => {
            globalThis.__wakeLockRequests.push(type);
            const sentinel = new MockSentinel();
            globalThis.__wakeLockSentinels.push(sentinel);
            return sentinel;
          },
        },
      });
    });

    await page.goto('http://localhost:5173/');
    await page.waitForSelector('main.content-area');
  });

  test('acquires a screen wake lock on play and releases it on stop', async ({ page }) => {
    await page.locator('.play-button').click();

    await expect
      .poll(() => page.evaluate(() => globalThis.__wakeLockRequests))
      .toEqual(['screen']);

    await page.locator('.play-button').click();

    await expect
      .poll(() =>
        page.evaluate(() => globalThis.__wakeLockSentinels.at(-1)?.released),
      )
      .toBe(true);
  });

  test('re-acquires after a system release while still playing', async ({ page }) => {
    await page.locator('.play-button').click();
    await expect
      .poll(() => page.evaluate(() => globalThis.__wakeLockRequests.length))
      .toBe(1);

    // Simulate the browser auto-releasing the lock (page hidden/screen off)
    // and the user returning: visibilitychange while still playing.
    await page.evaluate(() => {
      globalThis.__wakeLockSentinels.at(-1).dispatchEvent(new Event('release'));
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await expect
      .poll(() => page.evaluate(() => globalThis.__wakeLockRequests))
      .toEqual(['screen', 'screen']);
  });
});
