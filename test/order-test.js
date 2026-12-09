// Orden final con doblados: quien termina con menos vueltas queda detrás de todos los que
// completan la distancia, aunque cruce la meta antes que ellos.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G;
let fail = 0;
for (const id of ['ESP', 'MON', 'ITA']) {
  const gp = G.GP_BY_ID[id], env = { rain: false, temp: 20, grip: 1, wear: 1 };
  const drivers = G.makeDrivers(8, '#e5302a', 'normal', 3);
  drivers[0].human = false; drivers[0].skill = 1.15;   // líder muy rápido
  drivers[1].skill = 0.62; drivers[2].skill = 0.66;    // dos muy lentos que serán doblados
  const R = new G.Race({ gp, env, laps: 6, drivers, seed: 9 });
  while (R.state !== 'done' && R.t < 900) R.step(1 / 120, null);
  const res = R.results();
  let ok = true;
  for (let k = 1; k < res.length; k++) if (res[k].laps > res[k - 1].laps) ok = false;
  // y entre los que tienen las mismas vueltas, por tiempo
  for (let k = 1; k < res.length; k++) if (res[k].laps === res[k - 1].laps && res[k].time < res[k - 1].time) ok = false;
  const lapped = res.filter(r => r.laps < res[0].laps).length;
  if (!ok || !lapped) fail++;
  console.log(`${ok && lapped ? 'OK  ' : 'FALLO'} ${id} doblados=${lapped} orden=${res.map(r => r.code + ':' + r.laps + 'v' + (r.time != null ? '@' + r.time.toFixed(1) : '')).join(' ')}`);
}
console.log(fail ? `\n${fail} FALLOS` : '\nTODO OK');
process.exit(fail ? 1 : 0);
