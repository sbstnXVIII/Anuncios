// Empaqueta todo (Three.js, GSAP, fuentes, código) en un único HTML autónomo.
//   npm install && node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.dirname(fileURLToPath(import.meta.url));
const at = (...p) => path.join(root, ...p);

const fonts = [
  ['Anton', 'anton', 400],
  ['Montserrat', 'montserrat', 800],
  ['Luckiest Guy', 'luckiest-guy', 400],
  ['Shrikhand', 'shrikhand', 400],
  ['Yellowtail', 'yellowtail', 400],
];
const data = fonts.map(([family, pkg, weight]) => ({
  family,
  weight,
  data: fs.readFileSync(at('node_modules/@fontsource', pkg, 'files', `${pkg}-latin-${weight}-normal.woff2`)).toString('base64'),
}));
fs.writeFileSync(at('src/type/fonts.gen.js'), `// Generado por build.mjs (fuentes OFL incrustadas)\nexport const FONT_DATA = ${JSON.stringify(data)};\n`);

const result = await build({
  entryPoints: [at('src/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  legalComments: 'none',
  write: false,
  logLevel: 'warning',
});
const uri = (file, mime) => {
  try { return `data:${mime};base64,${fs.readFileSync(at(file)).toString('base64')}`; }
  catch { return ''; }
};
let js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
for (const n of [1, 2, 3, 4, 6, 7, 8]) {
  js = js.replace(`"__VOICE_V${n}__"`, JSON.stringify(uri(`assets/voice/v${n}.mp3`, 'audio/mpeg')));
}
const banner = '<!-- THE GRINCH BURGER · incluye three.js (MIT), GSAP (licencia estándar) y fuentes OFL -->\n';
const html = fs.readFileSync(at('src/index.html'), 'utf8').replace('/*__APP__*/', () => js).replace('<head>', () => `<head>\n${banner}`);
fs.writeFileSync(at('the-grinch-burger-motion.html'), html);
console.log(`the-grinch-burger-motion.html · ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MB`);
