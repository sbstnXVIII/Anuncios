// Línea de tiempo maestra (segundos). La comparten la animación y la banda sonora.
export const DURATION = 25.0;
export const BPM = 120; // 1 pulso = 0.5 s; compases de 2 s que empiezan en t = 1.0
export const W = 1080;
export const H = 1920;

export const CUE = {
  // Escena 1 · el misterio
  lightSweep: 0.25,
  wordThis: 0.62,
  wordChristmas: 1.15,
  silhouette: 1.55,
  riser: 1.6,
  textExit: 2.7,
  // Escena 2 · la revelación
  reveal: 3.0,
  greenSweep: 3.35,
  meltStart: 3.5,
  naughty: 4.25,
  never: 5.0,
  soGood: 5.6,
  s2Out: 6.72,
  // Escena 3 · ingredientes en acción
  explode: 7.0,
  header: 7.25,
  focusPatty: 7.95,
  cheeseLift: 9.15,
  cheeseFall: 9.45,
  cheeseLand: 10.0,
  focusBacon: 10.65,
  focusPickles: 11.4,
  wide: 12.15,
  // Escena 4 · el montaje
  rebuild: 13.0,
  land: {
    bottomBun: 13.45, sauceBottom: 13.8, lettuce: 14.15, patty: 14.55, cheese: 14.95,
    bacon: 15.3, onion: 15.6, pickles: 15.85, sauceTop: 16.12, topBun: 17.0,
  },
  bunRise: 16.25,
  // el pan inferior espera abajo; la pila sube unida a medida que se arma (nada se atraviesa)
  stack: [[13.45, -2.6], [13.8, -2.12], [14.15, -1.6], [14.55, -0.95], [14.95, -0.5], [15.6, -0.15], [16.2, 0]],
  impact: 17.0,
  orbit: 17.1,
  // Escena 5 · hero shot
  festive: 18.0,
  title: 18.75,
  the: 19.1,
  burgerWord: 19.4,
  tagline1: 20.25,
  tagline2: 20.75,
  cta: 21.75,
  badge: 22.25,
  hat: 22.6,
  finale: 23.0,
};

export const SCENES = [
  { t: 0, name: 'El misterio' },
  { t: 3, name: 'La revelación' },
  { t: 7, name: 'Ingredientes' },
  { t: 13, name: 'El montaje' },
  { t: 18, name: 'Hero shot' },
];
