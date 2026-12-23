// Build: bundle JS con esbuild e incrusta imágenes, fuentes (vía fonts.gen.js)
// y locuciones como data-URI en un único HTML autocontenido.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const MIME = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const dataUri = (rel) => {
  const abs = path.join(process.cwd(), rel);
  const b64 = fs.readFileSync(abs).toString('base64');
  return `data:${MIME[path.extname(rel)]};base64,${b64}`;
};

const res = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  target: ['es2020'],
  minify: false,
  logLevel: 'info',
});
let js = res.outputFiles[0].text;

// Incrustar activos referenciados desde assets.js
const refs = new Set([...js.matchAll(/assets\/[\w./-]+/g)].map((m) => m[0]));
for (const rel of refs) {
  const uri = dataUri(rel);
  js = js.split(rel).join(uri);
  console.log('incrustado', rel, (uri.length / 1024).toFixed(0) + ' KB');
}

let html = fs.readFileSync('index.html', 'utf8');
html = html.replace('<script type="module" src="src/main.js"></script>', `<script>\n${js}\n</script>`);
const out = 'the-grinch-burger-pro.html';
fs.writeFileSync(out, html);
console.log('OK ->', out, (fs.statSync(out).size / 1024 / 1024).toFixed(2) + ' MB');
