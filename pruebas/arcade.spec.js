const { test, expect, abrirMenu, empezarSupervivencia } = require('./base');

test('se puede jugar en la máquina arcade de la sala de ocio y volver a la base', async ({ page }) => {
  await abrirMenu(page);
  await empezarSupervivencia(page);
  await page.locator('.gc-ov').waitFor(); // guía de controles del comienzo
  await page.evaluate(() => { window.__hab.guia.cerrar(); window.__hab.finTutorial(); });

  // Sala de ocio nueva, con el cadete adentro y al lado de la máquina.
  await page.evaluate(() => {
    const H = window.__hab, S = H.S, sala = H.addMod('ocio', 'esfera', S.mods[0].i + 6, S.mods[0].j + 6, 0);
    // La base inicial gasta más energía de la que produce y puede dejar la sala a oscuras: con dos reactores más, sobra.
    for (const d of [10, 15]) H.addMod('krusty', '', S.mods[0].i - d, S.mods[0].j - 10, 0);
    window.__sala = sala;
  });
  const conEnergia = () => expect.poll(() => page.evaluate(() => { const { S } = window.__hab; return window.__sala.powered && S.pw.prod > S.pw.need; })).toBe(true);
  await page.evaluate(() => window.__hab.setModoCadete('fp'));
  // Para el cadete junto a la máquina (otro astronauta lo puede haber corrido) y la usa.
  const usarMaquina = async () => {
    await conEnergia();
    await page.evaluate(() => {
      const H = window.__hab;
      const a = window.__sala.obj.userData.model.userData.interior.userData.arcade, C = H.PJ.find(P => P.id === 'cadete');
      window.__sala.obj.updateMatrixWorld(true);
      const p = C.g.position.clone().set(a.x * 0.5, 0, a.z * 0.5).applyMatrix4(window.__sala.obj.userData.model.matrixWorld);
      C.g.position.x = p.x; C.g.position.z = p.z;
      H.interactuarCadete();
    });
  };
  const hora = () => page.evaluate(() => window.__hab.S.hour);
  const marco = page.locator('#arcade iframe'), juego = page.frameLocator('#arcade iframe');
  await usarMaquina();
  await expect(juego.locator('#juego')).toBeVisible();

  // Adentro se juega de verdad: OLEADAS › TÁCTICA, y la base queda en pausa.
  const estado = () => marco.evaluate(f => { const a = f.contentWindow.MJ.App; return a.J && a.modo ? a.modo.id : 'menu'; });
  await expect.poll(estado).toBe('menu');
  const antes = await hora();

  // Primero corre la animación de inicio, y cualquier botón la saltea.
  const enIntro = () => marco.evaluate(f => { const I = f.contentWindow.MJ.Escenas.INTRO; return I.t > 0 && I.visible; });
  await expect.poll(enIntro).toBe(true);
  await page.keyboard.press('Enter');
  await expect.poll(enIntro).toBe(false);
  await page.waitForTimeout(500);
  await marco.evaluate(f => new Promise(r => f.contentWindow.requestAnimationFrame(() => f.contentWindow.requestAnimationFrame(r))));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await expect.poll(estado).toBe('oleadas');
  // El arcade está en el idioma del juego (inglés por defecto).
  expect(await marco.evaluate(f => ['OLEADA 3 SUPERADA', 'MENÚ PRINCIPAL', 'OL1'].map(f.contentWindow.MJ.traducir))).toEqual(['WAVE 3 CLEARED', 'MAIN MENU', 'WV1']);
  expect(await hora()).toBe(antes);

  // Al salir se guarda la partida, la base sigue y se puede volver a entrar.
  await page.locator('#arcadeX').click();
  await expect(page.locator('#arcade')).toBeHidden();
  await expect(marco).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('arcadia.modojuan.auto'))).toBeTruthy();
  await expect.poll(hora).not.toBe(antes);

  // Esc en el menú del juego también sale, y no abre la pausa de la base.
  await usarMaquina();
  await expect(juego.locator('#juego')).toBeVisible();
  await expect.poll(() => marco.evaluate(f => !!f.contentWindow.guardarAlSalir && f.contentDocument.hasFocus())).toBe(true);
  // La segunda vez se deja correr hasta el final: termina sola en el menú.
  await expect.poll(enIntro).toBe(true);
  await marco.evaluate(f => { f.contentWindow.MJ.Escenas.INTRO.t = 13; });
  await expect.poll(enIntro).toBe(false);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await expect(page.locator('#arcade')).toBeHidden();
  await expect(page.locator('#pausa')).toBeHidden();

  // Con la sala apagada, la máquina no se abre.
  await page.evaluate(() => { window.__sala.on = false; window.__hab.interactuarCadete(); });
  await expect(marco).toHaveCount(0);
});
