const { test, expect, abrirMenu, opcion } = require('./base');

const IDIOMAS = {
  es: { menu: ['Jugar', '¿Cómo jugar?', 'Cargar partida', 'Opciones', 'Créditos', 'Salir del juego'], modos: ['Supervivencia', 'Explorar', 'Volver'], titulo: 'Opciones' },
  it: { menu: ['Gioca', 'Come si gioca?', 'Carica partita', 'Opzioni', 'Crediti', 'Esci dal gioco'], modos: ['Sopravvivenza', 'Esplora', 'Indietro'], titulo: 'Opzioni' },
  en: { menu: ['Play', 'How to play?', 'Load game', 'Options', 'Credits', 'Exit game'], modos: ['Survival', 'Explore', 'Back'], titulo: 'Options' },
};

async function comprobarMenu(page, idioma) {
  await expect(page.locator('html')).toHaveAttribute('lang', idioma);
  await expect(page.locator('#sm-menu button')).toHaveText(IDIOMAS[idioma].menu);
}

test('se puede cambiar entre español, italiano e inglés, y la elección se recuerda', async ({ page }) => {
  await abrirMenu(page);
  for (const idioma of ['es', 'it', 'en', 'it']) {
    await test.step(idioma, async () => {
      await opcion(page, 'opciones').click();
      await page.locator(`#opCuerpo [data-i="${idioma}"]`).click();
      await expect(page.locator('#opciones .op-titulo')).toHaveText(IDIOMAS[idioma].titulo);
      await page.locator('#opVolver').click();
      await comprobarMenu(page, idioma);

      await opcion(page, 'jugar').click();
      await expect(page.locator('#sm-menu button')).toHaveText(IDIOMAS[idioma].modos);
      await opcion(page, 'volver').click();
    });
  }
  await page.reload();
  await comprobarMenu(page, 'it');
});

// Textos que traduce «Traductor» y no la tabla I18N.
const TRAJE = { es: 'Elige el color de tu traje espacial:', en: 'Choose your spacesuit colour:', it: 'Scegli il colore della tuta spaziale:' };

async function cambiarIdioma(page, idioma) {
  await opcion(page, 'opciones').click();
  await page.locator(`#opCuerpo [data-i="${idioma}"]`).click();
  await page.locator('#opVolver').click();
}
const etiquetaTraje = page => page.locator('#svPerfil .sv-fila').first().locator('span').first();

test('los textos del perfil se traducen al pasar por español y al recargar', async ({ page }) => {
  await abrirMenu(page);
  await expect(etiquetaTraje(page)).toHaveText(TRAJE.en);
  await cambiarIdioma(page, 'es');
  await expect(etiquetaTraje(page)).toHaveText(TRAJE.es);
  await cambiarIdioma(page, 'it');
  await expect(etiquetaTraje(page)).toHaveText(TRAJE.it);
  await cambiarIdioma(page, 'en');
  await page.reload();
  await expect(etiquetaTraje(page)).toHaveText(TRAJE.en);
});

test('los textos del perfil se traducen al pasar directo de inglés a italiano', async ({ page }) => {
  // FALLA CONOCIDA del juego: Traductor busca la frase en español, pero el texto ya está en inglés, y queda así
  // hasta recargar la página. Cuando se corrija, esta prueba avisará «Expected to fail»: borrar entonces test.fail().
  test.fail();
  await abrirMenu(page);
  await cambiarIdioma(page, 'it');
  await expect(etiquetaTraje(page)).toHaveText(TRAJE.it, { timeout: 5_000 });
});
