# Mejora sustancial — qué se aplicó sobre la auditoría

Sobre la misma base (v1, sin reconstruir nada): se corrigieron los defectos
visuales señalados en `AUDITORIA.md` y se integró fotografía IA en el cierre,
manteniendo concepto, timing, audio y dirección artística.

## Integración foto + IA (el plato fuerte)

- **Hero final fotorrealista**: `assets/hero-cut.webp` (223 KB). Recorte de la
  hamburguesa generada en `grinch-burger-v2/assets/gen/hero.png` con GrabCut +
  descontaminación de borde (preview verificado sobre magenta/rojo, sin halo).
  Entra en **match-cut a los 19,05 s** sustituyendo al 3D en el acto 5: flash
  corto + whoosh/sparkle en la banda sonora, escala back-ease 0,95→1,0 en
  0,55 s, respiración/flotación sutil y brillo periódico. El 3D queda como
  fallback con `?nohero`.
- **Fondo festivo IA**: `assets/bg-festive.jpg` (900×1600, 115 KB; crudo en
  `bg-festive-raw.jpg`). Backdrop rojo con glow central, bokeh dorado, pinos y
  nieve; se funde sobre el fondo 3D desde los 18,0 s (opacidad máx. 0,92)
  para que el fondo navideño acompañe también al 3D antes del match-cut.
- Ambos recursos se incrustan como data-URI en el build autónomo
  (`build.mjs` lee `assets/` y sustituye los placeholders de `src/assets.js`).
  Resultado: `grinch-burger/the-grinch-burger.html` ≈ 1,35 MB, archivo único.

## Correcciones visuales de la auditoría

| Defecto (auditoría) | Corrección aplicada |
|---|---|
| Queso: tabla cuadrada flotante | Disco redondo con borde festoneado y gotas; color más profundo; sigue fundido sobre la carne tras la explosión (derretido base 0,22 → 0,3) |
| Salsa: platillo plano que no gotea | Soporte dentro del radio para que el borde doble y gotee; espiral más fino y bajo; gota frontal más larga |
| Pickles incandescentes | Emisivo reducido (1,0 → 0,3) |
| Bacon: columna vertical | Rotaciones de tira corregidas (0,3 / −0,5 / 2,65): las tres tiras en ondas horizontales |
| Impacto lavado (17,0 s) | Flash 0,52→0,28, pico de luz clave 3,8→3,2, whip atenuado, aberratio cromática ×0,26 tras el golpe, bloom más contenido |
| Escena 4 saturada | Tickers reubicados (606/1395) con salida anticipada a los 16,42 s; "STACKED WITH MISCHIEF" subido y ya no tapa la pila |
| Etiquetas que desaparecen al instante | Ventana extendida hasta rebuild+0,55 s con fade suave |
| Bastones tapando el producto | Desplazados a los laterales ([−3,55,…] y [3,6,…]) |
| Gorro de Papá Noel descentrado | Recolocado sobre la "G" (−0,22 rad, escala 1,04) |
| Carne fina | Grosor ×1,22 compensado en las capas superiores |
| Lechuga desbordando | Radios reducidos (2,28/2,02 → 2,14/1,92) |
| Tagline "CHRISTMAS BITE." recortada al entrar | Slam reducido de ×1,6 a ×1,32 |

## Verificación

- Build reproducible: `cd grinch-burger && npm install && node build.mjs`.
- 15 frames headless revisados tras los cambios (sin errores de consola);
  los 9 clave están en `frames-mejora/` (revelación, cheddar, bacon, montaje,
  impacto, fondo festivo, hero, cierre, finale).
- Hooks nuevos: `?nohero` (fuerza el cierre 100 % 3D). El resto igual:
  `?t`, `?still`, `?q=high|mid|low`, `?hd`; teclado espacio/M/R.
- Pendiente de validación en dispositivo real: el render headless usa
  SwiftShader; brillo y color pueden variar ligeramente en GPU real, y el
  audio solo se ha medido como buffer (offline correcto).

## Entregable

`grinch-burger/the-grinch-burger.html` — anuncio autónomo de 25 s, 1080×1920,
mismo concepto y banda sonora sintetizada; el cierre es ahora la foto IA
generada, con el 3D procedural conservado en los actos 1–4 y como fallback.
