'use strict';
// Simulación: física de los coches, neumáticos, IA, boxes y gestión de carrera.
// No toca el DOM: se puede ejecutar en Node para probar carreras completas.
(function () {
  const C = G.C;

  // ---------- Neumáticos ----------
  G.tyreGrip = function (ty) {
    const base = G.COMPOUNDS[ty.c].grip, w = ty.w;
    // Pérdida gradual: cada 10 % de desgaste quita un 2 % de agarre; pasado el 100 %, caída fuerte.
    const f = w <= 1 ? 1 - 0.2 * w : Math.max(0.6, 0.8 - (w - 1) * 0.9);
    return base * f;
  };

  // ---------- Superficie ----------
  G.surfaceAt = function (T, loc, inPit) {
    const ad = Math.abs(loc.d), hw = C.W / 2;
    if (inPit) return 'pit';
    const p = T.pit;
    if (p.ok) {
      const u = (loc.i - p.sIn + T.N) % T.N;
      if (u < p.len && Math.sign(loc.d) === p.side && Math.abs(ad - p.off) < C.PIT_W / 2 + 4 && u > p.ramp * 0.5 && u < p.len - p.ramp * 0.5) return 'pit';
    }
    if (ad <= hw - C.KERB * 0.45) return 'asphalt';
    if (ad <= hw + C.KERB * 0.6) return T.kerb[loc.i] ? 'kerb' : (ad <= hw + 2 ? 'asphalt' : 'grass');
    if (ad <= hw + C.RUNOFF) return T.run[loc.d < 0 ? 0 : 1][loc.i] ? 'gravel' : 'grass';
    return 'grass';
  };

  // ---------- Coche ----------
  G.makeCar = function (o) {
    return Object.assign({
      id: 0, name: '', color: '#e5302a', num: 1, human: false, skill: 1,
      x: 0, y: 0, h: 0, vx: 0, vy: 0, yr: 0, steerIn: 0,
      loc: null, surf: 'asphalt', slip: 0, speed: 0, brakeOn: false,
      tyre: { c: 'S', w: 0 }, stints: [], pitReq: null, pits: 0, pit: null,
      lapsDone: -1, maxLap: -1, lapStart: 0, lastLap: null, bestLap: null, finished: false, finishT: 0, order: 0,
      stuckT: 0, offT: 0, aiOff: 0, avoid: 0, avoidT: 0, noise: 0, noiseT: 0, respawns: 0,
      thr: 0, brk: 0, wearLoad: 0,
      curSec: [null, null], bestSec: null, secAt: {}, lapInvalid: false
    }, o);
  };

  G.stepCar = function (car, inp, T, env, dt) {
    const S = G.SURF[car.surf] || G.SURF.asphalt;
    const tg = G.tyreGrip(car.tyre);
    const grip = C.GRIP * tg * S.grip * env.grip;
    let ch = Math.cos(car.h), sh = Math.sin(car.h);
    let vf = car.vx * ch + car.vy * sh, vl = -car.vx * sh + car.vy * ch;
    const vmax = C.VMAX * S.vmax;
    const thr = inp.thr, gr = grip / C.GRIP;
    // El freno entra progresivamente (unos 0,2 s) y su potencia depende del agarre.
    const b0 = car.brkIn || 0;
    const brk = car.brkIn = b0 + (inp.brk - b0) * Math.min(1, dt * (inp.brk > b0 ? 5 : 12));
    if (thr > 0 && vf < vmax) vf += C.ACCEL * thr * Math.max(0.12, 1 - Math.max(0, vf) / vmax) * Math.min(1, 0.55 + 0.45 * gr) * dt;
    else if (thr <= 0 && vf > 0) vf -= Math.min(vf, C.ENGINE_BRAKE * dt);
    if (brk > 0.01 && vf > 5) vf -= C.BRAKE * brk * (0.3 + 0.7 * Math.min(1.05, gr)) * dt;
    else if (car.human && inp.brk > 0.5 && thr <= 0 && vf <= 5) vf = Math.max(vf - 160 * dt, -90); // marcha atrás
    vf -= vf * (S.drag + 0.05) * dt;
    if (vf > vmax && S.vmax < 1) vf -= (vf - vmax) * 1.2 * dt;
    // Dirección (menos giro a alta velocidad, limitado por el agarre).
    const sp = Math.abs(vf);
    car.steerIn += (inp.steer - car.steerIn) * Math.min(1, dt * (car.human ? 9 : 14));
    let yaw = car.steerIn * C.STEER * Math.min(1, sp / 60) * (1 - 0.42 * Math.min(1, sp / C.VMAX)) * (vf >= 0 ? 1 : -1);
    // Si se entra demasiado rápido el coche no gira más de lo que permite el agarre: se abre (subviraje).
    const yawGrip = grip / Math.max(sp, 25);
    yaw = G.clamp(yaw, -yawGrip * 1.1, yawGrip * 1.1);
    car.yr += (yaw - car.yr) * Math.min(1, dt * 12);
    const wx = ch * vf - sh * vl, wy = sh * vf + ch * vl;
    car.h += car.yr * dt;
    ch = Math.cos(car.h); sh = Math.sin(car.h);
    vf = wx * ch + wy * sh; vl = -wx * sh + wy * ch;
    const maxL = grip * dt, slip = Math.abs(vl);
    vl = slip <= maxL ? 0 : vl - Math.sign(vl) * maxL;
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), slip * 0.9 * dt);
    car.slip = slip;
    car.vx = ch * vf - sh * vl; car.vy = sh * vf + ch * vl;
    const dist = Math.hypot(car.vx, car.vy) * dt;
    car.x += car.vx * dt; car.y += car.vy * dt;
    car.speed = vf; car.brakeOn = brk > 0.1 && vf > 20;
    // Desgaste: proporcional a la distancia y a la carga lateral.
    const lat = Math.abs(car.yr * vf) / C.GRIP;
    const load = 0.55 + 0.9 * Math.min(1.4, lat) + Math.min(1.5, slip / 60);
    car.wearLoad = load;
    car.tyre.w += dist * load * env.wear * C.WEAR_K / (G.COMPOUNDS[car.tyre.c].life * env.raceLaps * T.L);
    // Ubicación y muros.
    car.loc = G.locate(T, car.x, car.y, car.loc ? car.loc.i : null);
    const lim = C.W / 2 + C.LIMIT;
    if (Math.abs(car.loc.d) > lim) {
      const i = car.loc.i, sgn = Math.sign(car.loc.d), nx = T.nx[i] * sgn, ny = T.ny[i] * sgn;
      const over = Math.abs(car.loc.d) - lim;
      car.x -= nx * over; car.y -= ny * over;
      const vn = car.vx * nx + car.vy * ny;
      if (vn > 0) { car.vx -= nx * vn * 1.4; car.vy -= ny * vn * 1.4; }
      car.vx *= 0.6; car.vy *= 0.6;
      car.loc = G.locate(T, car.x, car.y, i);
    }
    car.surf = G.surfaceAt(T, car.loc, false);
  };

  // Recolocar en pista (si se queda atascado).
  G.respawn = function (car, T) {
    const i = car.loc ? car.loc.i : 0, j = (i + 2) % T.N;
    car.x = T.x[j]; car.y = T.y[j]; car.h = T.a[j]; car.vx = Math.cos(car.h) * 40; car.vy = Math.sin(car.h) * 40; car.yr = 0;
    car.loc = G.locate(T, car.x, car.y, j); car.surf = 'asphalt'; car.respawns++; car.stuckT = 0; car.offT = 0;
  };

  // ---------- Perfil de velocidad (para la IA) ----------
  G.speedProfile = function (T, gripRef) {
    const N = T.N, v = new Float32Array(N), KL = T.lineK;
    for (let i = 0; i < N; i++) {
      const R = 1 / Math.max(Math.abs(KL[i]), 1e-6);
      // Límite por agarre y límite por lo rápido que gira la dirección (manda en las horquillas).
      const vSteer = 0.9 * C.STEER * R / (1 + 0.42 * C.STEER * R / C.VMAX);
      v[i] = Math.min(C.VMAX * 0.985, Math.sqrt(gripRef * 0.97 * R), vSteer);
    }
    const dec = C.BRAKE * 0.8 * (0.3 + 0.7 * gripRef / C.GRIP);
    const brakePass = () => { for (let pass = 0; pass < 3; pass++) for (let i = N - 1; i >= 0; i--) { const n = v[(i + 1) % N]; v[i] = Math.min(v[i], Math.sqrt(n * n + 2 * dec * T.ds)); } };
    brakePass();
    // Calibración: vueltas de prueba con la IA más rápida; donde se sale, se baja la velocidad
    // objetivo antes de ese punto. Se guarda por circuito y nivel de agarre.
    T._cal = T._cal || {};
    const key = gripRef.toFixed(3);
    if (T._cal[key]) return T._cal[key].slice();
    const env = { grip: gripRef / C.GRIP, wear: 0, raceLaps: 10 };
    for (let it = 0; it < 24; it++) {
      const car = G.makeCar({ human: false, skill: G.AI_MAX_SKILL + 0.03 });
      const j0 = Math.floor(N * 0.5);
      car.x = T.x[j0]; car.y = T.y[j0]; car.h = T.a[j0]; car.vx = Math.cos(car.h) * v[j0] * 0.8; car.vy = Math.sin(car.h) * v[j0] * 0.8;
      car.loc = G.locate(T, car.x, car.y, j0);
      const R = { T, cars: [car], prof: v, rnd: G.rng(it + 1), state: 'racing' };
      let travelled = 0, prev = j0, offs = [], wasOff = false;
      for (let st = 0; st < 120 * 90 && travelled < N * 1.6; st++) {
        G.stepCar(car, aiInput(car, R, 1 / 120), T, env, 1 / 120);
        const d = (car.loc.i - prev + N) % N; if (d < N / 2) travelled += d; prev = car.loc.i;
        const off = Math.abs(car.loc.d) > C.W / 2 + C.KERB * 0.6;
        if (off && !wasOff && travelled > N * 0.15) offs.push(car.loc.i);
        wasOff = off;
        if (Math.abs(car.speed) < 15 && st > 240) break;
      }
      if (!offs.length) break;
      for (const i of offs) for (let j = -50; j <= 6; j++) { const k = (i + j + N) % N; v[k] *= 0.95; }
      brakePass();
    }
    T._cal[key] = v.slice();
    return v;
  };
  G.AI_MAX_SKILL = 1.2; // la IA más rápida posible (nivel Experto); el perfil se calibra para ella

  // ---------- Estrategia ----------
  // Devuelve [{c, laps}] cubriendo la carrera con 1 o 2 paradas.
  G.planStrategy = function (laps, env, rnd, first) {
    const life = c => G.COMPOUNDS[c].life * laps / env.wear * 0.97;
    const opts = [['S', 'H'], ['H', 'S'], ['H', 'H'], ['S', 'S', 'H'], ['S', 'H', 'S'], ['H', 'S', 'S'], ['S', 'S', 'S']]
      .filter(o => !first || o[0] === first);
    const valid = opts.filter(o => o.reduce((a, c) => a + life(c), 0) >= laps * 1.0);
    const pool = valid.length ? valid : (first ? [[first, 'H', 'H']] : [['H', 'H', 'H']]);
    // Preferir estrategias de una parada.
    const w = pool.map(o => o.length === 2 ? 3 : 1);
    let r = rnd() * w.reduce((a, b) => a + b, 0), pick = pool[0];
    for (let k = 0; k < pool.length; k++) { r -= w[k]; if (r <= 0) { pick = pool[k]; break; } }
    const tot = pick.reduce((a, c) => a + life(c), 0);
    let acc = 0;
    return pick.map((c, k) => {
      if (k === pick.length - 1) return { c, laps: laps - acc };
      const l = Math.max(2, Math.round(laps * life(c) / tot + (rnd() - 0.5) * 1.5));
      acc += l; return { c, laps: l };
    });
  };

  // ---------- IA ----------
  function aiInput(car, R, dt) {
    const T = R.T, N = T.N, loc = car.loc, i = loc.i;
    const sp = Math.max(0, car.speed);
    const look = Math.round((34 + sp * 0.3) / T.ds);
    const li = (i + look) % N;
    // Evitar al coche de delante.
    car.avoidT -= dt;
    if (car.avoidT <= 0) {
      car.avoidT = 0.25;
      let target = 0;
      for (const o of R.cars) {
        if (o === car || o.pit || o.finished && o !== car) continue;
        let ds = (o.loc.i - i + N) % N; if (ds > N / 2) continue;
        const dd = ds * T.ds;
        if (dd > 0 && dd < 95) {
          const lat = o.loc.d - (car.loc.d);
          if (Math.abs(lat) < 26) {
            const myLine = T.line[li] + car.aiOff;
            target = (o.loc.d > myLine ? -1 : 1) * 34;
            if (Math.abs(o.loc.d) > C.W * 0.3) target = -Math.sign(o.loc.d) * 34;
          }
        }
      }
      car.avoid = target;
    }
    car.noiseT -= dt; if (car.noiseT <= 0) { car.noiseT = 0.6 + R.rnd() * 1.2; car.noise = (R.rnd() - 0.5) * 2 * Math.max(0.03, 1.04 - car.skill) * 10; }
    let off = T.line[li] + car.aiOff + car.avoid;
    if (car.surf !== 'asphalt' && car.surf !== 'kerb') off *= 0.3;
    off = G.clamp(off, -C.W * 0.4, C.W * 0.4);
    const tx = T.x[li] + T.nx[li] * off, ty = T.y[li] + T.ny[li] * off;
    const want = Math.atan2(ty - car.y, tx - car.x);
    const steer = G.clamp(G.angDiff(want, car.h) * 2.6 + car.noise * 0.01, -1, 1);
    // Velocidad objetivo.
    let vt = Infinity; const aheadN = Math.round((18 + sp * 0.06) / T.ds);
    for (let j = 0; j <= aheadN; j += 2) vt = Math.min(vt, R.prof[(i + j) % N]);
    vt *= car.skill * Math.sqrt(G.tyreGrip(car.tyre)) * (car.surf === 'grass' || car.surf === 'gravel' ? 0.6 : 1);
    if (R.state === 'countdown') return { steer: 0, thr: 0, brk: 1 };
    let thr = 0, brk = 0;
    if (sp < vt - 4) thr = 1; else if (sp > vt + 8) brk = G.clamp((sp - vt) / 50, 0.2, 1); else thr = 0.35;
    // Si alguien está justo delante y no hay hueco, levantar.
    for (const o of R.cars) {
      if (o === car || o.pit) continue;
      const dx = o.x - car.x, dy = o.y - car.y;
      const fwd = dx * Math.cos(car.h) + dy * Math.sin(car.h), side = -dx * Math.sin(car.h) + dy * Math.cos(car.h);
      if (fwd > 0 && fwd < 48 && Math.abs(side) < 17 && o.speed < sp) { thr = 0; brk = Math.max(brk, 0.35); }
    }
    return { steer, thr, brk };
  }

  // ---------- Carrera ----------
  // opts: { gp, env, laps, drivers:[{name,color,human,skill}], playerStart:'S'|'H', seed, custom }
  G.Race = function (opts) {
    const R = this;
    R.opts = opts; R.gp = opts.gp; R.env = Object.assign({}, opts.env, { raceLaps: opts.laps });
    R.quali = !!opts.quali;
    if (R.quali) R.env.wear = 0; // en clasificación los neumáticos no se gastan
    R.T = G.trackFor(opts.gp);
    R.laps = opts.laps; R.t = 0; R.state = 'countdown'; R.cd = R.quali ? 1.2 : 3.6 + (opts.seed % 7) * 0.08; R.lights = 0;
    R.rnd = G.rng(opts.seed || 1);
    R.prof = G.speedProfile(R.T, C.GRIP * R.env.grip);
    R.finishOrder = 0; R.leaderDone = false; R.events = [];
    R.splitN = 16; R.splits = {};
    // Sectores: dos puntos intermedios + la meta.
    R.secB = [Math.floor(R.T.N / 3), Math.floor(R.T.N * 2 / 3)];
    R.limit = C.W / 2 + C.KERB * 0.6 + C.CAR_W / 2; // coche entero fuera de la pista
    R.cars = opts.drivers.map((d, k) => {
      const slot = G.gridSlot(R.T, R.quali ? -1 : k);
      const car = G.makeCar({ id: k, name: d.name, code: d.code || G.initials(d.name), color: d.color, num: d.num || k + 1, human: !!d.human, skill: d.skill || 1, did: d.did });
      car.x = slot.x; car.y = slot.y; car.h = slot.h; car.box = k;
      car.loc = G.locate(R.T, car.x, car.y, slot.i);
      car.aiOff = (R.rnd() - 0.5) * 10;
      const plan = G.planStrategy(R.laps, R.env, R.rnd, d.human ? (opts.playerStart || 'S') : null);
      car.plan = plan; car.tyre = { c: plan[0].c, w: 0 }; car.stints = [plan[0].c];
      if (R.quali) { car.tyre.c = 'S'; car.stints = ['S']; }
      car.pos = k + 1;
      return car;
    });
    R.player = R.cars.find(c => c.human) || null;
    R.order = R.cars.slice();
  };

  G.Race.prototype.progress = function (car) { return car.lapsDone * this.T.L + car.loc.s; };

  G.Race.prototype.step = function (dt, pin) {
    const R = this, T = R.T;
    R.t += dt;
    if (R.state === 'countdown') {
      R.cd -= dt; R.lights = G.clamp(Math.floor((3.6 - R.cd) / 0.6) + 1, 0, 5);
      if (R.cd <= 0) { R.state = 'racing'; R.t0 = R.t; R.cars.forEach(c => c.lapStart = R.t); R.events.push({ t: 'go' }); }
    }
    const racing = R.state !== 'countdown';
    for (const car of R.cars) {
      if (!racing) { car.speed = 0; car.thr = 0; car.brk = 0; continue; } // quietos en la parrilla
      const prevI = car.loc.i;
      if (car.pit) { stepPit(R, car, dt); }
      else if (car.finished && car.coast) { coast(R, car, dt); }
      else {
        let inp;
        if (car.human && !car.finished) {
          inp = { steer: pin.steer, thr: pin.thr, brk: pin.brk };
          if (car.cutT > 0) { car.cutT -= dt; inp.thr = 0; } // penalización por atajar: sin gas un momento
        } else inp = aiInput(car, R, dt);
        car.thr = inp.thr; car.brk = inp.brk;
        G.stepCar(car, inp, T, R.env, dt);
        if (racing) checkPitEntry(R, car);
        const out = racing && !car.pit && offLimits(R, car);
        if (out && car.lapsDone >= 0 && !car.lapInvalid) {
          car.lapInvalid = true;
          if (car.human) R.events.push({ t: 'invalid' });
        }
        // En carrera, salirse por el interior de una curva (atajar) cuesta 1 s sin gas.
        if (out && !car.wasOut && car.human && !R.quali) {
          let ks = 0; for (let j = -15; j <= 15; j++) ks += T.ks[(car.loc.i + j + T.N) % T.N];
          if (Math.sign(car.loc.d) === Math.sign(ks) && Math.abs(ks) > 0.02) { car.cutT = 1; R.events.push({ t: 'cut' }); }
        }
        car.wasOut = out;
        // Atascado o perdido fuera de pista.
        if (racing && !car.finished) {
          const off = car.surf === 'grass' || car.surf === 'gravel';
          car.stuckT = Math.abs(car.speed) < 18 ? car.stuckT + dt : 0;
          car.offT = off && Math.abs(car.loc.d) > C.W / 2 + C.RUNOFF ? car.offT + dt : 0;
          const wrongWay = Math.cos(G.angDiff(car.h, T.a[car.loc.i])) < -0.2 && !car.human;
          if (car.stuckT > (car.human ? 4 : 2.2) || car.offT > 5 || (wrongWay && car.stuckT > 0.5)) G.respawn(car, T);
        }
      }
      if (racing) lapLogic(R, car, prevI);
    }
    if (racing) collide(R);
    // AI: pedir boxes según plan o desgaste.
    if (racing && !R.quali) for (const car of R.cars) if (!car.human && !car.pit && !car.pitReq && !car.finished) {
      const next = car.stints.length;
      if (next < car.plan.length) {
        const due = car.plan.slice(0, next).reduce((a, s) => a + s.laps, 0);
        if (car.lapsDone + 1 >= due) car.pitReq = car.plan[next].c;
      } else if (car.tyre.w > 1.05 && R.laps - car.lapsDone > 3) car.pitReq = 'H';
    }
    // Orden.
    R.order = R.cars.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.order - b.order;
      if (a.finished) return -1; if (b.finished) return 1;
      return R.progress(b) - R.progress(a);
    });
    R.order.forEach((c, k) => c.pos = k + 1);
    if (R.state === 'racing' && R.cars.every(c => c.finished)) { R.state = 'done'; R.events.push({ t: 'done' }); }
  };

  // Límites de pista: el coche entero fuera del asfalto y los pianos (no cuenta la calle de boxes).
  function offLimits(R, car) {
    const T = R.T, d = car.loc.d;
    if (Math.abs(d) <= R.limit || car.surf === 'pit') return false;
    const p = T.pit;
    if (p.ok && Math.sign(d) === p.side && (car.loc.i - p.sIn + T.N) % T.N < p.len) return false;
    return true;
  }

  function lapLogic(R, car, prevI) {
    const N = R.T.N, i = car.loc.i;
    if (prevI > N * 0.75 && i < N * 0.25) {
      car.lapsDone++;
      if (car.lapsDone > car.maxLap) {
        car.maxLap = car.lapsDone;
        if (car.lapsDone >= 1) {
          const lt = R.t - car.lapStart, inv = !!car.lapInvalid; car.lastLap = lt;
          const sp = [car.curSec[0], car.curSec[1], lt];
          if (!inv && sp[0] != null && sp[1] != null && (car.bestLap == null || lt < car.bestLap)) { car.bestLap = lt; car.bestSec = sp; }
          if (!inv && (R.bestLap == null || lt < R.bestLap.t)) { R.bestLap = { t: lt, car }; }
          if (car.human) R.events.push({ t: 'lap', lap: car.lapsDone, time: lt, invalid: inv, sec: sp });
        }
        car.lapStart = R.t; car.lapInvalid = false; car.curSec = [null, null];
        secMark(R, car, 0);
        if (!car.finished && (car.lapsDone >= R.laps || (R.leaderDone && car.lapsDone >= 1))) {
          car.finished = true; car.finishT = R.t - R.t0; car.order = ++R.finishOrder; car.coast = true;
          car.lapsAtFinish = car.lapsDone;
          R.leaderDone = true;
          if (car.human) R.events.push({ t: 'finish', pos: car.order });
        }
      }
    } else if (prevI < N * 0.25 && i > N * 0.75) car.lapsDone--;
    // Sectores (puntos intermedios).
    if (car.lapsDone >= 0 && i - prevI > 0 && i - prevI < N / 2) for (let k = 0; k < 2; k++) {
      const b = R.secB[k];
      if (prevI < b && i >= b && car.curSec[k] == null) { car.curSec[k] = R.t - car.lapStart; secMark(R, car, k + 1); }
    }
    // Parciales para calcular diferencias.
    const sp = Math.floor(i / (N / R.splitN)), prevSp = Math.floor(prevI / (N / R.splitN));
    if (sp !== prevSp && car.lapsDone >= 0) {
      const key = car.lapsDone * R.splitN + sp;
      if (!(key in R.splits)) R.splits[key] = R.t;
      car.gapRef = R.t - R.splits[key];
    }
  }

  // Paso por un punto de cronometraje (0 meta, 1 y 2 intermedios): guarda la hora para
  // calcular diferencias en carrera con el coche de delante / detrás.
  function secMark(R, car, k) {
    const key = car.lapsDone * 3 + k;
    car.secAt[key] = R.t;
    if (car.finished && key > car.lapsAtFinish * 3) return; // vuelta de enfriamiento
    const p = R.player;
    if (R.quali) { if (car.human && k) R.events.push({ t: 'sector', k, time: car.curSec[k - 1], invalid: !!car.lapInvalid }); return; }
    if (car.human) R.events.push({ t: 'sector', k, key, lap: car.lapsDone });
    else if (p && !p.finished && car.pos === 2 && p.pos === 1 && p.secAt[key] != null) R.events.push({ t: 'sectorBehind', k, key, car, gap: R.t - p.secAt[key] });
  }

  // Tras cruzar la meta: vuelta de enfriamiento tranquila.
  function coast(R, car, dt) {
    const inp = aiInput(car, R, dt);
    if (car.speed > 160) { inp.thr = 0; inp.brk = 0.3; }
    G.stepCar(car, inp, R.T, R.env, dt);
  }

  function checkPitEntry(R, car) {
    const T = R.T, p = T.pit;
    if (!p.ok || car.finished || R.quali) return;
    const u = (car.loc.i - p.sIn + T.N) % T.N;
    // El jugador también entra si se mete él solo por el carril de boxes (cambia al otro compuesto).
    if (!car.pitReq && car.human && u > 2 && u < p.ramp * 0.8 && car.lapsDone >= 0 && R.laps - car.lapsDone > 0) {
      // Solo si está claramente dentro del carril y apuntando hacia él (no por abrirse un poco).
      const laneD = G.pitOffset(T, u, p.side * C.W * 0.3, 0);
      const toward = G.angDiff(car.h, T.a[car.loc.i]) * p.side;
      if (Math.sign(car.loc.d) === p.side && Math.abs(car.loc.d) > C.W / 2 + 18 && Math.abs(car.loc.d - laneD) < C.PIT_W * 0.6 && toward > -0.05)
        car.pitReq = car.tyre.c === 'S' ? 'H' : 'S';
    }
    if (!car.pitReq) return;
    if (u >= 0 && u < p.ramp * 0.7 && car.lapsDone >= 0) {
      if (R.laps - car.lapsDone <= 0) { car.pitReq = null; return; }
      // d0 tal que la trayectoria del carril empiece justo donde está el coche (sin saltos).
      const k0 = G.smooth(u / p.ramp), full = p.off * p.side;
      car.pit = { u, d0: k0 < 0.999 ? (car.loc.d - full * k0) / (1 - k0) : full, v: Math.max(40, car.speed), state: 'in', stopT: 0, comp: car.pitReq,
        boxU: p.box0 + car.box * p.boxSp, dExit: p.side * C.W * 0.22 };
      car.pitReq = null;
      if (car.human) R.events.push({ t: 'pitin' });
    }
  }

  function stepPit(R, car, dt) {
    const T = R.T, p = T.pit, pt = car.pit;
    if (pt.state === 'in') {
      const left = pt.boxU - pt.u;
      const vStop = Math.sqrt(Math.max(0, 2 * 260 * left * T.ds));
      const tgt = Math.min(C.PIT_SPEED, vStop);
      pt.v = pt.v > tgt ? Math.max(tgt, pt.v - 520 * dt) : Math.min(tgt, pt.v + 200 * dt);
      if (left <= 0.05 || (pt.v < 6 && left < 1.5)) { pt.state = 'stop'; pt.v = 0; pt.u = pt.boxU; pt.stopT = 2.4 + R.rnd() * 0.9 + (car.human ? 0.2 : 0); }
    } else if (pt.state === 'stop') {
      pt.stopT -= dt;
      if (pt.stopT <= 0) {
        car.tyre = { c: pt.comp, w: 0 }; car.stints.push(pt.comp); car.pits++; pt.state = 'out';
        if (car.human) R.events.push({ t: 'pitdone', comp: pt.comp });
      }
    } else {
      const exitZone = pt.u > p.len - p.ramp;
      const tgt = exitZone ? 300 : C.PIT_SPEED;
      pt.v = Math.min(tgt, pt.v + 230 * dt);
    }
    pt.u += pt.v * dt / T.ds;
    const uu = Math.min(pt.u, p.len);
    const i0 = Math.floor(uu), fr = uu - i0;
    const ia = (p.sIn + i0) % T.N, ib = (ia + 1) % T.N;
    const off = G.pitOffset(T, uu, pt.d0, pt.dExit);
    const offN = G.pitOffset(T, uu + 0.5, pt.d0, pt.dExit);
    const bx = G.lerp(T.x[ia], T.x[ib], fr), by = G.lerp(T.y[ia], T.y[ib], fr);
    const nx = T.nx[ia], ny = T.ny[ia];
    car.x = bx + nx * off; car.y = by + ny * off;
    car.h = T.a[ia] + Math.atan2((offN - off), 0.5 * T.ds);
    car.vx = Math.cos(car.h) * pt.v; car.vy = Math.sin(car.h) * pt.v; car.speed = pt.v; car.yr = 0; car.slip = 0;
    car.brakeOn = pt.state === 'in' && pt.v < C.PIT_SPEED - 5;
    car.loc = { i: ia, d: off, s: (ia + fr) * T.ds };
    car.surf = 'pit';
    if (pt.u >= p.len) { car.pit = null; car.loc = G.locate(T, car.x, car.y, ia); car.surf = G.surfaceAt(T, car.loc, false); if (car.human) R.events.push({ t: 'pitout' }); }
  }

  // Colisiones coche-coche: dos círculos por coche.
  function collide(R) {
    const cars = R.cars.filter(c => !c.pit), rad = 9.5, off = 9;
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
      const A = cars[a], B = cars[b];
      if (Math.abs(A.x - B.x) > 50 || Math.abs(A.y - B.y) > 50) continue;
      for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
        const ax = A.x + Math.cos(A.h) * off * sa, ay = A.y + Math.sin(A.h) * off * sa;
        const bx = B.x + Math.cos(B.h) * off * sb, by = B.y + Math.sin(B.h) * off * sb;
        let dx = bx - ax, dy = by - ay; const d = Math.hypot(dx, dy);
        if (d >= rad * 2 || d < 1e-4) continue;
        dx /= d; dy /= d;
        const pen = (rad * 2 - d) / 2;
        A.x -= dx * pen; A.y -= dy * pen; B.x += dx * pen; B.y += dy * pen;
        const rv = (B.vx - A.vx) * dx + (B.vy - A.vy) * dy;
        if (rv < 0) {
          const j = -rv * 0.65;
          A.vx -= dx * j; A.vy -= dy * j; B.vx += dx * j; B.vy += dy * j;
          A.yr += sa * 0.02 * j / 10; B.yr -= sb * 0.02 * j / 10;
          if ((A.human || B.human) && j > 40) R.events.push({ t: 'bump', j });
        }
      }
    }
  }

  // Resultado final.
  G.Race.prototype.results = function () {
    const R = this;
    return R.order.map((c, k) => ({
      pos: k + 1, id: c.id, did: c.did, name: c.name, code: c.code, color: c.color, human: c.human,
      time: c.finished ? c.finishT : null, laps: c.finished ? c.lapsAtFinish : Math.max(0, c.lapsDone),
      best: c.bestLap, pits: c.pits, stints: c.stints.slice(), points: G.POINTS[k] || 0,
      fastest: R.bestLap && R.bestLap.car === c
    }));
  };

  // Simula hasta el final (para cuando el jugador ya ha terminado).
  G.Race.prototype.fastForward = function (maxT) {
    const lim = this.t + (maxT || 120);
    while (this.state !== 'done' && this.t < lim) this.step(1 / 60, { steer: 0, thr: 0, brk: 0 });
    // Los que no hayan llegado quedan ordenados por progreso.
    for (const c of this.order) if (!c.finished) { c.finished = true; c.order = ++this.finishOrder; c.finishT = null; c.lapsAtFinish = Math.max(0, c.lapsDone); }
  };

  // Clasificación de la IA: cada coche rueda solo 2 vueltas lanzadas; cuenta la mejor.
  G.qualiAI = function (gp, env, drivers, seed) {
    // t: mejor vuelta de cada IA; sp: sus tiempos acumulados [S1, S2, meta] en esa vuelta.
    const out = { t: {}, sp: {} };
    drivers.forEach((d, k) => {
      if (d.human) return;
      const R = new G.Race({ gp, env, laps: 2, drivers: [Object.assign({}, d)], seed: seed + k * 13, quali: true });
      while (R.state !== 'done' && R.t < 300) R.step(1 / 120, null);
      const c = R.cars[0], rnd = G.rng(seed + k * 31), f = 1 + (rnd() - 0.5) * 0.006;
      out.t[d.did] = c.bestLap ? c.bestLap * f : null;
      out.sp[d.did] = c.bestSec ? c.bestSec.map(x => x * f) : null;
    });
    return out;
  };

  // Plantilla de pilotos.
  G.makeDrivers = function (n, playerColor, difficulty, seed, me) {
    const rnd = G.rng(seed || 7);
    const base = { easy: [0.8, 0.87], normal: [0.87, 0.94], hard: [0.94, 1.02], expert: [1.04, 1.18] }[difficulty || 'normal'];
    const colors = G.COLORS.map(c => c.c).filter(c => c !== playerColor);
    const names = G.shuffle(G.AI_NAMES, rnd);
    const myName = (me && me.name) || 'Tú';
    const out = [{ did: 'me', name: myName, code: (me && G.cleanCode(me.code).length === 3) ? G.cleanCode(me.code) : (myName === 'Tú' ? 'TÚ' : G.initials(myName)), color: playerColor, human: true, skill: 1, num: 1 }];
    for (let k = 0; k < n - 1; k++) out.push({ did: 'ai' + k, name: names[k], code: G.initials(names[k]), color: colors[k % colors.length], human: false, skill: G.lerp(base[0], base[1], (k + rnd()) / (n - 1)), num: k + 2 });
    return out;
  };
})();
