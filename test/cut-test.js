// Atajos: bots que recortan curvas (apuntan lejos, por dentro). Toda vuelta en la que el coche
// entero sale de la pista debe quedar anulada; se muestran los tiempos frente a la IA experta.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G, env = { rain: false, temp: 20, grip: 1, wear: 1 };
function lap(gp, look, spd) {
  const d = [{ did: 'x', name: 'Bot Uno', color: '#fff', human: look > 0, skill: G.AI_MAX_SKILL - 0.02 }];
  const R = new G.Race({ gp, env, laps: 2, drivers: d, seed: 1, quali: true });
  const c = R.cars[0], T = R.T; let inv = 0, out = 0;
  while (R.state !== 'done' && R.t < 200) {
    let inp = null;
    if (look > 0) {
      const i = c.loc.i, li = (i + Math.round(look / T.ds)) % T.N;
      const err = G.angDiff(Math.atan2(T.y[li] - c.y, T.x[li] - c.x), c.h);
      let vt = 1e9; for (let j = 0; j < 30; j++) vt = Math.min(vt, R.prof[(i + j) % T.N]);
      vt *= spd;
      inp = { steer: G.clamp(err * 3, -1, 1), thr: c.speed < vt ? 1 : 0, brk: c.speed > vt + 30 ? 0.6 : 0 };
    }
    R.step(1 / 120, inp);
    if (c.lapsDone === 1 && !c.pit && Math.abs(c.loc.d) > R.limit) out = 1;
    for (const e of R.events) if (e.t === 'lap' && e.invalid) inv++;
    R.events.length = 0;
  }
  return { t: c.lastLap, best: c.bestLap, inv, out };
}
let bad = 0;
for (const gp of G.GPS) {
  const a = lap(gp, 0);
  let line = `${gp.id} IA experta=${a.best.toFixed(2)}`;
  for (const look of [260, 380]) for (const spd of [1.15, 1.35]) {
    const b = lap(gp, look, spd);
    line += ` | atajo${look}x${spd}=${b.t.toFixed(2)}${b.inv ? ' (anulada)' : ''}`;
    if (b.out && !b.inv) { bad++; line += ' ¡SIN ANULAR!'; }
  }
  console.log(line);
}
console.log(bad ? `FALLO: ${bad} vueltas fuera de pista sin anular` : 'OK: todas las vueltas fuera de pista quedan anuladas');
if (bad) process.exitCode = 1;
