const { test, expect, abrirMenu, empezarSupervivencia } = require('./base');

test('se puede jugar en la máquina arcade de la sala de ocio y volver a la base', async ({ page }) => {
  await abrirMenu(page);
  await empezarSupervivencia(page);
  await page.locator('.gc-ov').waitFor(); // guía de controles del comienzo
  await page.evaluate(() => { window.__hab.guia.cerrar(); window.__hab.finTutorial(); });

  // Sala de ocio nueva, con el cadete adentro y al lado de la máquina.
  await page.evaluate(() => {
    const H = window.__hab, S = H.S, sala = H.addMod('ocio', 'esfera', S.mods[0].i + 6, S.mods[0].j + 6, 0);
    Object.assign(sala, { on: true, powered: true });
    window.__sala = sala;
    H.setModoCadete('fp');
    const a = sala.obj.userData.model.userData.interior.userData.arcade, C = H.PJ.find(P => P.id === 'cadete');
    sala.obj.updateMatrixWorld(true);
    const p = C.g.position.clone().set(a.x * 0.5, 0, a.z * 0.5).applyMatrix4(sala.obj.userData.model.matrixWorld);
    C.g.position.x = p.x; C.g.position.z = p.z;
  });
  const hora = () => page.evaluate(() => window.__hab.S.hour);
  const marco = page.locator('#arcade iframe'), juego = page.frameLocator('#arcade iframe');
  await page.evaluate(() => window.__hab.interactuarCadete());
  await expect(juego.locator('#juego')).toBeVisible();

  // Adentro se juega de verdad: OLEADAS › TÁCTICA, y la base queda en pausa.
  const estado = () => marco.evaluate(f => { const a = f.contentWindow.MJ.App; return a.J && a.modo ? a.modo.id : 'menu'; });
  await expect.poll(estado).toBe('menu');
  const antes = await hora();
  await marco.evaluate(f => new Promise(r => f.contentWindow.requestAnimationFrame(() => f.contentWindow.requestAnimationFrame(r))));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await expect.poll(estado).toBe('oleadas');
  expect(await hora()).toBe(antes);

  // Al salir se guarda la partida, la base sigue y se puede volver a entrar.
  await page.locator('#arcadeX').click();
  await expect(page.locator('#arcade')).toBeHidden();
  await expect(marco).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('arcadia.modojuan.auto'))).toBeTruthy();
  await expect.poll(hora).not.toBe(antes);

  // Esc en el menú del juego también sale, y no abre la pausa de la base.
  await page.evaluate(() => window.__hab.interactuarCadete());
  await expect(juego.locator('#juego')).toBeVisible();
  await expect.poll(() => marco.evaluate(f => !!f.contentWindow.guardarAlSalir && f.contentDocument.hasFocus())).toBe(true);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await expect(page.locator('#arcade')).toBeHidden();
  await expect(page.locator('#pausa')).toBeHidden();
});
