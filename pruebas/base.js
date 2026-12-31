// Base común: abre el juego sin depender de Internet y hace fallar la prueba ante cualquier error de JavaScript.
const { test: base, expect } = require('@playwright/test');
const path = require('path');

const modulo = (...partes) => path.join(__dirname, '..', 'node_modules', ...partes);

// Las mismas versiones de three.js que pide index.html, servidas desde node_modules.
// Si el juego cambia de versión, hay que actualizar esta lista y package.json.
const LIBRERIAS = {
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js': modulo('three-r128', 'build', 'three.min.js'),
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js': modulo('three-r160', 'build', 'three.module.js'),
};
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const CORS = { 'access-control-allow-origin': '*' };

async function simularInternet(page, errores) {
  await page.route(url => url.hostname !== '127.0.0.1', ruta => {
    const url = new URL(ruta.request().url());
    const libreria = LIBRERIAS[url.href];
    if (libreria) return ruta.fulfill({ path: libreria, contentType: 'text/javascript', headers: CORS });
    if (url.hostname === 'fonts.googleapis.com') return ruta.fulfill({ body: '', contentType: 'text/css', headers: CORS });
    if (url.hostname === 'trek.nasa.gov' && ruta.request().resourceType() === 'image') return ruta.fulfill({ body: PIXEL, contentType: 'image/png', headers: CORS });
    errores.push(`Pedido externo no previsto en pruebas/base.js: ${url.href}`);
    return ruta.abort();
  });
  // vr-puente.js busca un visor de realidad virtual en localhost:8080: acá nunca hay uno conectado.
  await page.routeWebSocket('ws://localhost:8080/ws', ws => ws.close());
}

const test = base.extend({
  errores: [async ({ page }, usar) => {
    const errores = [];
    page.on('pageerror', e => errores.push(`Error sin capturar: ${e.stack || e.message}`));
    page.on('console', m => { if (m.type() === 'error') errores.push(`console.error: ${m.text()}`); });
    await simularInternet(page, errores);
    await usar(errores);
    expect(errores, 'errores de JavaScript durante la prueba').toEqual([]);
  }, { auto: true }],
});

async function abrirMenu(page) {
  await page.goto('/index.html');
  await expect(page.locator('#splash')).toHaveCount(0); // la insignia se va sola a los 3 segundos
  await expect(opcion(page, 'jugar')).toBeVisible();
}

// Botones del menú principal por su acción, que no cambia con el idioma.
const opcion = (page, accion) => page.locator(`#sm-menu [data-a="${accion}"]`);

// Entra a Supervivencia con un perfil completo y salta el descenso y el timelapse.
async function empezarSupervivencia(page) {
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
}

// Entra a Explorar y salta el descenso y el aterrizaje. Los botones están en la página antes de que el modo termine
// de cargar, y un clic en ese momento no hace nada: la lista de lugares indica que ya responden.
async function aterrizarEnExplorar(page) {
  await opcion(page, 'jugar').click();
  await opcion(page, 'explorar').click();
  await expect(page.locator('#site-list .site')).toHaveCount(5);
  await page.locator('#btn-deploy').click();
  await page.locator('[data-d="saltar"]').click();
  await page.locator('#edl-skip').click();
  await expect(page.locator('#explorar-app #hud')).toBeVisible();
}

module.exports = { test, expect, abrirMenu, opcion, empezarSupervivencia, aterrizarEnExplorar };
