const { test, expect, abrirMenu, opcion } = require('./base');

test('se puede entrar al modo Supervivencia', async ({ page }) => {
  await abrirMenu(page);
  await opcion(page, 'jugar').click();
  await opcion(page, 'superv').click();
  await page.locator('#svIniciar').click();
  await page.locator('#svConfirma [data-cf="si"]').click();

  // Sin nombre ni perfil completo no se puede empezar.
  const iniciar = page.locator('#nombreIniciar');
  await expect(iniciar).toBeDisabled();
  await page.locator('#nombreJugador').fill('Prueba');
  await page.locator('[data-traje="azul"]').click();
  await page.locator('[data-pelo="negro"]').click();
  await page.locator('[data-sexo="mujer"]').click();
  await iniciar.click();

  await page.locator('[data-d="saltar"]').click(); // descenso orbital
  await expect(page.locator('#view canvas')).toBeVisible();
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#sm')).toBeHidden();

  await expect(page.locator('#timelapse')).toBeVisible();
  await page.keyboard.press('Escape'); // timelapse de construcción
  await expect(page.locator('#timelapse')).toBeHidden();
  await expect(page.locator('#clk')).toContainText('SOL 1');
  await expect(page.locator('#stats')).toContainText('Prueba', { ignoreCase: true });
});

test('se puede entrar al modo Explorar y aterrizar', async ({ page }) => {
  await abrirMenu(page);
  await opcion(page, 'jugar').click();
  await opcion(page, 'explorar').click();

  await expect(page.locator('#explorar-app #stage canvas')).toBeVisible();
  await expect(page.locator('#site-list .site')).toHaveCount(5);

  await page.locator('#btn-deploy').click();
  await page.locator('[data-d="saltar"]').click(); // descenso orbital
  await page.locator('#edl-skip').click(); // aterrizaje del rover
  await expect(page.locator('#explorar-app #hud')).toBeVisible();
  await expect(page.locator('#hud-name')).not.toBeEmpty();
  await expect(page.locator('#poi-list li').first()).toBeVisible();
});
