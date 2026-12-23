# Entregables — The Grinch Burger

Todo lo entregable está en esta carpeta. El código fuente y los materiales
originales quedan en el resto del workspace (ver mapa al final).

## Archivos finales

| Archivo | Qué es |
|---|---|
| `the-grinch-burger.mp4` | **El anuncio en vídeo**: 25 s, 1080×1920, 24 fps, H.264 + audio AAC estéreo (44 MB). Renderizado frame a frame desde el HTML. |
| `the-grinch-burger.html` | **El anuncio interactivo autónomo**: archivo único de 1,35 MB. Ábrelo en cualquier navegador moderno; se reproduce solo (espacio = pausa/reanudar, M = silencio, R = reiniciar). |
| `AUDITORIA.md` | Diagnóstico completo del proyecto original y plan de mejora por fases. |
| `MEJORA.md` | Resumen de la mejora aplicada: correcciones visuales e integración de la foto IA en el cierre. |
| `frames-mejora/` | 9 frames clave de la versión mejorada (revelación, cheddar, bacon, montaje, impacto, fondo festivo, hero, cierre y finale). |

## Cómo se reproduce / reconstruye

- **Ver el anuncio**: abre `the-grinch-burger.html` en el navegador (doble clic).
  Atajos: `?t=23` empieza en el segundo indicado, `?still` lo congela para
  capturas, `?nohero` fuerza el cierre 100 % 3D sin la foto IA.
- **Ver el vídeo**: cualquier reproductor; el MP4 ya trae el audio mezclado.
- **Reconstruir el HTML** desde el código fuente:
  `cd ../grinch-burger && npm install && node build.mjs`
  (las fotos de `grinch-burger/assets/` se incrustan solas en el build).

## Mapa del workspace (fuentes y materiales)

| Carpeta | Contenido |
|---|---|
| `grinch-burger/` | Código fuente del anuncio (Three.js + GSAP) y los originales del HTML y el MP4. |
| `grinch-burger-v2/` | Pipeline experimental anterior (assets IA, herramientas Python). De aquí salió la foto del hero. |
| `uploads/` | Referencias visuales originales (8 anuncios de inspiración). |
| `auditoria/` | Auditoría y frames de la versión original (`frames/`) junto a la mejora (`frames-mejora/`, `MEJORA.md`). |
| `workspace-…zip` | Paquete original recibido de GitHub (respaldo, 20 MB). |

> Nota de calidad: el MP4 se renderizó en un entorno sin GPU (SwiftShader),
> con el lienzo interno a 540×960 y reescalado a 1080×1920. El HTML en un
> navegador con GPU real se ve más nítido; el MP4 es la referencia fiel de
> montaje, timing, color y sonido.

---

## Campaña 2026 — pieza desde cero (`campana/`)

Nueva campaña cinematográfica de **35 s** construida desde cero: fotografía
gastronómica IA, tipografía cinética en español, música original sintetizada
(116 BPM con campanas navideñas), diseño sonoro de cocina y **locución
comercial en español latinoamericano**.

| Archivo | Qué es |
|---|---|
| `campana/the-grinch-burger-campana.mp4` | El anuncio en vídeo: 35 s, 1080×1920 nativo, 24 fps, H.264 + AAC (con la voz mezclada). |
| `campana/the-grinch-burger-campana.html` | Versión interactiva autónoma (3,7 MB): clic para activar el audio; espacio = pausa, M = silencio, R = reiniciar. |
| `campana/frames-campana/` | 6 frames clave de las 5 escenas a resolución completa. |

Estructura: gancho (0–4 s) → aparición (4–10 s) → el antojo en macro
(10–20 s) → explosión visual (20–28 s) → presentación final (28–35 s).
Código fuente en `../grinch-burger-campana/` (`npm install && node build.mjs`
reconstruye el HTML; las fotos y voces se incrustan solas).

---

## Campaña motion graphics (`campana-motion/`) — versión vigente

Reconstrucción radical como **motion graphics publicitario de verdad**
(36,4 s): motor Three.js + GSAP con cada ingrediente como capa 3D
independiente, cámara orbital, macro shots, tipografía cinética en español
y locución comercial. Sin fotos ni zooms: es animación por capas de extremo
a extremo.

| Archivo | Qué es |
|---|---|
| `campana-motion/the-grinch-burger-motion.mp4` | El anuncio en vídeo: 36,4 s, 1080×1920, 24 fps, H.264 + AAC (música, SFX y voz mezclados). |
| `campana-motion/the-grinch-burger-motion.html` | Versión interactiva autónoma (1,03 MB). |
| `campana-motion/frames/` | 6 frames clave (A–E) extraídos del MP4 final. |

Escenas: A introducción tipográfica → B armado capa por capa → C exploded
view con órbita y etiquetas → D acercamientos extremos → E hero shot con el
nombre animado. Detalle completo en `campana-motion/README.md`. Código
fuente en `../grinch-burger-motion/` (`npm install && node build.mjs`).

---

## Campaña PRO — imágenes externas animadas (`campana-pro/`) — versión vigente

Tercera iteración: **fotografía generada con IA integrada como capas
animadas reales** (36,4 s). Los ingredientes se extrajeron como recortes
con alfa y se animan con física (vuelo, aterrizaje con squash, exploded
view con parallax y etiquetas); las placas macro llevan recortes en
primer plano con movimiento de cámara — nada de diapositivas.

| Archivo | Qué es |
|---|---|
| `campana-pro/the-grinch-burger-pro.mp4` | El anuncio en vídeo: 36,4 s, 1080×1920, 24 fps, H.264 + AAC (23 MB). |
| `campana-pro/the-grinch-burger-pro.html` | Versión interactiva autónoma (4,3 MB): reproducir, pausar, silenciar y repetir. |
| `campana-pro/frames/` | 6 frames clave (A–E) del MP4 final. |

Escenas: A misterio tipográfico → B armado capa por capa → C exploded
view etiquetado → D macros con recortes en primer plano → E póster hero
con CTA. Detalle en `campana-pro/README.md`. Código fuente en
`../grinch-burger-pro/` (`npm install && npm run build`).
