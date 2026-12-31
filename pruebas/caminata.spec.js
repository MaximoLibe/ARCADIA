const { test, expect, abrirMenu } = require('./base');

test('la caminata mueve a los astronautas con un pie siempre en el piso', async ({ page }) => {
  await abrirMenu(page);
  const medidas = await page.evaluate(() => {
    const THREE = window.THREE, P3 = window.Personas3D, v = new THREE.Vector3();
    return [P3.persona({ gender: 'male', hair: 'black' }), P3.persona({ gender: 'female', hair: 'brown' }), P3.traje(0xecebe6)].map(m => {
      const alturas = [], zancada = [];
      for (let i = 0; i < 150; i++) {
        P3.posar(m, 'caminar', i / 50, 1 / 50);
        if (i < 50) continue; // transición desde la pose de reposo
        m.g.updateMatrixWorld(true);
        const suela = N => Math.min(...[-.09, .13].map(z => m.J['ankle' + N].localToWorld(v.set(0, -.11, z)).y));
        alturas.push(Math.min(suela('L'), suela('R')));
        zancada.push(m.J.ankleL.getWorldPosition(new THREE.Vector3()).z);
      }
      return { bajo: Math.min(...alturas), alto: Math.max(...alturas), zancada: Math.max(...zancada) - Math.min(...zancada) };
    });
  });
  for (const m of medidas) {
    expect(m.bajo).toBeGreaterThan(-.03);
    expect(m.alto).toBeLessThan(.03);
    expect(m.zancada).toBeGreaterThan(.5);
  }
});
