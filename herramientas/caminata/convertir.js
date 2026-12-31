// Pasa la animación de caminar de un .glb a los ángulos de las articulaciones de Personas3D (index.html).
// Uso: npm ci && node herramientas/caminata/convertir.js caminar.glb
// Imprime la constante CAMINATA lista para pegar en index.html.
const fs = require('fs');
const T = require('three-r128');

const archivo = process.argv[2];
if (!archivo) { console.error('Uso: node herramientas/caminata/convertir.js archivo.glb'); process.exit(1); }

/* ---------- lectura del .glb ---------- */
const buf = fs.readFileSync(archivo);
const largoJson = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.toString('utf8', 20, 20 + largoJson));
const bin = buf.subarray(28 + largoJson);
const COMP = { SCALAR: 1, VEC3: 3, VEC4: 4 };
function leer(i) {
  const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView], n = COMP[a.type];
  if (a.componentType !== 5126 || v.byteStride) throw new Error('Se esperaban datos float32 sin intercalar');
  const o = (v.byteOffset || 0) + (a.byteOffset || 0);
  return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (_, c) => bin.readFloatLE(o + 4 * (k * n + c))));
}
const anim = gltf.animations[0], pistas = {};
for (const c of anim.channels) {
  const s = anim.samplers[c.sampler];
  pistas[gltf.nodes[c.target.node].name + '.' + c.target.path] = leer(s.output);
  if (c.target.path === 'rotation' && leer(s.input).length > 1) pistas.tiempos = leer(s.input).map(x => x[0]);
}
const DUR = pistas.tiempos[pistas.tiempos.length - 1] - pistas.tiempos[0];
const CUADROS = pistas.tiempos.length - 1; // el último cuadro repite el primero
const q = (hueso, k) => { const p = pistas[hueso + '.rotation']; return p ? new T.Quaternion(...p[p.length > 1 ? k : 0]) : new T.Quaternion(); };

/* ---------- paso al esqueleto del juego ----------
   Los dos miran a +z y tienen la izquierda en +x. El maniquí descansa con los brazos en cruz y el juego con los brazos
   caídos: GIRO lleva de una postura a la otra. La clavícula se suma al hombro porque el juego no la tiene. */
const Z = new T.Vector3(0, 0, 1);
const GIRO = { L: new T.Quaternion().setFromAxisAngle(Z, Math.PI / 2), R: new T.Quaternion().setFromAxisAngle(Z, -Math.PI / 2) };
const HUESOS = {
  pelvis: k => q('cadera', k), spine: k => q('columna', k).multiply(q('columna2', k)), chest: k => q('pecho', k),
  neck: k => q('cuello', k), head: k => q('cabeza', k),
};
for (const N of ['L', 'R']) {
  const g = GIRO[N], inv = g.clone().invert();
  HUESOS['shoulder' + N] = k => q('clavicula.' + N, k).multiply(q('brazo.' + N, k)).multiply(g);
  HUESOS['elbow' + N] = k => inv.clone().multiply(q('antebrazo.' + N, k)).multiply(g);
  HUESOS['wrist' + N] = k => inv.clone().multiply(q('mano.' + N, k)).multiply(g);
  HUESOS['hip' + N] = k => q('muslo.' + N, k);
  HUESOS['knee' + N] = k => q('pierna.' + N, k);
  HUESOS['ankle' + N] = k => q('pie.' + N, k);
}
const angulos = {};
for (const n in HUESOS) {
  angulos[n] = [];
  for (let k = 0; k < CUADROS; k++) {
    const e = new T.Euler().setFromQuaternion(HUESOS[n](k)), v = [e.x, e.y, e.z], ant = angulos[n][k - 1];
    if (ant && v.some((x, i) => Math.abs(x - ant[i]) > .6)) throw new Error('Salto de ángulos en ' + n + ', cuadro ' + k);
    angulos[n].push(v);
  }
}

/* ---------- altura de la pelvis y velocidad natural, con las medidas de las piernas del juego ---------- */
const TALON = [0, -.11, -.09], PUNTA = [0, -.11, .13];
const cadera = pistas['cadera.translation'], medioX = cadera.reduce((s, v) => s + v[0], 0) / cadera.length;
const pie = (N, k, p) => {
  const s = N === 'L' ? 1 : -1, eu = n => new T.Euler(...angulos[n][k]), v = new T.Vector3(...p);
  v.applyEuler(eu('ankle' + N)).add(new T.Vector3(0, -.41, 0)).applyEuler(eu('knee' + N)).add(new T.Vector3(0, -.44, 0));
  return v.applyEuler(eu('hip' + N)).add(new T.Vector3(s * .09, -.02, 0)).applyEuler(eu('pelvis'));
};
const alto = [], lado = [], apoyo = [];
for (let k = 0; k < CUADROS; k++) {
  let min = null;
  for (const N of ['L', 'R']) for (const [i, p] of [TALON, PUNTA].entries()) { const v = pie(N, k, p); if (!min || v.y < min.v.y) min = { v, N, p, i }; }
  alto.push(-min.v.y - .98); lado.push(cadera[k][0] - medioX); apoyo.push(min);
}
// velocidad con que retrocede el pie apoyado = velocidad del cuerpo. La mediana deja afuera los cuadros en que el talón recién toca
const retro = apoyo.map((a, k) => (a.v.z - pie(a.N, (k + 1) % CUADROS, a.p).z) * CUADROS / DUR).sort((a, b) => a - b);
const VEL = retro[CUADROS >> 1];

/* ---------- salida: milésimas de radián y milímetros ---------- */
const mil = l => '[' + l.map(x => Math.round(x * 1000)).join(',') + ']';
console.error('altura (mm):', mil(alto), '\nrebote original (mm):', mil(cadera.map(v => v[1] - .97)));
console.log(`const CAMINATA={dur:${+DUR.toFixed(4)},vel:${VEL.toFixed(3)},x:${mil(lado)},y:${mil(alto)},huesos:{`);
console.log(Object.keys(angulos).map(n => ` ${n}:[${[0, 1, 2].map(i => mil(angulos[n].map(v => v[i]))).join(',')}]`).join(',\n') + '}};');
