// Comprueba que el coche del jugador es conducible con mandos digitales (botones on/off).
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G;
for (const gp of G.GPS) {
  const env = { rain: false, temp: 20, grip: 1, wear: 1 };
  const drivers = G.makeDrivers(12, '#e5302a', 'normal', 3);
  const R = new G.Race({ gp, env, laps: 5, drivers, seed: 4, playerStart: 'S' });
  const p = R.player, T = R.T;
  let offT = 0, asked = false, wearBefore = 0;
  // "Jugador" torpe: botones a tope o nada, reacción cada 80 ms.
  let held = { steer: 0, thr: 1, brk: 0 }, react = 0;
  while (R.state !== 'done' && R.t < 400) {
    react -= 1 / 120;
    if (react <= 0 && p.loc) {
      react = 0.08;
      const i = p.loc.i, li = (i + Math.round((40 + Math.max(0, p.speed) * 0.35) / T.ds)) % T.N;
      const tx = T.x[li] + T.nx[li] * T.line[li] * 0.6, ty = T.y[li] + T.ny[li] * T.line[li] * 0.6;
      const err = G.angDiff(Math.atan2(ty - p.y, tx - p.x), p.h);
      held.steer = err > 0.06 ? 1 : err < -0.06 ? -1 : 0;
      let vt = 1e9; for (let j = 0; j < 30; j++) vt = Math.min(vt, R.prof[(i + j) % T.N]);
      vt *= 0.9;
      held.thr = p.speed < vt ? 1 : 0; held.brk = p.speed > vt + 25 ? 1 : 0;
    }
    if (!asked && p.lapsDone === 1) { p.pitReq = 'H'; asked = true; }
    if (p.pit && !wearBefore) wearBefore = p.tyre.w;
    const evs = R.events.slice();
    R.step(1 / 120, held);
    for (const e of R.events.slice(evs.length)) if (/^pit/.test(e.t)) (R._pitEv = R._pitEv || []).push(e.t);
    if (p.surf === 'grass' || p.surf === 'gravel') offT += 1 / 120;
    if (p.finished && R.state !== 'done') R.fastForward(200);
  }
  const res = R.results(), me = res.find(r => r.human);
  const pitOk = p.pits === 1 && p.stints.join('') === 'SH' && wearBefore > 0.3 && (R._pitEv || []).join(',') === 'pitin,pitdone,pitout';
  if (!pitOk) { console.log('FALLO parada del jugador', gp.id, p.pits, p.stints, wearBefore, R._pitEv); process.exitCode = 1; }
  console.log(`${gp.id} parada=${pitOk ? 'ok' : 'MAL'} pos=${me.pos} best=${G.fmtTime(p.bestLap)} aiBest=${G.fmtTime(Math.min(...R.cars.filter(c => !c.human).map(c => c.bestLap || 1e9)))} offTrack=${offT.toFixed(1)}s respawns=${p.respawns}`);
}
