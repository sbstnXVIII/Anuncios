// Línea de tiempo maestra (segundos). La comparten la animación y la banda sonora.
// A · Introducción (0–5,6) → B · Armado capa por capa (5,6–12,15)
// → C · Exploded view + recomposición (12,75–19,55)
// → D · Acercamientos extremos (20–27,8) → E · Hero shot (27,8–36,4)
export const DURATION = 36.4;
export const BPM = 120; // 1 pulso = 0,5 s; compases de 2 s
export const W = 1080;
export const H = 1920;

export const CUE = {
  // A · el misterio: tipografía cinética sobre la silueta entre humo
  lightSweep: 0.25,
  wordThis: 0.55,
  wordChristmas: 1.15,
  silhouette: 1.7,
  riser: 1.85,
  textExit: 2.85,
  // destello de revelación + palabras de impacto sobre la hamburguesa completa
  reveal: 3.0,
  greenSweep: 3.35,
  naughty: 3.35,
  never: 4.3,
  soGood: 4.95,
  s2Out: 5.35,
  asmStart: 5.6, // segundo destello: la hamburguesa se desarma y empieza el armado
  // B · el armado: cada ingrediente entra por su cuenta y aterriza en la pila
  meltStart: 5.6,
  header: 6.3,
  focusPatty: 7.8,
  cheeseLift: 8.15,
  cheeseFall: 8.3,
  cheeseLand: 8.7,
  focusBacon: 9.5,
  focusPickles: 10.5,
  land: {
    bottomBun: 6.15, sauceBottom: 6.6, lettuce: 7.15, patty: 7.8, cheese: 8.7,
    bacon: 9.5, onion: 10.05, pickles: 10.5, sauceTop: 11.1, topBun: 11.9,
  },
  impact: 12.15, // golpe del pan superior: hamburguesa completa
  // C · exploded view: las capas se separan, la cámara orbita y luego se recompone
  explode: 12.75,
  orbit: 13.0,
  wide: 16.4,
  rebuild: 18.2,
  land2: {
    bottomBun: 18.2, sauceBottom: 18.35, lettuce: 18.5, patty: 18.65, cheese: 18.8,
    bacon: 18.95, onion: 19.1, pickles: 19.25, sauceTop: 19.4, topBun: 19.55,
  },
  bunRise: 19.35,
  stack: [[18.2, 0], [19.55, 0]],
  // E · hero shot (la escena D vive entre 20 y 27,8 s, guiada por la cámara)
  festive: 27.8,
  title: 28.6,
  the: 28.25,
  burgerWord: 29.3,
  tagline1: 30.2,
  tagline2: 30.8,
  cta: 32.2,
  badge: 32.7,
  hat: 33.5,
  finale: 34.1,
};

export const SCENES = [
  { t: 0, name: 'El misterio' },
  { t: 5.6, name: 'El armado' },
  { t: 12.75, name: 'Exploded view' },
  { t: 20.0, name: 'Acercamientos' },
  { t: 27.8, name: 'Hero shot' },
];
