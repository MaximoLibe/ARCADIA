// Errores visuales ya corregidos: textos cortados, cosas encimadas y restos de otra pantalla.
const { test, expect, abrirMenu, empezarSupervivencia } = require('./base');

async function empezar(page) {
  await abrirMenu(page);
  await empezarSupervivencia(page);
  await page.locator('.gc-ov').waitFor(); // guía de controles del comienzo
  await page.evaluate(() => window.__hab.guia.cerrar());
}
// Pares de elementos visibles que se enciman.
const encimados = (page, selectores) => page.evaluate(sel => {
  const l = sel.flatMap(s => [...document.querySelectorAll(s)].map(e => ({ s, r: e.getBoundingClientRect(), v: getComputedStyle(e).visibility }))).filter(c => c.r.width && c.v !== 'hidden'), mal = [];
  l.forEach((a, i) => l.slice(i + 1).forEach(b => { if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) mal.push(`${a.s} y ${b.s}`); }));
  return mal;
}, selectores);

test('la base se ve entera en la computadora', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await empezar(page);

  await test.step('los recuadros del tutorial no se salen de la pantalla', async () => {
    await expect(page.locator('#tuSig')).toBeVisible();
    for (let paso = 1; await page.evaluate(() => !!window.__hab.tutorial); paso++) {
      await expect(page.locator('#tuCaja h4')).toContainText(`${paso}/`);
      await expect.poll(() => page.evaluate(() => { const r = document.querySelector('#tuCaja').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), `paso ${paso}`).toBe(true);
      await page.evaluate(() => window.__hab.sigTutorial());
    }
  });

  await test.step('el panel de un módulo no tapa los indicadores y los números van en el idioma elegido', async () => {
    await page.evaluate(() => window.__hab.ver(window.__hab.S.mods.find(m => m.type === 'granja')));
    expect(await encimados(page, ['#stats', '#info', '#btnsIzq'])).toEqual([]);
    await expect(page.locator('#info')).toContainText('1,676 W'); // el juego arranca en inglés
  });

  await test.step('un minijuego no deja restos en el siguiente', async () => {
    const pintado = () => page.evaluate(() => new Promise(listo => requestAnimationFrame(() => requestAnimationFrame(() => listo([...document.querySelector('#mjCv').getContext('2d').getImageData(0, 0, 720, 40).data].some(v => v))))));
    const abrir = j => page.evaluate(j => window.__hab.abrirMinijuego(j, window.__hab.S.mods[0], () => {}), j);
    await abrir('taladro');
    await expect.poll(pintado).toBe(true);
    await abrir('limpiar');
    await expect.poll(pintado).toBe(false);
    await page.locator('#mjCerrar').click();
  });

  await test.step('la grilla de construcción está hecha de tramos cortos en las dos direcciones', async () => {
    const tramos = await page.evaluate(() => {
      let g; window.__hab.scene.traverse(o => { if (o.isLineSegments && o.material.opacity === .32) g = o.geometry.attributes.position; });
      let x = 0, z = 0, largo = 0;
      for (let i = 0; i < g.count; i += 2) { const dx = Math.abs(g.getX(i) - g.getX(i + 1)), dz = Math.abs(g.getZ(i) - g.getZ(i + 1)); dx ? x++ : z++; largo = Math.max(largo, dx + dz); }
      return { iguales: x === z && x > 0, largo };
    });
    expect(tramos.iguales).toBe(true);
    expect(tramos.largo).toBeLessThan(5);
  });
});

test.describe('en un celular apaisado', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  test('manejando al cadete, las misiones, el minimapa y los controles no se tapan', async ({ page }) => {
    await empezar(page);
    const cosas = ['#stats', '#clockbox', '#btnsIzq', '#mision', '#minimapa', '#mmSala', '.tc-cruz button', '.tc-abc button', '.tc-pausa', '.tc-obj', '#btnMapa'];
    await page.evaluate(() => { window.__hab.finTutorial(); window.__hab.setModoCadete('arriba'); });
    await expect(page.locator('#tactil')).toBeVisible();
    await expect(page.locator('#mision')).toHaveClass(/mostrar/); // la misión se anuncia sola al terminar el tutorial
    await expect.poll(() => encimados(page, cosas)).toEqual([]);
    await page.locator('.tc-obj').tap();
    await expect(page.locator('#mision')).not.toHaveClass(/mostrar/);
  });
});
