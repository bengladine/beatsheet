import { test, expect } from './fixtures.js';
import { loadGroove, grooveData } from './helpers.js';

const E = '-'.repeat(48);
// Div=48 with a 1/32 beat in Grid=: the link a user tried
const MIXED = `/index.html?TimeSig=4/4&Div=48&Tempo=80&Measures=1&Grid=8t.16.16t.32&H=|${E}|&S=|o${E.slice(1)}|&K=|${E}|`;

test('a bar with triplets, 16ths, sextuplets and 32nds: every cell takes a note', async ({
  page,
}) => {
  await loadGroove(page, MIXED);
  const cells = page.locator('.snare-container .snare:visible');
  await expect(cells).toHaveCount(3 + 4 + 6 + 8);
  for (let i = 1; i < 21; i++) await cells.nth(i).click();
  expect(await grooveData(page)).toMatchObject({ timeDivision: 96, snareOn: 21 });
  await expect(page.locator('#svgTarget .abcr')).toHaveCount(21);
});

// document.hidden cannot be made true in headless Chromium: fake it, the audio is real
async function playThenHide(page) {
  await loadGroove(page, MIXED);
  await page.waitForFunction(() => window.MIDI.Player.unmuteController);
  await page.evaluate(() => window.myGrooveWriter.myGrooveUtils.startMIDI_playback());
  await page.waitForFunction(() => window.MIDI.Player.ctx.state === 'running');
  return page.evaluate(async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise((r) => setTimeout(r, 500));
    return { playing: window.MIDI.Player.playing, audio: window.MIDI.Player.ctx.state };
  });
}

test('on a computer the groove plays on in a hidden tab', async ({ page }) => {
  expect(await playThenHide(page)).toEqual({ playing: true, audio: 'running' });
});

test.describe('on a phone', () => {
  test.use({
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0 Mobile Safari/537.36',
  });
  test('a hidden page pauses', async ({ page }) => {
    expect(await playThenHide(page)).toEqual({ playing: false, audio: 'suspended' });
  });
});
