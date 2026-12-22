# Auditoría del proyecto — THE GRINCH BURGER (2026-12-22)

> Alcance de esta pasada: solo diagnóstico. **No se modificó código.** El ZIP del repo
> (`workspace-*.zip`, 20 MB) se extrajo tal cual y se verificó reconstruyendo el anuncio.
> Evidencia visual: `auditoria/frames/` (6 frames renderizados del build real + hoja de contacto de assets v2).

---

## 1. Qué hay en el repo

El repositorio venía con **un solo archivo**: un ZIP de workspace (55 archivos, ~20 MB).
Al extraerlo aparecen tres carpetas que en realidad son **dos iteraciones del mismo anuncio**:

| Carpeta | Qué es | Tamaño |
|---|---|---|
| `grinch-burger/` | **v1 — el anuncio completo y funcional.** Three.js procedural + tipografía 2D + audio sintetizado, empaquetado en un único HTML autónomo (`the-grinch-burger.html`, 0,91 MB). | ~1,3 MB con el build |
| `grinch-burger-v2/` | **v2 — pipeline de assets.** 10 fotos/ingredientes generados con IA (`assets/gen/*.png`, 1024×1024 sobre fondo oscuro, sin recortar) + herramientas Python/JS para recortarlas, darles profundidad, generar fondos y renderizar utilería 3D a PNG. **Sin outputs ni build: la v1 no usa nada de esto.** | 16 MB |
| `uploads/` | 8 referencias visuales aportadas (anuncios de hamburguesas, Coca-Cola, Brahma, sushi, Starbucks). Solo referencia de dirección de arte; no se usan en código. | 2,8 MB |

### Cómo se ejecuta hoy

```bash
cd grinch-burger
npm install   # three 0.188.0, gsap 3.15.1, @fontsource/*, esbuild (dev)
node build.mjs
# → genera the-grinch-burger.html (autónomo: JS + fuentes incrustadas, ~0,91 MB)
```

Abrir `the-grinch-burger.html` directamente en el navegador funciona. Abrir
`src/index.html` **no** (solo contiene el marcador `/*__APP__*/`).

**Verificación realizada:** al reconstruir, el HTML generado es **byte a byte idéntico**
al que venía en el ZIP (mismo md5). Es decir: `src/` y el build commiteado están en sincronía.
Ojo: `npm install` en esta auditoría generó `grinch-burger/package-lock.json` (no existía);
se conserva porque mejora la reproducibilidad (las fuentes eran `^5`, lo demás ya venía fijado).

El anuncio es una pieza **vertical 9:16 (1080×1920 de diseño), 25 s, 5 escenas**, pensada para
reproducirse en bucle/replay en navegador. Todo es **determinista como función de t**
(`renderAt(t)`): mismo `t` ⇒ mismo frame, sin simulación acumulativa. Existen ganchos de
revisión por URL no documentados en ningún README: `?t=<seg>` (arranque en ese segundo),
`?still&t=<seg>` (frame fijo), `?q=high|mid|low`, `?hd` (render a 1920 de alto).

---

## 2. Lo que YA está terminado y verificado ✅

Verificado ejecutando el build en Chromium headless (SwiftShader) y capturando 20 frames
(0,8 s → 24,8 s), más un viewport móvil 390×844. **Sin errores de consola en ningún momento.**

### 2.1 Estructura del anuncio (director por función de tiempo)
- `src/show/cues.js` — línea de tiempo maestra compartida por imagen y sonido (25 s, 120 BPM).
- `src/show/director.js` — coreografía completa con GSAP: cámara (distancia/azimut/elevación/roll
  con whip pans), 6 luces dirigidas por pistas, fondo, flashes, viñeta, DOF, sacudidas;
  estado de las 10 capas de la hamburguesa (explosión a las 7 s, foco por ingrediente,
  reconstrucción capa a capa 13,45–17 s con rebote de aterrizaje, órbita final).
- 5 escenas: misterio (silueta entre humo) → revelación → ingredientes en acción →
  montaje con tickers → hero shot festivo rojo con wipe circular.

### 2.2 La hamburguesa procedural (Three.js, sin una sola textura externa)
Todas las texturas se hornean en GPU/canvas al arrancar:
- **Pan verde** superior/inferior: superficie de revolución con desplazamiento por ruido,
  color por vértice (corteza tostada + banda), miga del corte con textura+normal horneadas,
  ~170 semillas instanciadas orientadas por la normal.
- **Carne**: disco con corteza sellada, flecos en el borde, grasa brillante (material PBR
  triplanar con relieve y AO animable en `gfx/materials.js`).
- **Queso cheddar y salsa verde**: láminas `Drape` que se doblan sobre el soporte según un
  parámetro de fusión (goteos con retardo por ángulo, gotas en las puntas, remolino de salsa).
- **Bacon** (geometría ondulada + textura canvas con vetas), **pepinillos** (textura canvas del
  corte con semillas), **cebolla caramelizada** (46 hebras en tubo cónico fundidas),
  **lechuga** (doble lámina con ruffle y textura de nervaduras).
- Iluminación de estudio: entorno PMREM procedural con softboxes + key/rim/fill/hemi/sweep.
- Post: DOF selectivo por profundidad, bloom, aberración cromática, blur radial (whip),
  onda de choque, flash, grano y viñeta (`gfx/post.js`).

### 2.3 Tipografía y gráfico 2D (1080×1920)
- Sistema propio de sprites en canvas (`src/type/textkit.js`): extrusión 3D fingida por capas,
  gradientes, gloss, nieve sobre las letras de GRINCH, brillo (shine) animado, revelado por
  máscara. 5 fuentes OFL incrustadas (Anton, Montserrat 800, Luckiest Guy, Shrikhand, Yellowtail).
- Todo el copy animado por escenas: `THIS CHRISTMAS…`, `NAUGHTY / NEVER TASTED / So good.`,
  cabecera y captions de ingredientes, etiquetas con línea+punto proyectadas desde 3D,
  tickers laterales, título final con gorro de Santa sobre la G, cinta BURGER, badge
  `LIMITED EDITION · NEW! · CHRISTMAS 2026`, CTA `GET YOURS NOW!`, copos, doodles y destellos.

### 2.4 Decorado, partículas y fondo
- Fondo shader volumétrico: halo que sigue a la hamburguesa, rayos, humo fbm, barridos de luz
  y wipe festivo a rojo en el acto 5.
- `stage.js`: esferas navideñas, bastones y acebo 3D con entrada/salida por escena; nieve,
  polvo, bokeh y brasas como campos de puntos; ráfagas balísticas (gotas de salsa, migas,
  confeti) deterministas; onda expansiva; vapor y humo por sprites.
- `christmas.js`: esferas metálicas con tapón dorado, bastón con textura rayada, hojas de acebo.

### 2.5 Audio (100 % sintetizado, sin archivos)
- Banda sonora original a 120 BPM en `synth.js` + `soundtrack.js`: batería, bajo, pads, campanas,
  marimba, sizzle de parrilla, squelch/pour de queso, whooshes, impactos y hits de texto,
  todo sincronizado con los `CUE` visuales. Se renderiza offline en tramos paralelos con
  reverb Schroeder, EQ de bus, compresor y limitación suave.
- **Medido en la auditoría:** render completo en ~2,5 s, buffer estéreo de 25,6 s,
  pico 0,93 (normalizado), RMS ≈ −15 dBFS, 0 muestras NaN. Sano.
- El reloj de audio manda sobre la imagen cuando está activo; si no, corre en silencio con
  botón pulsante «Activar sonido». Pausa con espacio, `M` silencio, `R` repetir; pausa
  automática al ocultar la pestaña.

### 2.6 Plataforma/calidad
- Tres niveles de calidad (high/mid/low) con detección de GPU software y de móvil;
  degradación automática de resolución si baja de ~30 fps; marco 9:16 centrado en
  escritorio/móvil con controles recolocados (fuera del encuadre si hay sitio).
- Precalentamiento de shaders en los momentos clave para evitar tirones (pantalla de carga
  con barra por fases: fuentes → capas → post → audio).

---

## 3. Lo parcialmente implementado 🟡

### 3.1 La v2 (assets IA + pipeline) — herramientas listas, resultados ausentes
- `assets/gen/`: 10 imágenes de calidad comercial (hero, panes, carne, queso fundido, bacon,
  pepinillos, cebolla, lechuga, salsa). **Están sobre fondo oscuro, sin canal alfa**: ninguno
  está recortado todavía.
- Las herramientas están escritas y son sólidas, pero **dependen de rutas absolutas que no
  están en el repo**: `/tmp/gb2/cut` (salidas), `/tmp/ph/` (HDRs de Poly Haven y texturas de
  abeto/madera/linterna), `/home/user/.cache/models/*.onnx` (ISNet para recortes, Depth
  Anything V2, Real-ESRGAN x2) y `/tmp/build/node_modules` (esbuild para el estudio).
  Ninguno de esos insumos/outputs viajó en el ZIP.
- `tools/studio/studio.js` renderiza utilería 3D de alta calidad a PNG con transparencia:
  gorro de Santa con pelaje por capas, esferas con env HDR, bastón, **logo GRINCH extruido
  con pelaje de Grinch + nieve** (desde `glyphs.py`), cinta satén BURGER, ramas de abeto con
  foto-textura y acebo, farol con GLTF, gotas y mesa con nieve. Es trabajo avanzado, pero
  hoy es **código muerto**: no hay PNGs generados ni forma de regenerarlos sin recuperar
  antes los insumos externos.
- `plates.py` genera 3 fondos cinematográficos (mystery/reveal/festive) desde HDRs de estudio;
  tampoco están los JPG resultantes.
- **Conclusión:** la v2 es una segunda dirección de arte completa a medio montar. No está
  integrada en la v1 por ningún lado (0 referencias cruzadas en el código).

### 3.2 Momentos visuales concretos que flaquean (vistos en frames)
Conservando el conjunto (que es bueno), la revisión frame a frame detecta:

1. **Queso «tabla» en la explosión (8,6–9,8 s):** con la fusión reiniciada, el queso es una
   lámina cuadrada plana cuyas esquinas sobresalen del perfil de la carne; cuando el caption
   dice *melting CHEDDAR* (9,45 s) aún no ha caído ni pegado. En el hero sí se ve fundido.
2. **Remolino de salsa como «platillo» (11,1 s y 16,6 s):** el disco de salsa + espiral vistos
   de canto se leen como una placa sólida flotante, no como salsa. A 16,6 s cubre la pila
   entera como una tapa verde.
3. **Pepinillos incandescentes (11,1 s):** el material usa la textura también como mapa
   emisivo a intensidad 1,0; en primer plano se queman a blanco-verde con vetas muy marcadas.
4. **Bacon vertical en 8,6 s:** una tira aparece en vertical atravesando queso→cebolla
   (parece un tronco). A confirmar si es orientación de la tira al rotar el foco o un bug
   de rotación en `burger.apply`.
5. **Impacto a 17,0–17,6 s excesivo:** blur radial (0,75) + aberración + flash + bloom lavan
   la hamburguesa a un borrón amarillo-verde durante ~0,6 s. Como golpe es efectivo; como
   imagen, se pasa.
6. **Escena 4 (13–17 s):** el ticker rojo cruza por detrás de la hamburguesa y el texto
   `MISCHIEF` roza la parte superior del pan cuando la pila está alta; en 15,6 s la cebolla
   + bacon sobre el queso forman una maraña poco legible.
7. **Etiquetas de la escena 3 (12,4 s):** aparecen todas a la vez solo durante ~1 s antes de
   reconstruir; alguna queda al borde del marco. Su ventana es demasiado corta para leerlas.
8. **Hero final:** correcto y vistoso, pero comparado con `hero.png` de la v2 el relleno es
   menos exuberante (queso más pálido y plano, salsa más corta, bacon apenas asoma, pan
   inferior casi oculto por la lechuga). Los bastones laterales atraviesan la hamburguesa
   como pajitas. El gorro de Santa queda algo desplazado sobre la G.
9. **Entrada de palabras (0,8–1,4 s y 20,8 s):** letras gigantes translúcidas solapadas al
   hacer zoom-in; en movimiento se lee como intención, en still se ve «fantasma» (la S de
   *THIS* a 0,8 s). Aceptable, pero es el tipo de frame que se juzga en captura fija.

### 3.3 Flujo de trabajo
- No hay servidor de desarrollo: cada cambio exige `node build.mjs` y recargar el build.
- Sin tests, sin lint, sin README. Los parámetros de revisión (`?still`, `?t`, `?q`, `?hd`)
  solo se descubren leyendo `main.js`.
- Sin `.gitignore`: un `npm install` deja 44 MB de `node_modules` listos para commitear
  por accidente (ocurrió en esta auditoría; ya se limpió).

---

## 4. Lo que falta por completar 🔴

1. **Integración (o descarte consciente) de la v2.** Hay que decidir qué entra a la v1:
   fondos `plates`, utilería del `studio` (logo 3D, gorro, cintas, pinos, mesa con nieve)
   y/o ingredientes recortados — y recuperar antes los insumos (HDRs, modelos ONNX,
   `glyphs.json`) o regenerar esos outputs una sola vez y commitearlos como assets.
2. **Exportación del anuncio.** Hoy solo existe la página interactiva. No hay forma de
   exportar MP4/GIF ni de grabar por tramos para redes. El gancho `renderAt(t)` ya permite
   capturar frame a frame headless (así se hizo esta auditoría); falta el paso a vídeo.
3. **Datos de marca/comerciales.** El anuncio no lleva nombre del restaurante, precio,
   ubicación ni destino del CTA («GET YOURS NOW!» no lleva a ningún sitio ni dato).
   Tampoco hay *legal* ni logo. Además conviene confirmar el idioma del copy: todo el
   texto del anuncio está en inglés mientras la UI está en español.
4. **Reproducibilidad del pipeline v2** (ver 3.1): rutas absolutas `/tmp/...`, modelos y
   HDRs externos no versionados.
5. **Higiene de repo:** `.gitignore`, README con cómo ejecutar/revisar, decisión sobre el
   ZIP original (hoy convive con la carpeta extraída) y sobre `uploads/` (referencias:
   conservar como carpeta `referencias/` renombrada o excluir del entregable).

### Limitaciones de rendimiento a tener en cuenta
- La hamburguesa suma varios cientos de miles de triángulos (tornos de 200–260 segmentos,
  drape de queso 96×96 y salsa 220×26, lechuga 320×40 ×2). En GPU real va sobrado en
  escritorio; en móvil entra por el nivel `mid` con downscale automático.
- Los `Drape` recalcan normales por CPU cada frame mientras cambia la fusión: es el coste
  variable principal en equipos débiles (ya mitigado por la degradación automática).

---

## 5. Errores/limitaciones encontrados (resumen)
- Ningún error de ejecución: build limpio, 0 errores de consola, audio sin NaN, móvil OK.
- Defectos visuales puntuales listados en 3.2 (queso-tabla, salsa-platillo, pepinillos
  emisivos, tira de bacon vertical, impacto lavado, ticker/hero).
- Código muerto menor: exports sin usar (`prog`, `SCENES`), material de cebolla con
  transparencia activada y desactivada, `quality.minH` muta el objeto del tier compartido,
  `new THREE.Vector3()` por etiqueta/frame en `typography.js` (GC menor).
- Sin tests ni verificación automática de que `src` y el build sigan en sincronía
  (hoy lo están; conviene un chequeo `node build.mjs && git diff --exit-code` en CI).

---

## 6. Plan de trabajo propuesto (sin rehacer nada)

**Fase 0 — Higiene (rápida):** `.gitignore` (node_modules), README mínimo
(ejecución + parámetros `?still/?t/?q/?hd` + atajos de teclado), retirar el ZIP tras
confirmar la extracción, lockfile ya generado → commitear.

**Fase 1 — Pulido visual de la v1** (iteración por frames con `?still&t=`, como en esta
auditoría): esquinas del queso sin fundir, lectura de salsa/remolino, emisivo de pepinillos,
tira de bacon de 8,6 s, intensidad del impacto 17,0 s, ventana de etiquetas, ticker/texto
de la escena 4, retoque del hero contra `hero.png` (saturación y goteo del queso, presencia
del bacon y el pan inferior, posición de bastones y gorro). Cambios quirúrgicos en
`burger.js`/`toppings.js`/`director.js`/`typography.js`, conservando todo lo demás.

**Fase 2 — Integración selectiva v2:** recuperar insumos (HDRs CC0 de Poly Haven, modelos
ONNX) o generar una sola vez los outputs del `studio` y de `plates.py` y commitearlos en
`grinch-burger-v2/assets/build/`; evaluar por piezas qué suma (candidatos: logo 3D con
pelaje para el acto 5, gorro fotorrealista, pinos de esquina, fondos plates como alternativa
al shader). Los ingredientes recortados solo si se usan en planos donde la foto gane al
procedural sin romper la continuidad de capas.

**Fase 3 — Cierre comercial:** idioma del copy, marca/precio/dirección/legal, logo.
Exportación a vídeo: captura frame a frame con el harness existente (`renderAt`) →
ensamblado a MP4 1080×1920 (y variante cuadrada si se pide), con el audio ya renderizado.

**Fase 4 — QA final:** dispositivo móvil real, nivel de loudness del audio, WebGL2 no
disponible (mensaje actual), y revisión still por still de los 25 s.

---

## 7. Veredicto en una frase
La base es mucho más sólida de lo que sugiere el ZIP: **hay un anuncio completo, sonoro,
determinista y reconstruible**; lo pendiente no es construir, sino **pulir 6 momentos
visuales, decidir qué rescatar de la v2 y cerrar la parte comercial/entregable**.
