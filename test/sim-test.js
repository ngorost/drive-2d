// Prueba sin pantalla: construye todos los circuitos y simula carreras completas con IA.
// Uso: node test/sim-test.js [laps] [GP_ID]
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G;
const laps = +process.argv[2] || 10, only = process.argv[3], diff = process.argv[4] || 'normal';
let fail = 0;
for (const gp of G.GPS) {
  if (only && gp.id !== only) continue;
  const T = G.trackFor(gp);
  const info = `${gp.id} L=${T.L.toFixed(0)} N=${T.N} corners=${T.corners} minClear=${T.minClear.toFixed(0)} minR=${T.minR.toFixed(0)} straight=${(T.runLen * T.ds).toFixed(0)} pit=${T.pit.ok ? 'ok side ' + T.pit.side : 'NO'}`;
  if (!T.valid.ok) { console.log('INVALID', info, T.valid.errs.join('; ')); fail++; continue; }
  for (const rain of [false, true]) {
    const env = { rain, temp: gp.temp, night: false, grip: rain ? 0.8 : 1, wear: G.tempWear(gp.temp) * (rain ? 0.82 : 1) };
    const drivers = G.makeDrivers(12, '#e5302a', diff, 3);
    drivers[0].human = false; drivers[0].skill = 0.97;
    const R = new G.Race({ gp, env, laps, drivers, seed: 11 });
    let steps = 0, loadSum = 0, loadN = 0;
    while (R.state !== 'done' && R.t < laps * 90 + 60) { R.step(1 / 120, null); steps++; if (R.state === 'racing') { for (const c of R.cars) if (!c.pit) { loadSum += c.wearLoad; loadN++; } } }
    const res = R.results();
    const unfinished = R.cars.filter(c => !c.finished).length;
    const pits = R.cars.map(c => c.pits);
    const resp = R.cars.reduce((a, c) => a + c.respawns, 0);
    const bestLap = Math.min(...R.cars.map(c => c.bestLap || 1e9));
    const avgLap = R.cars[0].finishT ? R.cars.map(c => c.finishT / laps).reduce((a, b) => a + b) / 12 : 0;
    const badPits = pits.filter(p => p < 1 || p > 2).length;
    const maxWear = Math.max(...R.cars.map(c => c.tyre.w));
    const ok = unfinished === 0 && badPits === 0 && resp < 12;
    if (!ok) fail++;
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${info} ${rain ? 'RAIN' : 'DRY '} t=${(R.t - R.t0).toFixed(0)}s best=${bestLap.toFixed(2)} avg=${avgLap.toFixed(2)} unfinished=${unfinished} pits=[${pits}] respawns=${resp} load=${(loadSum / loadN).toFixed(2)} maxWearEnd=${maxWear.toFixed(2)} winner=${res[0].name}`);
  }
}
console.log(fail ? `\n${fail} FALLOS` : '\nTODO OK');
process.exit(fail ? 1 : 0);
