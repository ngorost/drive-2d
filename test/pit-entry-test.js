// Parada "siempre preparada": basta con meterse por el carril de boxes (sin pedir nada antes)
// y se pone el neumático marcado en el botón BOX.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G, C = G.C;
let fail = 0;
for (const gp of G.GPS) {
  const env = { rain: false, temp: 20, grip: 1, wear: 1 };
  const R = new G.Race({ gp, env, laps: 4, drivers: [{ did: 'me', name: 'Yo', color: '#fff', human: true, skill: 1 }], seed: 2, playerPlan: [{ c: 'S', laps: 2 }, { c: 'H', laps: 2 }] });
  const p = R.player, T = R.T, pit = T.pit;
  p.nextComp = 'H';
  while (R.state !== 'done' && R.t < 200 && p.pits === 0) {
    const i = p.loc.i, li = (i + Math.round((34 + Math.max(0, p.speed) * 0.3) / T.ds)) % T.N;
    // En la segunda vuelta, al llegar a la entrada, apuntar al centro del carril.
    const u = (li - pit.sIn + T.N) % T.N, intoPit = p.lapsDone === 1 && u < pit.len && (i - pit.sIn + T.N) % T.N < pit.len;
    const off = intoPit ? G.pitOffset(T, u, 0, 0) : T.line[li];
    const tx = T.x[li] + T.nx[li] * off, ty = T.y[li] + T.ny[li] * off;
    let vt = 1e9; for (let j = 0; j < 30; j++) vt = Math.min(vt, R.prof[(i + j) % T.N]); vt = intoPit ? Math.min(vt * 0.9, 260) : vt * 0.9;
    R.step(1 / 120, { steer: G.clamp(G.angDiff(Math.atan2(ty - p.y, tx - p.x), p.h) * 2.6, -1, 1), thr: p.speed < vt ? 1 : 0, brk: p.speed > vt + 20 ? 1 : 0 });
    R.events.length = 0;
  }
  const ok = p.pits === 1 && p.tyre.c === 'H' && p.lapsDone <= 2;
  if (!ok) fail++;
  console.log(`${ok ? 'OK   ' : 'FALLO'} ${gp.id} entra en boxes sin pedirlo: paradas=${p.pits} neumático=${p.tyre.c} vuelta=${p.lapsDone}`);
}
console.log(fail ? `\n${fail} FALLOS` : '\nTODO OK');
process.exit(fail ? 1 : 0);
