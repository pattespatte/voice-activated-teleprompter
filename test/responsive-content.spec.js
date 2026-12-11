// Regression test: content must fit the viewport width (no horizontal
// clipping) at desktop and phone sizes, in markdown and plain-text mode.
// Run with: bunx playwright test test/responsive-content.spec.js

import { test, expect } from '@playwright/test';

// Long ChordPro lines, a trailing chord cluster, and one very long plain
// word — the three cases that used to overflow the right edge.
const SONG = `# Responsive Test

[C]Last night I said these words to [F]my [C]girl:

Come [F]on, (come on), come [Dm]on, (come on), come [Am]on, (come on), come [F]on, (come on),

[C] [G7] [D] [Eb]

[F]I don't want to sound complainin', [G7]it's supercalifragilisticexpialidocious [C]end
`;

// A chord-only row aligned with runs of spaces: the runs are unbreakable
// under white-space: pre-wrap, so the row ran past the right edge on phones.
const CHORD_ROW = `{start_of_chorus}
[C]      [G7]     [Dm]     [Am]     [F]     [Bb]     [Eb]     [Ab]     [Db]     [Gb]
{end_of_chorus}
`;

const PLAIN_TEXT = `A plain text file with one very long unbroken token
https://example.com/a/very/long/unbroken/url/that/goes/on/and/on/and/on/forever/ok?x=1
and then more words on a fairly long line that has to wrap on a phone screen
`;

const VIEWPORTS = [
  [1280, 800],
  [768, 1024],
  [411, 914],
  [390, 844],
  [360, 640],
  [320, 568],
];

async function loadContent(page, payload) {
  // Load through the dev-mode Redux store hook (documented in README.md for
  // silent testing) — the file-upload input is hidden behind the Open sheet.
  await page.evaluate(
    (payload) => {
      window.__store__.dispatch({
        type: 'content/setContent',
        payload,
      });
    },
    payload,
  );
  await page.waitForTimeout(150);
}

async function measure(page) {
  return page.evaluate(() => {
    const content = document.querySelector('.content');
    const box = content.getBoundingClientRect();
    // Anything rendered past the content box's right edge, however nested.
    const overflowing = [...content.querySelectorAll('*')].filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.right > box.right + 1;
    });
    return {
      scrollWidth: content.scrollWidth,
      clientWidth: content.clientWidth,
      overflowing: overflowing.length,
      whiteSpace: getComputedStyle(
        document.querySelector('.markdown-content p') ?? content,
      ).whiteSpace,
      fontSize: getComputedStyle(content).fontSize,
    };
  });
}

for (const [width, height] of VIEWPORTS) {
  test.describe(`content fits at ${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    for (const [fontSize, label] of [
      [30, 'default font'],
      [50, 'large font'],
    ]) {
      test(`markdown song, ${label}`, async ({ page }) => {
        await page.goto('http://localhost:5173/');
        await page.waitForSelector('main.content-area');
        await page.evaluate(
          (size) =>
            window.__store__.dispatch({
              type: 'navbar/setFontSize',
              payload: size,
            }),
          fontSize,
        );
        await loadContent(page, { content: SONG, isMarkdown: true });
        await page.waitForSelector('.markdown-content p');

        const m = await measure(page);
        // Lyric lines soft-wrap, including inside aligned chord-row spacing
        expect(m.whiteSpace).toBe('break-spaces');
        // The font-size slider value flows through --content-font-size
        expect(Number.parseInt(m.fontSize, 10)).toBe(fontSize);
        // Nothing is clipped on the right
        expect(m.overflowing).toBe(0);
        expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth + 1);
      });
    }

    test('aligned chord-only row', async ({ page }) => {
      await page.goto('http://localhost:5173/');
      await page.waitForSelector('main.content-area');
      await loadContent(page, { content: CHORD_ROW, isMarkdown: true });
      await page.waitForSelector('.markdown-content .chord-only');

      const m = await measure(page);
      expect(m.overflowing).toBe(0);
      expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth + 1);
    });

    test('plain text with a long unbroken word', async ({ page }) => {
      await page.goto('http://localhost:5173/');
      await page.waitForSelector('main.content-area');
      await loadContent(page, { content: PLAIN_TEXT, isMarkdown: false });
      await page.waitForSelector('.content > span');

      const m = await measure(page);
      expect(m.overflowing).toBe(0);
      expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth + 1);
    });
  });
}
