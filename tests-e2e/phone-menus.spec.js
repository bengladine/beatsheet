import { test, expect } from './fixtures.js';

test.use({
  viewport: { width: 412, height: 915 },
  hasTouch: true,
  isMobile: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0 Mobile Safari/537.36',
});

for (const [name, button] of [
  ['Instruments', '.tools .instbtn'],
  ['Add a bar', '#pv-addBar'],
]) {
  test(`a second tap on ${name} closes its menu`, async ({ page }) => {
    await page.goto('/index.html');
    const btn = page.locator(button).first();
    const menu = page.locator('#pv-beatMenu');
    await btn.tap();
    await expect(menu).toBeVisible();
    // the menu starts listening for taps outside it just after it opens
    await page.waitForTimeout(100);
    await btn.tap();
    await expect(menu).toHaveCount(0);
    await btn.tap();
    await expect(menu).toBeVisible();
  });
}
