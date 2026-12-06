// Lista las curvas de cada circuito: giro total y velocidad de paso por la trazada.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G, C = G.C;
for (const gp of G.GPS) {
  const T = G.trackFor(gp), v = G.speedProfile(T, C.GRIP);
  // mínimos locales de velocidad por debajo del 85 % de la punta = puntos de frenada
  const mins = [];
  for (let i = 0; i < T.N; i++) { const a = v[(i - 1 + T.N) % T.N], b = v[(i + 1) % T.N]; if (v[i] <= a && v[i] < b && v[i] < C.VMAX * 0.85) mins.push(Math.round(v[i])); }
  console.log(gp.id, 'curvas lentas (vel. mínima):', mins.join(' '), '| punta', C.VMAX);
}
