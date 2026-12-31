// Errores que ya se arreglaron una vez: cada prueba falla si alguno vuelve.
const { test, expect, abrirMenu, opcion, empezarSupervivencia, aterrizarEnExplorar } = require('./base');
const fs = require('fs'), path = require('path');

async function empezarSinGuia(page) {
  await abrirMenu(page);
  await empezarSupervivencia(page);
  await page.locator('.gc-ov').waitFor(); // guía de controles del comienzo
  await page.evaluate(() => { window.__hab.guia.cerrar(); window.__hab.finTutorial(); });
}
const perder = page => page.evaluate(() => Object.assign(window.__hab.S, { health: 1e-4 }, { res: { ...window.__hab.S.res, o2: -1e4, water: -1e4 } }));

test('perder durante el hackeo y la tormenta, y volver a intentarlo, deja una partida limpia', async ({ page }) => {
  await empezarSinGuia(page);
  await page.evaluate(() => {
    const { S, iniciarHack } = window.__hab;
    for (let i = 0; i < 3; i++) S.done[i] = true;
    iniciarHack();
    S.tormenta = { en: 0.01, activa: false, avisada: true, dura: 0, tipo: 'tornado' };
  });
  await expect(page.locator('body')).toHaveClass(/tormenta-activa/);
  await expect(page.locator('#hackBox')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__hab.S.robotsAvisados)).toBe(true);
  await perder(page);
  await expect(page.locator('#endBox h2')).toHaveText('The crew returns to Earth'); // el juego arranca en inglés
  await expect(page.locator('#endBox')).toContainText('the oxygen ran out');

  await page.locator('#againBtn').click();
  await expect(page.locator('body')).not.toHaveClass(/rosario-hack|tormenta-activa|alerta-tormenta/);
  await expect(page.locator('#hackBox')).toBeHidden();
  expect(await page.evaluate(() => window.__hab.robotsHack.length)).toBe(0);

  // En la partida nueva las tormentas vuelven cuando se desbloquean los robots.
  await page.evaluate(() => {
    const { S } = window.__hab;
    for (let i = 0; i < 3; i++) S.done[i] = true;
    S.tormenta = { en: 1, activa: false, avisada: true, dura: 0, tipo: 'ventisca' };
  });
  await expect.poll(() => page.evaluate(() => window.__hab.S.tormenta.activa)).toBe(true);
});

test('expediciones, hangar, rover, taladro y sueño', async ({ page }) => {
  await empezarSinGuia(page);

  await test.step('la ventana de expediciones muestra la tripulación y el calendario', async () => {
    await page.evaluate(() => { const H = window.__hab; while (H.PJ.length < 5) H.sumarTripulante(true); H.abrirExpedicion(); });
    await expect(page.locator('#exTripu label')).toHaveCount(4);
    await expect(page.locator('#exCal button')).toHaveCount(14);
    await page.locator('#exTripu input').first().check();
    await page.locator('#exCal button').first().click();
    await page.locator('#exOk').click();
    expect(await page.evaluate(() => window.__hab.S.expedicion.estado)).toBe('planificada');
  });

  await test.step('el hangar de los robots sigue después de encontrar hielo', async () => {
    const hangar = () => page.evaluate(() => { const h = window.__hab.hangar; let o = h; while (o && o.parent) o = o.parent; return !!h && o === window.__hab.scene; });
    await expect.poll(hangar).toBe(true);
    await page.evaluate(() => window.__hab.descubrirHielo(0, 0, 12));
    expect(await hangar()).toBe(true);
  });

  await test.step('Esc saca al jugador del rover sin abrir la pausa', async () => {
    await page.evaluate(() => { window.__hab.ver(null); window.__hab.manejarRover(true, true); });
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => window.__hab.modoRover)).toBe(false);
    await expect(page.locator('#pausa')).toBeHidden();
  });

  await test.step('la energía cuenta a todos los astronautas y Supr pide confirmación', async () => {
    await expect.poll(() => page.evaluate(() => window.__hab.S.pw.loads.filter(l => /Tripulantes/.test(l.label)).map(l => [l.label, l.w]))).toEqual([['Tripulantes (3 × 700 W)', 2100]]);
    const reflectores = () => page.evaluate(() => window.__hab.S.mods.filter(m => m.type === 'reflector').length), antes = await reflectores();
    await page.evaluate(() => window.__hab.ver(window.__hab.S.mods.find(m => m.type === 'reflector')));
    await page.keyboard.press('Delete');
    expect(await reflectores()).toBe(antes);
    await page.keyboard.press('Delete');
    expect(await reflectores()).toBe(antes - 1);
  });

  await test.step('desarmar un taladro sin perforar no paga la reparación', async () => {
    // Todo de una vez: si pasa el tiempo, puede cumplirse una misión y sumar presupuesto.
    const [ganancia, urgentes, costo] = await page.evaluate(() => {
      const H = window.__hab, m = H.addMod('taladro', null, 5, 5, 0), antes = H.S.res.mat;
      m.perforado = false; H.S.urgentes = ['perforacion']; H.ver(m);
      document.querySelector('#dem').click(); document.querySelector('#dem').click(); // pide confirmación
      return [H.S.res.mat - antes, H.S.urgentes, H.DEF.taladro.cost];
    });
    expect(urgentes).toEqual([]);
    expect(ganancia).toBe(Math.floor(costo / 2));
  });

  await test.step('quien se acuesta de madrugada se despierta ese mismo día', async () => {
    const sol = await page.evaluate(() => {
      // El aviso dura 5 segundos y en un equipo lento puede irse antes de mirarlo: se anotan todos a medida que aparecen.
      window.__avisos = '';
      new MutationObserver((cambios) => cambios.forEach((c) => c.addedNodes.forEach((n) => { window.__avisos += `${n.textContent}\n`; })))
        .observe(document.querySelector('#juego'), { childList: true, subtree: true });
      const H = window.__hab; H.S.hour = 2; H.dormirHastaManana(); return H.S.sol;
    });
    await expect.poll(() => page.evaluate(() => window.__hab.S.hour)).toBeGreaterThanOrEqual(7);
    expect(await page.evaluate(() => [window.__hab.S.sol, window.__hab.S.hour < 9])).toEqual([sol, true]);
    await expect.poll(() => page.evaluate(() => window.__avisos)).toContain('You slept 5 hours');
  });
});

test('cargar la partida desde el menú principal conserva el aspecto, el hielo descubierto y la granja', async ({ page }) => {
  await empezarSinGuia(page);
  const aspecto = () => page.evaluate(() => {
    const colores = new Set();
    window.__hab.PJ.find(p => p.id === 'cadete').g.traverse(o => { if (o.isMesh && o.material.color) colores.add(o.material.color.getHexString()); });
    return [...colores].sort();
  });
  const antes = await aspecto();
  const guardado = () => page.evaluate(() => {
    const S = window.__hab.S, g = S.mods.find(m => m.type === 'granja');
    return { hielo: S.hieloVisto.length, granja: [g.cosechaLista, g.necesitaAgua, g.necesitaSemillas] };
  });
  await page.evaluate(() => { const H = window.__hab; for (let x = -40; x <= 40; x += 8) for (let z = -40; z <= 40; z += 8) H.descubrirHielo(x, z, 6); Object.assign(H.S.mods.find(m => m.type === 'granja'), { cosechaLista: true, necesitaAgua: false, necesitaSemillas: true }); });
  const datos = await guardado();
  expect(datos.hielo).toBeGreaterThan(3);
  await page.keyboard.press('p');
  await page.locator('#pausa [data-a=guardar]').click();
  await page.locator('#pausa [data-a=slot]').first().click();
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0);
  await opcion(page, 'cargar').click();
  await page.locator('#sm-menu [data-a^=slot]').first().click();
  await expect.poll(() => page.evaluate(() => !!window.__hab && window.__hab.PJ.length)).toBeGreaterThan(2);
  expect(await aspecto()).toEqual(antes);
  expect(await guardado()).toEqual(datos);
});

test('arcade: guardar, reaparecer, terminar oleadas y recorrer los mapas', async ({ page }) => {
  // El arcade solo, sin la base alrededor.
  const lineas = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').split('\n');
  const desde = lineas.findIndex(l => l.includes('id="arcade-codigo"')) + 1, hasta = lineas.findIndex((l, i) => i > desde && l.trim() === '</script>');
  const html = lineas.slice(desde, hasta).join('\n').replace(/<\\\/script/g, '</script').replace(/<\\!--/g, '<!--');
  await page.route('**/arcade-solo.html', r => r.fulfill({ body: html, contentType: 'text/html' }));
  // Siempre los mismos mapas «al azar».
  await page.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
  await page.goto('/arcade-solo.html');

  const r = await page.evaluate(() => {
    const M = MJ.Mapa, SV = MJ.Superv, dt = 1 / 60, copia = x => JSON.parse(JSON.stringify(x, (k, v) => v === Infinity ? 'inf' : v)), r = {};
    const recargar = S => SV.crear(null, SV.sanear(copia(SV.serializar(S))));
    { // una partida guardada con un núcleo energético en el mapa se puede cargar
      const J = MJ.Juego.crear('tactica'); J.evento = { tipo: 'nucleo' };
      const K = MJ.Juego.crear(null, copia(J.serializar())); MJ.Juego.paso(K, dt, 0);
      r.nucleo = [K.evento && K.evento.tipo, K.items.items.filter(i => i.activo && i.tipo === 'nucleo').length];
    }
    { // sin oxígeno en el traje: vuelve a la base y puede caminar
      const S = SV.crear({ dificultad: 'cadete', libre: true }), j = S.jugador;
      Object.assign(j, M.puntoLibre(MJ.U.azar, M.CENTRO, M.CENTRO, 200, 250, 6), { traje: 0.01 }); SV.paso(S, dt, 0);
      r.rescate = { trabado: M.chocaCirculo(j.x, j.y, 5), salida: M.haySalida(j.x, j.y), traje: j.traje };
    }
    { // los puntos y las obras sobreviven a guardar y cargar
      let S = SV.crear({ dificultad: 'cadete', libre: true });
      S.horas = SV.HORAS_SOL * 4.2; S.solAnterior = 5; S.puntos = 100;
      const n = S.modulos.length; SV.agregar(S, 'krusty', 50, 60, false);
      S = recargar(S); r.obra = [S.modulos.length - n, S.modulos.at(-1).obra > 0];
      for (let i = 0; i < 3; i++) { SV.paso(S, dt, 0); S = recargar(S); }
      r.puntos = S.puntos;
    }
    { // el refuerzo comprado del aliado también
      const J = MJ.Juego.crear('tactica'); J.recursos = 9999;
      for (let i = 0; i < 3; i++) J.comprar({ id: 'refuerzo', ok: true, costo: 0 });
      r.aliado = [J.aliado.hpMax, MJ.Juego.crear(null, copia(J.serializar())).aliado.hpMax];
    }
    // una oleada no termina con enemigos vivos, aunque se los elimine enseguida
    r.vivosAlTerminar = 0;
    for (let g = 0; g < 4; g++) {
      const J = MJ.Juego.crear('tactica'); J.jugador.hp = J.base.hp = 1e9; J.faseT = 0;
      for (let i = 0; i < 18000 && J.oleada < 3; i++) {
        const o = J.oleada; J.nivelesPend = J.hitstop = 0;
        for (const e of J.enemigos.items) if (!e.activo) e.nacio = null; else if (J.tiempo - (e.nacio ??= J.tiempo) > 0.5) J.dañarEnemigo(e, 1e6, 0, 0, true);
        MJ.Juego.paso(J, dt, 0); J.ui.modal = null;
        if (J.oleada !== o) r.vivosAlTerminar += J.enemigos.items.filter(e => e.activo).length;
      }
      r.oleadas = (r.oleadas || 0) + J.oleada - 1;
    }
    // a todo se llega caminando: recorre el mapa desde el comienzo, de a 8 píxeles
    const alcance = (x0, y0) => {
      const s = 8, n = M.PX / s, v = new Uint8Array(n * n), pila = [[Math.round(x0 / s), Math.round(y0 / s)]];
      while (pila.length) { const [x, y] = pila.pop(); if (v[y * n + x] || M.chocaCirculo(x * s, y * s, 6)) continue; v[y * n + x] = 1; pila.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
      return (p, d) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (v[y * n + x] && Math.hypot(x * s - p.x, y * s - p.y) < d) return true; return false; };
    };
    r.inalcanzables = [];
    for (const d of MJ.DESTINOS) for (let i = 0; i < 30; i++) {
      const X = MJ.Explorar.crear({ destino: d.id }), llega = alcance(X.rover.x, X.rover.y);
      if (!X.objetivos.every(o => llega(o, 18)) || !llega(X.pelota, 14)) r.inalcanzables.push(d.id + ' ' + X.semilla);
    }
    for (let i = 0; i < 30; i++) { const J = MJ.Juego.crear('tactica'), llega = alcance(J.jugador.x, J.jugador.y); if (!M.pois.every(p => llega(p, 28))) r.inalcanzables.push('oleadas ' + M.semilla); }
    return r;
  });
  expect(r).toEqual({ nucleo: ['nucleo', 1], rescate: { trabado: false, salida: true, traje: 100 }, obra: [1, true], puntos: 100, aliado: [210, 210], vivosAlTerminar: 0, oleadas: 8, inalcanzables: [] });
});

test.describe('en un celular apaisado', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  test('en Explorar ningún botón ni panel tapa a otro', async ({ page }) => {
    await abrirMenu(page);
    await aterrizarEnExplorar(page);
    await page.locator('.gc-ov').waitFor();
    await page.keyboard.press('Enter');
    const encimados = () => page.evaluate(() => {
      const caja = e => ({ n: e.id || e.dataset.k || e.className, r: e.getBoundingClientRect() });
      const l = [...document.querySelectorAll('#explorar-app :is(.tbtn, .hud-br .chip-btn, .hud-top .chip-btn, .poi-panel, .tele, #minimap, #prompt, #heli-msg)')].map(caja).filter(c => c.r.width), mal = [];
      l.forEach((a, i) => {
        if (a.r.left < 0 || a.r.top < 0 || a.r.right > innerWidth || a.r.bottom > innerHeight) mal.push(a.n + ' fuera');
        l.slice(i + 1).forEach(b => { if (a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom) mal.push(a.n + ' y ' + b.n); });
      });
      return mal;
    });
    expect(await encimados()).toEqual([]);
    await page.evaluate(() => { const c = window.__exp.cur, p = c.site.pois[0]; c.st.x = p.x; c.st.z = p.z; });
    await expect(page.locator('#prompt')).toBeVisible();
    expect(await encimados()).toEqual([]);

    // Con el dron aparecen dos flechas más (subir y bajar) y un cartel largo.
    await page.evaluate(() => { const c = window.__exp.cur; c.st.x = c.site.start.x; c.st.z = c.site.start.z; c.st.speed = 0; });
    await expect(page.locator('#prompt')).toBeHidden();
    await page.locator('#btn-heli').tap();
    await expect.poll(() => page.evaluate(() => { const c = window.__exp.cur; if (c.dep && c.heli.attached) c.dep.T = Math.max(c.dep.T, 4.3); else if (c.dep) c.dep.T = Math.max(c.dep.T, 11); return c.ctrl; })).toBe('heli');
    await expect(page.locator('#touch-alt')).toBeVisible();
    await expect(page.locator('#heli-msg')).toBeVisible();
    expect(await encimados()).toEqual([]);
    await expect(page.locator('#heli-msg')).toContainText('Your turn to fly'); // el juego arranca en inglés
    await expect(page.locator('#heli-msg')).not.toContainText(/Mantené|Volá|sólo|como mucho/);
  });

  test('en la base los minijuegos entran en la pantalla y nada tapa el título de un módulo', async ({ page }) => {
    await empezarSinGuia(page);
    const adentro = sel => page.evaluate(s => s.map(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.width > 40 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), sel);
    for (const juego of ['cableado', 'tablero', 'taladro']) {
      await page.evaluate(j => window.__hab.abrirMinijuego(j, window.__hab.S.mods[0], () => {}), juego);
      expect(await adentro(['.mj-caja', '#mjCv', '#mjTit', '#mjCerrar'])).toEqual([true, true, true, true]);
      await page.locator('#mjCerrar').tap();
      await expect(page.locator('#minijuego')).toBeHidden();
    }
    await page.evaluate(() => window.__hab.ver(window.__hab.S.mods.find(m => m.type === 'solar')));
    expect(await page.evaluate(() => { const i = document.querySelector('#info').getBoundingClientRect(); return [...document.querySelectorAll('#btnsIzq button')].map(b => b.getBoundingClientRect()).filter(b => b.width && b.left < i.right && b.right > i.left && b.top < i.bottom && b.bottom > i.top).length; })).toBe(0);
    // El toque va a la posición real del botón: el panel usa «zoom» y se vuelve a dibujar cada segundo.
    const [x, y] = await page.evaluate(() => { const r = document.querySelector('#cx').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.touchscreen.tap(x, y);
    await expect(page.locator('#info')).toBeHidden();
  });
});

test('en Explorar la tecla R repite el aterrizaje con el rover', async ({ page }) => {
  await abrirMenu(page);
  await aterrizarEnExplorar(page);
  await page.locator('.gc-ov').waitFor();
  await page.keyboard.press('Enter');
  await page.keyboard.press('r');
  await expect(page.locator('#edl')).toBeVisible();
  await page.locator('#edl-skip').click();
  await expect(page.locator('#hud')).toBeVisible();
});
