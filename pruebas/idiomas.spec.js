const { test, expect, abrirMenu, opcion, aterrizarEnExplorar } = require('./base');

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

test('pasar directo de inglés a italiano da los mismos textos que recargar la página', async ({ page }) => {
  // Todos los textos y etiquetas de la página, también los de pantallas que todavía no se abrieron.
  const textos = () => page.evaluate(() => {
    const lista = [], fuera = 'script, style, template, textarea';
    const paso = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (paso.nextNode()) if (!paso.currentNode.parentElement.closest(fuera) && paso.currentNode.nodeValue.trim()) lista.push(paso.currentNode.nodeValue.trim());
    for (const e of document.body.querySelectorAll('[title], [aria-label], [placeholder]'))
      if (!e.closest(fuera)) for (const a of ['title', 'aria-label', 'placeholder']) if (e.hasAttribute(a)) lista.push(`${a}: ${e.getAttribute(a)}`);
    return [...new Set(lista)].sort();
  });
  // Las opciones se vuelven a abrir para que las dos lecturas partan de la misma pantalla.
  const leer = async () => {
    await opcion(page, 'opciones').click();
    await page.locator('#opVolver').click();
    return textos();
  };
  await abrirMenu(page);
  await cambiarIdioma(page, 'it');
  await expect(etiquetaTraje(page)).toHaveText(TRAJE.it);
  const alCambiar = await leer();
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0);
  expect(alCambiar).toEqual(await leer());
});

const ROVER = {
  en: { boton: 'Deploy Ingenuity', ayuda: ['forward / back', 'turn', 'analyse', 'camera', 'drag to look around'] },
  it: { boton: 'Fai decollare Ingenuity', ayuda: ['avanti / indietro', 'gira', 'analizza', 'telecamera', 'trascina per guardare'] },
};
for (const idioma of ['en', 'it']) {
  test(`los botones y la ayuda del rover se traducen en Explorar (${idioma})`, async ({ page }) => {
    await abrirMenu(page);
    if (idioma !== 'en') await cambiarIdioma(page, idioma);
    await aterrizarEnExplorar(page);
    await expect(page.locator('#btn-heli')).toContainText(ROVER[idioma].boton);
    for (const texto of ROVER[idioma].ayuda) await expect(page.locator('#help')).toContainText(texto);
    await expect(page.locator('#help')).not.toContainText(/avanzar|girar|analizar|cámara|arrastrar/);
  });
}
