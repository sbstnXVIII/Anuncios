# THE GRINCH BURGER — Campaña motion graphics (36,4 s)

Reconstrucción completa como **pieza de motion graphics publicitario**:
nada de fotos con zoom. Todo el producto vive en un único motor **Three.js +
GSAP** donde cada capa de la hamburguesa es un objeto 3D independiente,
animado por su cuenta, con cámara cinematográfica, tipografía cinética en
español, partículas, líquidos (cheddar que se funde, salsa verde que se
vierte), iluminación animada y profundidad de campo.

| Archivo | Qué es |
|---|---|
| `the-grinch-burger-motion.mp4` | El anuncio en vídeo: 36,4 s, 1080×1920, 24 fps, H.264 + AAC estéreo con música, SFX y locución mezclados (37 MB). |
| `the-grinch-burger-motion.html` | Versión interactiva autónoma (1,03 MB): ábrela en cualquier navegador moderno. Clic = activar sonido; espacio = pausa, M = silencio, R = reiniciar. |
| `frames/` | 6 frames clave extraídos del MP4 final. |

## Las cinco escenas

- **A · Introducción (0–5,6 s)** — Composición gráfica: «ESTO / NO ES
  NAVIDAD…» entra letra a letra con escala y rotación desde direcciones
  opuestas sobre la silueta que asciende entre humo; destello de revelación
  y palabras de impacto («TRAVIESO», «NUNCA LO PROBASTE», «¡Irresistible!»)
  con la cámara empujando hacia el producto.
- **B · El armado (5,6–12,15 s)** — Cada ingrediente entra solo: el pan
  verde inferior cae desde arriba; la salsa se salpica; la lechuga gira
  desde la izquierda; la carne entra disparada y se detiene con impacto y
  chisporroteo; el cheddar cae, se estira y se extiende sobre la carne con
  goteos; el tocino se desliza crujiendo; la cebolla gira desde arriba; los
  pepinillos rebotan; la salsa verde se vierte alrededor; el pan superior
  desciende girando y cierra la hamburguesa con confeti. La cámara persigue
  cada aterrizaje, con su rótulo («a la parrilla · CARNE», «fundido ·
  CHEDDAR»…) y su propio sonido.
- **C · Exploded view (12,75–19,55 s)** — Las diez capas se separan en
  vertical y quedan suspendidas con flotación y giros por capa mientras la
  **cámara orbita** 360°; llegan las etiquetas con líneas guía
  (LECHUGA FRESCA, CARNE A LA PARRILLA, CHEDDAR FUNDIDO…) y todo se
  **recompone de forma sincronizada**, capa a capa, hasta el golpe final.
- **D · Acercamientos extremos (20–27,8 s)** — Dollys macro al cheddar
  fundido goteando, la carne chispeante con vapor, el tocino crujiente y la
  salsa verde viniendo hacia cámara, con rótulos líquidos y profundidad de
  campo muy cerrada para despertar el apetito.
- **E · Hero shot (27,8–36,4 s)** — La hamburguesa completa gira despacio
  sobre fondo festivo rojo con nieve, acebo y destellos; **THE GRINCH**
  cae letra a letra con rebote, el gorro de Papá Noel se posa sobre la G,
  la cinta BURGER se despliega, el sello «EDICIÓN LIMITADA · ¡NUEVA!» se
  estampa y el cierre «EL BOCADO MÁS INESPERADO DE LA NAVIDAD» + botón
  «¡PÍDELA YA!» remata con el acento final de la música.

## Sonido

Música original sintetizada en vivo (Web Audio, 120 BPM) con arco completo:
expectativa → impacto → ritmo de cocina → respiros antes de cada golpe →
cierre. ~90 efectos sincronizados por movimiento (sin reutilizar el mismo
sonido para todo: cada ingrediente tiene el suyo). **Locución comercial en
español latinoamericano** en siete frases, mezclada con ducking automático
sobre la música (la captura del MP4 usa exactamente la misma mezcla).

## Cómo se reproduce / reconstruye

- **Interactivo**: abre `the-grinch-burger-motion.html` (doble clic). Si el
  navegador bloquea el audio, pulsa el botón de sonido o la propia imagen;
  el anuncio reinicia con banda completa.
- **Vídeo**: cualquier reproductor; el MP4 ya trae el audio final.
- **Reconstruir el HTML**: `cd ../grinch-burger-motion && npm install && node build.mjs`
  (las voces de `assets/voice/` se incrustan solas en el build).

> Nota de calidad: el MP4 se capturó frame a frame en un entorno sin GPU
> (SwiftShader) a 540×960 y se reescaló a 1080×1920. En un navegador con GPU
> real el HTML se ve más nítido (hasta 1920p con MSAA y profundidad de
> campo completa). El MP4 es la referencia fiel de montaje, timing, color
> y sonido. Código fuente completo en `../grinch-burger-motion/`.
