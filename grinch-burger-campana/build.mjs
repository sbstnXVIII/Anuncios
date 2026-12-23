// Build autónomo: bundlea src/main.js (esbuild, sin minify para conservar
// los literales) e incrusta platos de foto y voces como data-URI.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname);

const bundle = await build({
  entryPoints: [path.join(ROOT, 'src/main.js')],
  bundle: true,
  format: 'iife',
  write: false,
  target: 'es2020',
  logLevel: 'warning',
});
let js = bundle.outputFiles[0].text;

const uri = (rel, mime) =>
  'data:' + mime + ';base64,' + fs.readFileSync(path.join(ROOT, rel)).toString('base64');

function embed(rel, mime) {
  const data = uri(rel, mime);
  let n = 0;
  for (const q of ['"', "'"]) {
    const needle = q + '../' + rel + q;
    const parts = js.split(needle);
    if (parts.length > 1) n += parts.length - 1;
    js = parts.join(q + data + q);
  }
  if (!n) throw new Error('No se encontró la referencia: ' + rel);
  console.log('incrustado', rel, Math.round(data.length / 1024), 'KB x' + n);
}

for (const n of ['hero-dark', 'macro-cheese', 'macro-patty', 'macro-bacon', 'macro-sauce', 'macro-bun', 'explosion', 'final-hero'])
  embed('assets/plates/' + n + '.jpg', 'image/jpeg');
for (let i = 1; i <= 7; i++)
  embed('assets/voice/v' + i + '.mp3', 'audio/mpeg');

let html = fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
const tag = '<script type="module" src="./main.js"></script>';
if (!html.includes(tag)) throw new Error('Plantilla sin la etiqueta del módulo');
html = html.replace(tag, '<script>\n' + js + '\n</script>');

const out = path.join(ROOT, 'the-grinch-burger-campana.html');
fs.writeFileSync(out, html);
console.log('OK', out, (html.length / 1048576).toFixed(2), 'MB');
