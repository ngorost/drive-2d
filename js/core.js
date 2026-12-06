'use strict';
// Núcleo: utilidades, constantes y datos (países, pilotos, colores).
var G = globalThis.G = globalThis.G || {};

G.TAU = Math.PI * 2;
G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
G.lerp = (a, b, t) => a + (b - a) * t;
G.smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
G.angDiff = (a, b) => { let d = (a - b) % G.TAU; if (d > Math.PI) d -= G.TAU; if (d < -Math.PI) d += G.TAU; return d; };
G.rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
G.hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
G.shuffle = (arr, rnd) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
G.fmtTime = t => { if (t == null || !isFinite(t)) return '--:--.---'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); };

// Almacenamiento local con respaldo en memoria (por si el navegador lo bloquea).
G.store = (() => {
  const mem = {}; let ok = false;
  try { const k = '__d2d'; localStorage.setItem(k, '1'); localStorage.removeItem(k); ok = true; } catch (e) { ok = false; }
  return {
    ok,
    get(k, def) { try { const v = ok ? localStorage.getItem(k) : mem[k]; return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { const s = JSON.stringify(v); try { if (ok) localStorage.setItem(k, s); else mem[k] = s; } catch (e) { mem[k] = s; } },
    del(k) { try { if (ok) localStorage.removeItem(k); } catch (e) { } delete mem[k]; }
  };
})();

// Unidades del mundo: 1 unidad ~ 12 cm. El coche mide 38 x 19.
G.C = {
  W: 110,          // ancho de pista
  KERB: 12,        // ancho de piano
  RUNOFF: 95,      // ancho de escapatoria
  LIMIT: 270,      // distancia al borde a partir de la cual hay muro
  CAR_L: 38, CAR_W: 19,
  DS: 8,           // separación de muestras de la pista
  PIT_W: 58, PIT_SPEED: 150,
  VMAX: 520, ACCEL: 340, BRAKE: 450, ENGINE_BRAKE: 85, GRIP: 560, STEER: 2.5,
  WEAR_K: 1.0
};

G.SURF = {
  asphalt: { grip: 1.00, drag: 0.00, vmax: 1.00 },
  kerb:    { grip: 0.90, drag: 0.10, vmax: 1.00 },
  pit:     { grip: 1.00, drag: 0.00, vmax: 1.00 },
  grass:   { grip: 0.55, drag: 0.75, vmax: 0.55 },
  gravel:  { grip: 0.42, drag: 2.30, vmax: 0.35 }
};

G.POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

G.COMPOUNDS = {
  S: { name: 'Blando', short: 'B', color: '#e8322f', grip: 1.0, life: 0.40 },
  H: { name: 'Duro', short: 'D', color: '#f2f2f0', grip: 0.955, life: 0.68 }
};

G.COLORS = [
  { n: 'Rojo', c: '#e5302a' }, { n: 'Azul', c: '#1f6fe5' }, { n: 'Amarillo', c: '#ffc61a' },
  { n: 'Verde', c: '#1fae5b' }, { n: 'Naranja', c: '#ff7b17' }, { n: 'Morado', c: '#8250f0' },
  { n: 'Turquesa', c: '#14bfcf' }, { n: 'Rosa', c: '#ff5ba4' }, { n: 'Blanco', c: '#f4f4f2' },
  { n: 'Negro', c: '#2a2d34' }, { n: 'Lima', c: '#9ad61e' }, { n: 'Granate', c: '#8e1b2f' }
];

// Iniciales de 3 letras a partir del apellido (sin tildes).
G.initials = name => {
  const w = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z ]/g, '').trim().split(/\s+/);
  const base = (w.length > 1 ? w[w.length - 1] : w[0] || 'JUG').toUpperCase();
  return (base + 'XXX').slice(0, 3);
};
G.cleanCode = c => String(c || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 3);

G.AI_NAMES = ['Leo Marín', 'Sofía Duarte', 'Kenji Arata', 'Marco Ventura', 'Erik Lund', 'Paul Garnier',
  'Nora Weiss', 'Tomás Rey', 'Alex Kowal', 'Hana Sato', 'Diego Salas', 'Liam Brook'];

// Grandes Premios. pts: vértices del polígono; el constructor redondea cada esquina
// (recta + curva) y escala el trazado a la longitud len.
// r: radio de curva opcional por vértice (índice -> radio).
G.GPS = [
  { id: 'BHR', country: 'Baréin', city: 'Sakhir', temp: 31, rain: 0.0, night: true, len: 9200,
    ground: '#d9bb80', band: '#cfae6f', trees: ['palm'], treeD: 0.12, rocks: 0.5, build: 0.03, water: 0, sand: 0, crowd: ['#ce1126', '#ffffff'],
    pts: [[0, 0], [36, 0], [40, 4], [36, 8], [20, 8], [16, 12], [22, 18], [34, 16], [42, 20], [40, 28], [24, 30], [10, 26], [4, 20], [-4, 14], [-4, 4]] },
  { id: 'AUS', country: 'Australia', city: 'Melbourne', temp: 22, rain: 0.15, len: 8600,
    ground: '#86ad4b', band: '#93bb57', trees: ['euca', 'round'], treeD: 0.5, rocks: 0, build: 0.08, water: 1, sand: 0, crowd: ['#00247d', '#ffcd00'],
    pts: [[0, 0], [30, 0], [24, 6], [31, 11], [38, 18], [29, 21], [22, 22], [16, 26], [6, 24], [0, 18], [4, 12], [-2, 8]] },
  { id: 'JPN', country: 'Japón', city: 'Suzuka', temp: 20, rain: 0.25, len: 9000,
    ground: '#6ea34a', band: '#7cb556', trees: ['cherry', 'pine', 'round'], treeD: 0.55, rocks: 0, build: 0.05, water: 0, sand: 0, crowd: ['#bc002d', '#ffffff'],
    pts: [[0, 0], [24, 0], [30, 4], [28, 9], [32, 13], [30, 18], [34, 22], [28, 26], [18, 24], [12, 28], [4, 26], [2, 20], [-4, 16], [-2, 8]] },
  { id: 'ESP', country: 'España', city: 'Barcelona', temp: 27, rain: 0.08, len: 8800,
    ground: '#b2b35e', band: '#9cb350', trees: ['olive', 'pine'], treeD: 0.35, rocks: 0.1, build: 0.06, water: 0, sand: 0, crowd: ['#c60b1e', '#ffc400'],
    pts: [[0, 0], [36, 0], [44, 4], [46, 12], [40, 18], [30, 17], [26, 22], [30, 30], [22, 34], [10, 30], [4, 24], [-4, 22], [-8, 14], [-6, 6]] },
  { id: 'MON', country: 'Mónaco', city: 'Montecarlo', temp: 23, rain: 0.1, len: 7400,
    ground: '#c9c0b0', band: '#86b356', trees: ['palm', 'cypress'], treeD: 0.2, rocks: 0, build: 0.9, water: 2, sand: 0, crowd: ['#ce1126', '#ffffff'],
    pts: [[0, 0], [20, 0], [24, 3], [24, 8], [28, 12], [26, 16], [20, 15], [17, 19], [19, 24], [14, 27], [8, 24], [9, 18], [4, 16], [-2, 18], [-5, 13], [-3, 6]] },
  { id: 'GBR', country: 'Gran Bretaña', city: 'Northamptonshire', temp: 16, rain: 0.45, len: 9600,
    ground: '#5f9e3f', band: '#6fb24a', trees: ['round', 'round', 'pine'], treeD: 0.45, rocks: 0, build: 0.04, water: 0, sand: 0, crowd: ['#012169', '#c8102e', '#ffffff'],
    pts: [[0, 0], [30, 0], [40, -6], [48, -2], [53, 10], [45, 8], [42, 14], [36, 12], [30, 18], [18, 20], [10, 16], [2, 18], [-8, 14], [-1, 9], [-6, 3]] },
  { id: 'BEL', country: 'Bélgica', city: 'Spa', temp: 15, rain: 0.5, len: 10000,
    ground: '#4d8a3a', band: '#5c9d45', trees: ['pine', 'pine', 'round'], treeD: 0.9, rocks: 0, build: 0.02, water: 0, sand: 0, crowd: ['#000000', '#fdda24', '#ef3340'],
    pts: [[0, 0], [12, 0], [16, -4], [24, -14], [36, -18], [46, -14], [48, -6], [42, 0], [44, 6], [38, 10], [28, 8], [22, 12], [12, 12], [4, 10], [-2, 6], [-2, 2]] },
  { id: 'NED', country: 'Países Bajos', city: 'Zandvoort', temp: 17, rain: 0.3, len: 8000,
    ground: '#dccb9c', band: '#8fb257', trees: ['shrub', 'pine'], treeD: 0.25, rocks: 0, build: 0.05, water: 0, sand: 1, crowd: ['#ff7f00', '#ff7f00', '#ffffff'],
    pts: [[0, 0], [24, 0], [30, -6], [26, -12], [18, -10], [14, -16], [4, -18], [-4, -12], [-2, -6], [-8, -2]] },
  { id: 'ITA', country: 'Italia', city: 'Monza', temp: 25, rain: 0.1, len: 9800,
    ground: '#79a845', band: '#86b851', trees: ['cypress', 'round', 'round'], treeD: 0.6, rocks: 0, build: 0.04, water: 0, sand: 0, crowd: ['#009246', '#ffffff', '#ce2b37'],
    pts: [[0, 0], [38, 0], [41, 3.5], [44, 0], [52, 2], [56, 8], [54, 14], [46, 16], [31, 16], [28, 19.5], [25, 16], [14, 17], [4, 15], [-2, 10], [-3, 4]] },
  { id: 'SGP', country: 'Singapur', city: 'Marina Bay', temp: 30, rain: 0.25, night: true, len: 8400,
    ground: '#5b6470', band: '#5f9e48', trees: ['palm', 'round'], treeD: 0.15, rocks: 0, build: 0.9, water: 1, sand: 0, crowd: ['#ef3340', '#ffffff'],
    pts: [[0, 0], [24, 0], [24, 8], [30, 8], [30, 16], [20, 16], [20, 22], [8, 22], [8, 14], [2, 14], [-2, 8], [-2, 2]] },
  { id: 'USA', country: 'Estados Unidos', city: 'Austin', temp: 27, rain: 0.1, len: 9400,
    ground: '#9bb05a', band: '#a3bb63', trees: ['round', 'shrub'], treeD: 0.3, rocks: 0.1, build: 0.05, water: 0, sand: 0, crowd: ['#b22234', '#ffffff', '#3c3b6e'],
    pts: [[0, 0], [30, 0], [36, -4], [34, -10], [26, -10], [22, -14], [26, -18], [20, -22], [8, -22], [4, -16], [8, -12], [2, -8], [-4, -6], [-4, -2]] },
  { id: 'BRA', country: 'Brasil', city: 'São Paulo', temp: 24, rain: 0.35, len: 8200,
    ground: '#5fa043', band: '#72b250', trees: ['palm', 'round', 'round'], treeD: 0.55, rocks: 0, build: 0.15, water: 0, sand: 0, crowd: ['#009c3b', '#ffdf00', '#002776'],
    pts: [[0, 0], [28, 0], [34, 6], [30, 12], [22, 10], [16, 14], [20, 20], [14, 26], [4, 24], [-2, 18], [4, 12], [-2, 8], [-6, 4]] }
];
G.GP_BY_ID = {}; G.GPS.forEach(g => G.GP_BY_ID[g.id] = g);
G.gpName = gp => 'Gran Premio de ' + (gp.id === 'NED' ? 'los Países Bajos' : gp.id === 'USA' ? 'Estados Unidos' : gp.country);

// Temperatura -> multiplicador de desgaste.
G.tempWear = t => G.clamp(0.85 + (t - 15) * 0.016, 0.8, 1.15);

// Condiciones de una carrera concreta (clima sorteado según el país).
G.makeEnv = (gp, seed) => {
  const r = G.rng(seed || (Date.now() & 0xffffff));
  const rain = r() < gp.rain;
  const temp = Math.round(gp.temp + (r() * 6 - 3) - (rain ? 4 : 0));
  return { rain, temp, night: !!gp.night, grip: rain ? 0.8 : 1, wear: G.tempWear(temp) * (rain ? 0.82 : 1) };
};
