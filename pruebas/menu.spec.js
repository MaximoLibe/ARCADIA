const { test, expect, abrirMenu } = require('./base');

test('el menú carga en inglés y sin errores de JavaScript', async ({ page }) => {
  await abrirMenu(page);
  await expect(page.locator('#sm-menu button')).toHaveText(['Play', 'How to play?', 'Load game', 'Options', 'Credits', 'Exit game']);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await page.evaluate(() => window.THREE?.REVISION)).toBe('128');
});
