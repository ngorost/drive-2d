// Puntos de control en los vértices: abrirse por fuera o pisar un poco el interior vale;
// cruzar por dentro del vértice muy lejos del asfalto o saltarse medio circuito, no.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G, C = G.C;
let fail = 0;
// Mueve al coche del jugador por un camino dado (índice -> desplazamiento lateral) durante dos vueltas.
function run(gp, offAt, jump, quali) {
  const env = { rain: false, temp: 20, grip: 1, wear: 1 };
  const d = [{ did: 'me', name: 'Yo', color: '#fff', human: true, skill: 1 }, { did: 'b', name: 'Bot Dos', color: '#000', human: false, skill: 0.9 }];
  const R = new G.Race({ gp, env, laps: 3, drivers: d, seed: 1, quali: !!quali });
  const T = R.T, p = R.player; R.cd = 0.001;
  R.step(1 / 120, { steer: 0, thr: 0, brk: 0 });
  let u = p.loc.i, ev = [], jumped = false;
  for (let k = 0; k < 120 * 200 && p.lapsDone < 2; k++) {
    u += 300 / 120 / T.ds;
    if (jump && !jumped && p.lapsDone === 0 && u % T.N > T.N * 0.3) { u += T.N * 0.3; jumped = true; }
    const i = Math.floor(u) % T.N, o = offAt(i, T, p.lapsDone);
    p.x = T.x[i] + T.nx[i] * o; p.y = T.y[i] + T.ny[i] * o; p.h = T.a[i]; p.vx = Math.cos(p.h) * 300; p.vy = Math.sin(p.h) * 300;
    R.step(1 / 120, { steer: 0, thr: 0, brk: 0 });
    ev.push(...R.events.map(e => e.t)); R.events.length = 0;
    if (u - p.loc.i > T.N * 3) break;
  }
  return { laps: p.lapsDone, void: ev.filter(e => e === 'lapVoid').length, miss: ev.filter(e => e === 'cpMiss').length, t: R.t, best: p.bestLap };
}
// Desplazamiento cerca de cada punto de control: dentro (+) o fuera (-) del vértice.
const nearCp = (amount, only) => {
  let st = 0; // el corte grande (una sola curva) se hace una sola vez: 0 antes, 1 cortando, 2 hecho
  return (i, T, lap) => {
    for (let k = 0; k < T.cps.length; k++) {
      if (only != null && (k !== only || lap < 0 || st === 2)) continue;
      const c = T.cps[k];
      if (Math.abs(i - c.i) > 4) { if (st === 1) st = 2; continue; }
      if (only != null) st = 1;
      return c.side * amount;
    }
    return 0;
  };
};
// Un vértice con campo libre por dentro (el punto cortado no queda cerca de otro tramo).
function openCp(T, amount) {
  for (let k = 0; k < T.cps.length; k++) { const c = T.cps[k], x = T.x[c.i] + T.nx[c.i] * c.side * amount, y = T.y[c.i] + T.ny[c.i] * c.side * amount; if (G.nearestGlobal(T, x, y, 800).d > amount - 10) return k; }
  return 0;
}
const check = (ok, msg) => { console.log((ok ? 'OK   ' : 'FALLO ') + msg); if (!ok) fail++; };
for (const id of ['ESP', 'MON', 'GBR']) {
  const gp = G.GP_BY_ID[id];
  let r = run(gp, () => 0);
  check(r.laps === 2 && !r.void && !r.miss, `${id} por el centro: cuentan las vueltas (${r.laps})`);
  r = run(gp, nearCp(-(C.W / 2 + 120)));
  check(r.laps === 2 && !r.void, `${id} abriéndose 120 por fuera en todas las curvas: cuentan`);
  r = run(gp, nearCp(C.W / 2 + 20));
  check(r.laps === 2 && !r.void, `${id} cortando 20 por dentro del asfalto en todas las curvas: cuentan`);
  const k = openCp(G.trackFor(gp), C.W / 2 + 75);
  r = run(gp, nearCp(C.W / 2 + 75, k));
  check(r.laps === 1 && r.void === 1 && r.miss === 1, `${id} cruzando 75 por dentro de una curva: aviso y vuelta anulada (vueltas=${r.laps}, anuladas=${r.void})`);
  r = run(gp, () => 0, true);
  check(r.laps === 1 && r.void === 1, `${id} saltándose un 30 % del circuito: no cuenta (vueltas=${r.laps})`);
  r = run(gp, nearCp(C.W / 2 + 75, k), false, true);
  check(r.laps === 2 && r.void === 1 && r.best != null, `${id} clasificación: la vuelta cortada se gasta pero su tiempo no vale`);
}
console.log(fail ? `\n${fail} FALLOS` : '\nTODO OK');
process.exit(fail ? 1 : 0);
