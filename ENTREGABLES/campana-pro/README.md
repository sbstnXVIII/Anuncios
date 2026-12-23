# THE GRINCH BURGER — Versión PRO (motion graphics + imágenes externas animadas)

**Producción vigente.** 36,4 s · 1080×1920 · 24 fps · H.264 + AAC.

| Archivo | Qué es |
|---|---|
| `the-grinch-burger-pro.mp4` | El anuncio en vídeo (23 MB), renderizado frame a frame a 24 fps con la mezcla final de música, SFX y locución. |
| `the-grinch-burger-pro.html` | HTML interactivo autónomo (4,3 MB): botón de reproducción, pausa, silencio y repetir. Sin dependencias: imágenes, fuentes y voces van incrustadas. |
| `frames/` | 6 frames clave extraídos del MP4 final (A–E). |

## Concepto

Las imágenes generadas con IA **no aparecen como diapositivas**: se
convirtieron en **recortes con alfa** (clave de color magenta con
flood-fill y despillado en OpenCV) y viven como **capas independientes**
que vuelan, rotan, aterrizan con squash elástico, se separan con
parallax y orbitan cámara. Las placas macro de fondo se mueven con
cámara lenta (Ken Burns) mientras el recorte del ingrediente actúa en
primer plano: composición viva de extremo a extremo.

## Estructura (AIDA)

- **A · Misterio (0–5,6 s)** — Tipografía cinética “ESTA NAVIDAD / ALGO
  TRAVIESO” sobre la silueta de la hamburguesa entre humo; destello de
  revelación y “NUNCA LO PROBASTE · ¡Irresistible!”.
- **B · Armado (5,6–12,75 s)** — Cada ingrediente (pan inferior, lechuga,
  carne, cheddar, tocino, cebolla y pepinillos, tomate, pan con ajonjolí)
  entra volando desde fuera de cuadro y aterriza en la pila con
  micro-rebote; captions de producto sincronizados con la locución.
- **C · Exploded view (12,75–20 s)** — La cámara orbita y las capas se
  separan verticalmente con etiquetas y líneas guía; luego se recompone.
- **D · Macros (20–27,8 s)** — Cheddar fundido, carne a la parrilla,
  tocino crujiente y salsa verde: placa fotográfica con movimiento de
  cámara + recorte en primer plano flotando con parallax, vapor y
  rótulos cinéticos.
- **E · Hero (27,8–36,4 s)** — Póster final: hamburguesa en capas con
  respiración suave, “THE GRINCH BURGER” animado letra a letra, sello
  “EDICIÓN LIMITADA”, frase de cierre y CTA “¡PÍDELA YA!” con brillo,
  confeti y destellos.

## Sonido

Música original sintetizada a 120 BPM (mismo arreglo maestro de la
versión motion) + 7 locuciones en español latino con ducking
automático bajo la voz. Validado: mezcla 36,4 s, pico 0,75, RMS 0,117,
sin NaN.

## Reconstruir

```
cd grinch-burger-pro
npm install && npm run build   # genera the-grinch-burger-pro.html
```

El código (`src/main.js`) dibuja cada frame como función pura del
tiempo `draw(t)`, lo que permite capturar el MP4 de forma determinista
y reproducir cualquier instante exacto (`?still&t=8.9`).

> Nota: el entorno de captura no tenía GPU; los frames se renderizaron
> a 540×960 internos y se escalaron con lanczos a 1080×1920. El HTML en
> un navegador real dibuja a 1080×1920 nativos.
