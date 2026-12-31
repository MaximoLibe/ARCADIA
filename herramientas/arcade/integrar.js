// Pone (o actualiza) el juego de la máquina arcade dentro de index.html.
// Uso: node herramientas/arcade/integrar.js ruta/al/juego.html
// El juego tiene que ser un único archivo HTML, sin nada externo. Se guarda tal cual: sólo se escapan
// «</script» y «<!--» para que el navegador no corte el bloque, y el juego lo revierte al abrir la máquina.
const fs = require('fs'), path = require('path');
const juego = process.argv[2], F = path.join(__dirname, '..', '..', 'index.html');
if (!juego) { console.error('Falta la ruta del HTML del juego.'); process.exit(1); }
const ABRE = '<script type="text/plain" id="arcade-codigo">', CIERRA = '</script>';
let h = fs.readFileSync(F, 'utf8');
const codigo = fs.readFileSync(juego, 'utf8').replace(/\r\n/g, '\n').trim().replace(/<\/script/g, '<\\/script').replace(/<!--/g, '<\\!--');
const bloque = ABRE + '\n' + codigo + '\n' + CIERRA;
const i = h.indexOf(ABRE);
if (i >= 0) h = h.slice(0, i) + bloque + h.slice(h.indexOf(CIERRA, i) + CIERRA.length);
else { const k = h.lastIndexOf('</body>'); h = h.slice(0, k) + bloque + '\n' + h.slice(k); }
fs.writeFileSync(F, h);
console.log('ok', (bloque.length / 1024).toFixed(0), 'KB');
