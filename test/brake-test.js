// ¿Hace falta frenar? Vuelta ideal de la IA (frenadas) frente a un bot que nunca frena.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G;
const env = { rain: false, temp: 20, grip: 1, wear: 1 };
function lap(gp, mode, tyreW) {
  const d = [{ did: 'x', name: 'Bot Uno', color: '#fff', human: mode !== 'ai', skill: 1 }];
  const R = new G.Race({ gp, env, laps: 2, drivers: d, seed: 1, quali: true });
  const c = R.cars[0], T = R.T;
  if (tyreW) { R.env.wear = 0; }
  let zones = 0, inZone = false, brakeT = 0, offT = 0, minV = 1e9;
  while (R.state !== 'done' && R.t < 200) {
    let inp = null;
    if (mode !== 'ai') {
      const i = c.loc.i, li = (i + Math.round((40 + Math.max(0, c.speed) * 0.35) / T.ds)) % T.N;
      const tx = T.x[li] + T.nx[li] * T.line[li], ty = T.y[li] + T.ny[li] * T.line[li];
      const err = G.angDiff(Math.atan2(ty - c.y, tx - c.x), c.h);
      inp = { steer: G.clamp(err * 3, -1, 1), thr: 1, brk: 0 };
    }
    if (tyreW) c.tyre.w = tyreW;
    R.step(1 / 120, inp);
    if (c.lapsDone === 1) {
      const b = c.brk > 0.3 || (mode === 'ai' && c.thr === 0 && c.brk > 0);
      if (b && !inZone) zones++; inZone = b; if (b) brakeT += 1 / 120;
      if (c.surf === 'grass' || c.surf === 'gravel') offT += 1 / 120;
    }
  }
  return { best: c.lastLap, zones, brakeT, offT };
}
for (const gp of G.GPS) {
  const a = lap(gp, 'ai'), f = lap(gp, 'flat'), w = lap(gp, 'ai', 0.9);
  console.log(`${gp.id} ideal=${a.best.toFixed(2)}s frenadas=${a.zones} (${a.brakeT.toFixed(1)}s frenando) | siempre a fondo=${f.best ? f.best.toFixed(2) : '-'}s fuera=${f.offT.toFixed(1)}s | gomas al 10%=${w.best.toFixed(2)}s (+${(w.best - a.best).toFixed(2)})`);
}
