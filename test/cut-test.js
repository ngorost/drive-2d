// Atajos: la gravilla de las zonas de atajo y los puntos de control de los vértices deben bastar.
// Bots con distinta mirada y velocidad: la mejor vuelta válida saliéndose de la pista (coche
// entero fuera) no debe batir a la mejor vuelta sin salirse por más de 0,3 s. Las vueltas que
// los puntos de control anulan no cuentan. La referencia limpia incluye la vuelta de la IA más rápida.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G, C = G.C, env = { rain: false, temp: 20, grip: 1, wear: 1 };
const lim = C.W / 2 + C.KERB * 0.6 + C.CAR_W / 2;
function lap(gp, look, spd) {
  const ai = look === 'ai';
  const d = [{ did: 'x', name: 'Bot Uno', color: '#fff', human: !ai, skill: ai ? G.AI_MAX_SKILL : 1 }];
  const R = new G.Race({ gp, env, laps: 2, drivers: d, seed: 1, quali: true });
  const c = R.cars[0], T = R.T; let off = 0;
  while (R.state !== 'done' && R.t < 200) {
    if (ai) { R.step(1 / 120, null); if (c.lapsDone === 1 && Math.abs(c.loc.d) > lim && c.surf !== 'pit') off += 1 / 120; R.events.length = 0; continue; }
    const i = c.loc.i, li = (i + Math.round(look / T.ds)) % T.N;
    const err = G.angDiff(Math.atan2(T.y[li] - c.y, T.x[li] - c.x), c.h);
    let vt = 1e9; for (let j = 0; j < 30; j++) vt = Math.min(vt, R.prof[(i + j) % T.N]);
    vt *= spd;
    R.step(1 / 120, { steer: G.clamp(err * 3, -1, 1), thr: c.speed < vt ? 1 : 0, brk: c.speed > vt + 30 ? 0.6 : 0 });
    if (c.lapsDone === 1 && Math.abs(c.loc.d) > lim && c.surf !== 'pit') off += 1 / 120;
    R.events.length = 0;
  }
  return { t: c.lastLap, off };
}
let bad = 0;
for (const gp of G.GPS) {
  // Referencia "limpia": la IA más rápida (nivel Experto), que no se sale.
  const ref = lap(gp, 'ai');
  let legal = ref.off < 0.05 ? ref.t : 1e9, cut = 1e9, s = gp.id, voided = 0;
  for (const spd of [1.0, 1.1, 1.2]) for (const look of [100, 140, 180, 220, 260, 320]) {
    const r = lap(gp, look, spd);
    if (r.t == null) voided++;
    else if (r.off < 0.05) legal = Math.min(legal, r.t); else cut = Math.min(cut, r.t);
  }
  const bad1 = legal - cut > 0.3; if (bad1) bad++;
  console.log(s, 'en pista', legal.toFixed(2), '| saliéndose', cut.toFixed(2), '| anuladas', voided, bad1 ? '¡ATAJAR GANA ' + (legal - cut).toFixed(2) + ' s!' : '');
}
console.log(bad ? `FALLO: en ${bad} circuitos atajar sale a cuenta` : 'OK: atajar por fuera no sale a cuenta');
if (bad) process.exitCode = 1;
