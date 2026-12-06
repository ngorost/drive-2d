// Trazos "a mano" aleatorios -> simplificación -> pista -> carrera completa con IA.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core.js', 'track.js', 'sim.js', 'editor.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), { filename: f });
const G = globalThis.G;
let valid = 0, raced = 0, fails = 0;
const W = 844, H = 330;
for (let s = 1; s <= 30; s++) {
  const rnd = G.rng(s * 77), pts = [];
  const h1 = rnd() * 0.12, h2 = rnd() * 0.1, h3 = rnd() * 0.08, p1 = rnd() * 6, p2 = rnd() * 6, p3 = rnd() * 6;
  for (let k = 0; k <= 260; k++) {
    const a = k / 260 * G.TAU, r = 0.38 + h1 * Math.sin(2 * a + p1) + h2 * Math.sin(3 * a + p2) + h3 * Math.sin(5 * a + p3);
    pts.push({ x: W / 2 + Math.cos(a) * r * W * 0.9 + (rnd() - 0.5) * 8, y: H / 2 + Math.sin(a) * r * H * 1.1 + (rnd() - 0.5) * 8 });
  }
  const poly = G.simplifyStroke(pts, 'mid');
  const T = G.buildTrack({ id: 'custom', pts: poly.map(p => [p.x, p.y]), len: 8500 });
  if (!T.valid.ok) { console.log(`#${s} vértices=${poly.length} NO VÁLIDO: ${T.valid.errs.join('; ')}`); continue; }
  valid++;
  const gp = Object.assign({}, G.GP_BY_ID.ESP, { custom: true, id: 'ESP', pts: poly.map(p => [p.x, p.y]), len: 8500 });
  const drivers = G.makeDrivers(12, '#e5302a', 'normal', s); drivers[0].human = false;
  const R = new G.Race({ gp, env: { rain: false, temp: 22, grip: 1, wear: 1 }, laps: 6, drivers, seed: s });
  while (R.state !== 'done' && R.t < 600) R.step(1 / 120, null);
  const unf = R.cars.filter(c => !c.finished).length, resp = R.cars.reduce((a, c) => a + c.respawns, 0);
  const pits = R.cars.map(c => c.pits);
  const ok = unf === 0 && resp < 10 && pits.every(p => p >= 1 && p <= 2);
  if (ok) raced++; else fails++;
  console.log(`#${s} vértices=${poly.length} curvas=${T.corners} minR=${T.minR.toFixed(0)} ${ok ? 'OK' : 'FALLO'} sinTerminar=${unf} recolocaciones=${resp} paradas=[${pits}]`);
}
console.log(`\nválidos ${valid}/30, carreras correctas ${raced}/${valid}`);
process.exit(fails ? 1 : 0);
