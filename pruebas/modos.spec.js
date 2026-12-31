const { test, expect, abrirMenu, empezarSupervivencia, aterrizarEnExplorar } = require('./base');

test('se puede entrar al modo Supervivencia', async ({ page }) => {
  await abrirMenu(page);
  await empezarSupervivencia(page);
  await expect(page.locator('#clk')).toContainText('SOL 1');
  await expect(page.locator('#stats')).toContainText('Prueba', { ignoreCase: true });
});

test('se puede entrar al modo Explorar y aterrizar', async ({ page }) => {
  await abrirMenu(page);
  await aterrizarEnExplorar(page);
  await expect(page.locator('#explorar-app #stage canvas')).toBeVisible();
  await expect(page.locator('#hud-name')).not.toBeEmpty();
  await expect(page.locator('#poi-list li').first()).toBeVisible();
});
