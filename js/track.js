'use strict';
// Geometría de circuitos: polígono -> rectas + curvas redondeadas -> muestras uniformes,
// pianos, escapatorias, boxes, parrilla y validación.
(function () {
  const C = G.C;

  // Radio de curva por defecto según lo cerrado del giro (phi = ángulo de giro).
  const defRadius = phi => G.clamp(165 / phi, 75, 700);

  // Polígono cerrado -> polilínea densa con esquinas redondeadas (arcos tangentes).
  function fillet(P, radii) {
    const n = P.length, out = [];
    for (let i = 0; i < n; i++) {
      const V = P[i], A = P[(i - 1 + n) % n], B = P[(i + 1) % n];
      let d1x = A.x - V.x, d1y = A.y - V.y, d2x = B.x - V.x, d2y = B.y - V.y;
      const l1 = Math.hypot(d1x, d1y), l2 = Math.hypot(d2x, d2y);
      if (l1 < 1e-6 || l2 < 1e-6) continue;
      d1x /= l1; d1y /= l1; d2x /= l2; d2y /= l2;
      const theta = Math.acos(G.clamp(d1x * d2x + d1y * d2y, -1, 1)); // ángulo interior
      const phi = Math.PI - theta;
      if (phi < 0.03) { out.push({ x: V.x, y: V.y }); continue; }
      let r = (radii && radii[i]) || defRadius(phi);
      let t = r / Math.tan(theta / 2);
      const tmax = 0.48 * Math.min(l1, l2);
      if (t > tmax) { t = tmax; r = t * Math.tan(theta / 2); }
      const ax = V.x + d1x * t, ay = V.y + d1y * t, bx = V.x + d2x * t, by = V.y + d2y * t;
      let bxs = d1x + d2x, bys = d1y + d2y; const bl = Math.hypot(bxs, bys); bxs /= bl; bys /= bl;
      const h = r / Math.sin(theta / 2);
      const cx = V.x + bxs * h, cy = V.y + bys * h;
      const a0 = Math.atan2(ay - cy, ax - cx), a1 = Math.atan2(by - cy, bx - cx);
      const sweep = G.angDiff(a1, a0);
      const m = Math.max(2, Math.ceil(Math.abs(sweep) * r / 3));
      for (let j = 0; j <= m; j++) { const a = a0 + sweep * j / m; out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
    }
    return out;
  }

  // Remuestreo uniforme de una polilínea cerrada.
  function resample(pts, ds) {
    const n = pts.length, cum = [0];
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b.x - a.x, b.y - a.y)); }
    const L = cum[n], N = Math.max(16, Math.round(L / ds)), step = L / N, out = [];
    let seg = 0;
    for (let k = 0; k < N; k++) {
      const s = k * step;
      while (cum[seg + 1] < s && seg < n - 1) seg++;
      const a = pts[seg], b = pts[(seg + 1) % n], sl = cum[seg + 1] - cum[seg];
      const t = sl > 0 ? (s - cum[seg]) / sl : 0;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    return { pts: out, L, step };
  }

  function signedArea(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p.x * q.y - q.x * p.y; } return a / 2; }

  // Construye la pista completa. def = { pts:[[x,y]..], len, r:{} , reverse }
  G.buildTrack = function (def) {
    let P = def.pts.map(p => ({ x: p[0], y: p[1] }));
    if (def.reverse) P.reverse();
    let per = 0, cx = 0, cy = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; per += Math.hypot(b.x - a.x, b.y - a.y); cx += a.x; cy += a.y; }
    cx /= P.length; cy /= P.length;
    const target = def.len || 8500;
    let k = target / per;
    let poly = P.map(p => ({ x: (p.x - cx) * k, y: (p.y - cy) * k }));
    // Ajuste fino: el redondeo acorta el trazado; se corrige la escala dos veces.
    let dense, rs;
    for (let it = 0; it < 3; it++) {
      dense = fillet(poly, def.r);
      rs = resample(dense, C.DS);
      const f = target / rs.L;
      if (Math.abs(f - 1) < 0.01) break;
      poly = poly.map(p => ({ x: p.x * f, y: p.y * f }));
      k *= f;
    }
    const pts = rs.pts, N = pts.length, ds = rs.step;
    const X = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N);
    for (let i = 0; i < N; i++) { X[i] = pts[i].x; Y[i] = pts[i].y; }
    for (let i = 0; i < N; i++) { const p = (i - 1 + N) % N, q = (i + 1) % N; A[i] = Math.atan2(Y[q] - Y[p], X[q] - X[p]); }
    const K = new Float32Array(N);
    for (let i = 0; i < N; i++) K[i] = G.angDiff(A[(i + 1) % N], A[(i - 1 + N) % N]) / (2 * ds);
    const KS = smoothArr(K, 3);

    // Recta más larga -> línea de meta y boxes.
    const straight = i => Math.abs(KS[i]) < 1 / 1800;
    let best = { len: 0, start: 0 };
    { let s0 = -1; for (let j = 0; j < 2 * N; j++) { const i = j % N; if (straight(i)) { if (s0 < 0) s0 = j; const len = j - s0 + 1; if (len > best.len && len <= N) best = { len, start: s0 % N }; } else s0 = -1; } }
    const runLen = best.len, runMid = (best.start + Math.floor(runLen / 2)) % N;
    const pitLenSamples = Math.round(Math.max(1050, Math.min(runLen * ds * 0.95, 1500)) / ds);
    const startIdx = (runMid + Math.round(pitLenSamples * 0.12)) % N;

    // Reindexar para que la meta sea el índice 0.
    const rot = arr => { const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = arr[(i + startIdx) % N]; return o; };
    const T = {
      def, N, ds, L: N * ds,
      x: rot(X), y: rot(Y), a: rot(A), k: rot(K), ks: rot(KS),
      runLen, xf: { cx, cy, k }, poly
    };
    T.nx = new Float32Array(N); T.ny = new Float32Array(N);
    for (let i = 0; i < N; i++) { T.nx[i] = -Math.sin(T.a[i]); T.ny[i] = Math.cos(T.a[i]); }
    const areaSign = Math.sign(signedArea(pts)) || 1;
    T.outside = -areaSign; // lado (+1/-1 sobre la normal) hacia el exterior del circuito

    buildGrid(T);
    buildKerbsAndRunoff(T);
    buildRacingLine(T);
    buildPit(T, (runMid - startIdx + N) % N, pitLenSamples);
    buildCutZones(T);
    buildCheckpoints(T);
    T.bbox = bbox(T);
    T.valid = validate(T);
    return T;
  };

  function smoothArr(a, r) {
    const N = a.length, o = new Float32Array(N);
    for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += a[(i + j + N) % N]; o[i] = s / (2 * r + 1); }
    return o;
  }
  G.smoothArr = smoothArr;

  function bbox(T) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.x[i]); y0 = Math.min(y0, T.y[i]); x1 = Math.max(x1, T.x[i]); y1 = Math.max(y1, T.y[i]); }
    return { x0, y0, x1, y1 };
  }

  // Rejilla espacial para buscar la muestra más cercana.
  function buildGrid(T) {
    const cs = 160; T.gcs = cs; T.grid = new Map();
    for (let i = 0; i < T.N; i++) {
      const key = Math.floor(T.x[i] / cs) + ',' + Math.floor(T.y[i] / cs);
      let c = T.grid.get(key); if (!c) T.grid.set(key, c = []); c.push(i);
    }
  }
  // Muestra más cercana con búsqueda global (radio creciente).
  G.nearestGlobal = function (T, x, y, maxR) {
    const cs = T.gcs, gx = Math.floor(x / cs), gy = Math.floor(y / cs);
    let best = -1, bd = Infinity;
    const R = Math.ceil((maxR || 1200) / cs);
    for (let r = 0; r <= R; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const c = T.grid.get((gx + dx) + ',' + (gy + dy)); if (!c) continue;
        for (const i of c) { const d = (T.x[i] - x) ** 2 + (T.y[i] - y) ** 2; if (d < bd) { bd = d; best = i; } }
      }
      if (best >= 0 && Math.sqrt(bd) < (r - 0.5) * cs) break;
    }
    return { i: best, d: Math.sqrt(bd) };
  };

  // Localiza un punto respecto a la pista partiendo de un índice previo.
  G.locate = function (T, x, y, hint) {
    const N = T.N; let bi = -1, bd = Infinity;
    if (hint != null && hint >= 0) {
      for (let j = -14; j <= 14; j++) { const i = (hint + j + N) % N; const d = (T.x[i] - x) ** 2 + (T.y[i] - y) ** 2; if (d < bd) { bd = d; bi = i; } }
    }
    if (bi < 0 || bd > (C.W * 1.4) ** 2) { const g = G.nearestGlobal(T, x, y, 3000); if (g.i >= 0 && g.d * g.d < bd) { bi = g.i; bd = g.d * g.d; } }
    const dx = x - T.x[bi], dy = y - T.y[bi];
    const along = dx * Math.cos(T.a[bi]) + dy * Math.sin(T.a[bi]);
    const lat = dx * T.nx[bi] + dy * T.ny[bi];
    let s = bi * T.ds + along; if (s < 0) s += T.L; if (s >= T.L) s -= T.L;
    return { i: bi, d: lat, s };
  };

  // Pianos en curvas y escapatorias (grava en el exterior de la mayoría de curvas).
  function buildKerbsAndRunoff(T) {
    const N = T.N, kerb = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (Math.abs(T.ks[i]) > 1 / 420) kerb[i] = 1;
    const dil = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (kerb[i]) for (let j = -4; j <= 4; j++) dil[(i + j + N) % N] = 1;
    // Eliminar pianos muy cortos.
    const runs = runsOf(dil);
    for (const r of runs) if (r.len < 8) for (let j = 0; j < r.len; j++) dil[(r.s + j) % N] = 0;
    T.kerb = dil;
    // Escapatoria por lado: 0 hierba, 1 grava. run[0] lado -1, run[1] lado +1.
    const runL = new Uint8Array(N), runR = new Uint8Array(N);
    const corners = runsOf(dil);
    T.corners = corners.length;
    corners.forEach((r, ci) => {
      let ksum = 0; for (let j = 0; j < r.len; j++) ksum += T.ks[(r.s + j) % N];
      const outSide = ksum > 0 ? -1 : 1;
      const tight = Math.abs(ksum) / r.len > 1 / 260;
      const gravel = tight || ((G.hash(T.def.id || 'x') + ci * 7) % 10) < 6;
      if (!gravel) return;
      const arr = outSide < 0 ? runL : runR;
      for (let j = -6; j < r.len + 14; j++) arr[(r.s + j + N) % N] = 1;
    });
    T.run = [runL, runR];
  }
  function runsOf(mask) {
    const N = mask.length, out = []; let start = -1;
    let first = 0; while (first < N && mask[first]) first++;
    if (first === N) return [{ s: 0, len: N }];
    for (let jj = 1; jj <= N; jj++) {
      const i = (first + jj) % N;
      if (mask[i] && start < 0) start = i;
      if (!mask[i] && start >= 0) { out.push({ s: start, len: (i - start + N) % N }); start = -1; }
    }
    return out;
  }
  G.runsOf = runsOf;

  // Trazada ideal de mínima curvatura: cada punto se coloca donde la curvatura con sus vecinos
  // sea más uniforme (no donde el camino es más corto), sin salirse del asfalto. Así sale
  // fuera-dentro-fuera: se abre antes de la curva, toca el vértice y aprovecha toda la salida.
  function buildRacingLine(T) {
    const N = T.N, half = C.W / 2 - 5, off = new Float32Array(N);
    const qx = (i, o) => T.x[i] + T.nx[i] * o, qy = (i, o) => T.y[i] + T.ny[i] * o;
    for (const [m, it] of [[24, 160], [12, 160], [6, 140], [3, 100]]) {
      for (let k = 0; k < it; k++) for (let i = 0; i < N; i++) {
        const a = (i - m + N) % N, b = (i + m) % N, a2 = (i - 2 * m + N) % N, b2 = (i + 2 * m) % N;
        // Mínimo de |p[i-1] - 2p[i] + p[i+1]|² (curvatura) respecto a p[i].
        const mx = (4 * (qx(a, off[a]) + qx(b, off[b])) - qx(a2, off[a2]) - qx(b2, off[b2])) / 6;
        const my = (4 * (qy(a, off[a]) + qy(b, off[b])) - qy(a2, off[a2]) - qy(b2, off[b2])) / 6;
        const d = (mx - T.x[i]) * T.nx[i] + (my - T.y[i]) * T.ny[i];
        off[i] = G.clamp(off[i] + (d - off[i]) * 0.5, -half, half);
      }
    }
    T.line = smoothArr(off, 2);
    // Camino más corto pegado a los interiores (solo para detectar atajos, ver buildCutZones).
    const sh = new Float32Array(N);
    for (const [m, it] of [[48, 150], [24, 150], [12, 150], [6, 120], [3, 80]]) {
      for (let k = 0; k < it; k++) for (let i = 0; i < N; i++) {
        const a = (i - m + N) % N, b = (i + m) % N;
        const mx = (qx(a, sh[a]) + qx(b, sh[b])) / 2, my = (qy(a, sh[a]) + qy(b, sh[b])) / 2;
        const d = (mx - T.x[i]) * T.nx[i] + (my - T.y[i]) * T.ny[i];
        sh[i] = G.clamp(sh[i] + (d - sh[i]) * 0.6, -half, half);
      }
    }
    T.shortLine = smoothArr(sh, 2);
    // Curvatura de la trazada (para la velocidad de la IA).
    const ang = new Float32Array(N), lk = new Float32Array(N);
    const px = i => T.x[i] + T.nx[i] * T.line[i], py = i => T.y[i] + T.ny[i] * T.line[i];
    for (let i = 0; i < N; i++) { const a = (i - 2 + N) % N, b = (i + 2) % N; ang[i] = Math.atan2(py(b) - py(a), px(b) - px(a)); }
    for (let i = 0; i < N; i++) { const a = (i - 3 + N) % N, b = (i + 3) % N; lk[i] = G.angDiff(ang[b], ang[a]) / (6 * T.ds); }
    T.lineK = smoothArr(lk, 4);
  }

  // Anti-atajos: busca cuerdas rectas entre dos puntos de la trazada que acorten camino
  // saliéndose del asfalto (chicanes, horquillas...) y pone grava en esa zona interior.
  function buildCutZones(T) {
    const N = T.N, hw = C.W / 2, edge = hw + C.KERB * 0.6, p = T.pit;
    const mark = [new Uint8Array(N), new Uint8Array(N)];
    const step = Math.max(1, Math.round(16 / T.ds));
    let zones = 0;
    // Cuerdas desde la trazada ideal y desde el camino más corto (el que pisa los interiores).
    for (const ln of [T.line, T.shortLine]) {
    const lx = i => T.x[i % N] + T.nx[i % N] * ln[i % N], ly = i => T.y[i % N] + T.ny[i % N] * ln[i % N];
    const cum = new Float64Array(2 * N + 1);
    for (let i = 1; i <= 2 * N; i++) cum[i] = cum[i - 1] + Math.hypot(lx(i) - lx(i - 1), ly(i) - ly(i - 1));
    for (let i = 0; i < N; i += step) {
      for (let m = Math.round(40 / T.ds); m <= Math.round(480 / T.ds); m += step) {
        const j = i + m, ax = lx(i), ay = ly(i), bx = lx(j), by = ly(j);
        const ch = Math.hypot(bx - ax, by - ay);
        if (cum[j] - cum[i] - ch < 18) continue;
        const ns = Math.ceil(ch / 8); let hint = i;
        for (let s = 1; s < ns; s++) {
          const t = s / ns, L = G.locate(T, ax + (bx - ax) * t, ay + (by - ay) * t, hint);
          hint = L.i;
          if (Math.abs(L.d) > edge && Math.abs(L.d) < hw + C.RUNOFF * 1.5) { mark[L.d < 0 ? 0 : 1][L.i] = 1; zones++; }
        }
      }
    }
    }
    for (const si of [0, 1]) {
      const side = si ? 1 : -1, arr = T.run[si];
      for (let i = 0; i < N; i++) if (mark[si][i]) for (let j = -3; j <= 3; j++) {
        const k = (i + j + N) % N;
        if (p && p.ok && side === p.side && (k - p.sIn + N) % N < p.len) continue;
        arr[k] = 1;
      }
    }
    T.cutMarks = zones;
  }

  // Puntos de control invisibles en el vértice de cada curva. Para que cuente la vuelta hay que
  // pasar por todos, en orden. Por fuera de la curva da igual lo que te abras (es un error, no un
  // atajo); por dentro hay margen (piano y un poco más), pero no se puede cruzar por el campo.
  function buildCheckpoints(T) {
    const N = T.N, cps = [];
    for (const r of runsOf(T.kerb)) {
      // Una zona de pianos puede tener varias curvas (chicane): se separa por el sentido de giro.
      let j = 0;
      while (j < r.len) {
        const sg = Math.sign(T.ks[(r.s + j) % N]); let e = j;
        while (e < r.len && Math.sign(T.ks[(r.s + e) % N]) === sg) e++;
        let best = -1, bv = -Infinity, kmax = 0;
        for (let q = j; q < e; q++) {
          const i = (r.s + q) % N; kmax = Math.max(kmax, Math.abs(T.ks[i]));
          const v = T.line[i] * sg; // el vértice: donde la trazada va más por dentro
          if (v > bv) { bv = v; best = i; }
        }
        if (sg && e - j >= 4 && kmax > 1 / 420) cps.push({ i: best, side: sg });
        j = e;
      }
    }
    cps.sort((a, b) => a.i - b.i);
    // Sin puntos pegados a la meta (la vuelta empieza y acaba ahí) ni demasiado juntos.
    T.cps = cps.filter((c, k) => c.i > 12 && c.i < N - 12 && (k === 0 || c.i - cps[k - 1].i > 10));
  }
  G.CP_IN = C.KERB + 30;  // margen por dentro del vértice, más allá del borde del asfalto
  G.CP_JUMP = 30;         // salto máximo de muestras entre dos pasos (más = te has teletransportado o atajado)

  // Calle de boxes: paralela a la recta principal, por el exterior.
  function buildPit(T, midIdx, lenS) {
    const N = T.N;
    const ramp = Math.round(250 / T.ds);
    const laneOff = C.W / 2 + 22 + C.PIT_W / 2;
    const tryside = side => {
      const sIn = (midIdx - Math.floor(lenS / 2) + N) % N;
      const pit = { side, sIn, len: lenS, ramp, off: laneOff, boxSp: 44 / T.ds, ok: true };
      for (let u = ramp; u <= lenS - ramp; u++) {
        const i = (sIn + u) % N;
        for (const o of [laneOff, laneOff + 70]) {
          const px = T.x[i] + T.nx[i] * o * side, py = T.y[i] + T.ny[i] * o * side;
          const g = G.nearestGlobal(T, px, py, 400);
          if (g.d < o - 6) { pit.ok = false; return pit; }
        }
      }
      return pit;
    };
    let pit = tryside(T.outside);
    if (!pit.ok) { const p2 = tryside(-T.outside); if (p2.ok) pit = p2; }
    T.pit = pit;
    // Posición de cada box (en muestras desde sIn).
    const flat = lenS - 2 * ramp;
    pit.boxSp = Math.min(44 / T.ds, (flat - 6) / 12);
    pit.box0 = ramp + 3;
  }

  // Desplazamiento lateral del pit lane para un avance u (muestras desde sIn).
  G.pitOffset = function (T, u, d0, dExit) {
    const p = T.pit, full = p.off * p.side;
    if (u < p.ramp) return G.lerp(d0, full, G.smooth(u / p.ramp));
    if (u > p.len - p.ramp) return G.lerp(full, dExit, G.smooth((u - (p.len - p.ramp)) / p.ramp));
    return full;
  };

  // Validación: sin cruces ni tramos demasiado cerca, curvas no imposibles, sitio para boxes.
  function validate(T) {
    const N = T.N, errs = [];
    const minClear = C.W + 30, excl = Math.round(3.2 * C.W / T.ds);
    let worst = Infinity;
    for (let i = 0; i < N; i += 2) {
      const cs = T.gcs, gx = Math.floor(T.x[i] / cs), gy = Math.floor(T.y[i] / cs);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const c = T.grid.get((gx + dx) + ',' + (gy + dy)); if (!c) continue;
        for (const j of c) {
          let di = Math.abs(i - j); di = Math.min(di, N - di);
          if (di <= excl) continue;
          const d = Math.hypot(T.x[i] - T.x[j], T.y[i] - T.y[j]);
          if (d < worst) worst = d;
        }
      }
    }
    if (worst < minClear) errs.push(worst < C.W * 0.6 ? 'El trazado se cruza consigo mismo' : 'Hay tramos demasiado juntos');
    let kmax = 0; for (let i = 0; i < N; i++) kmax = Math.max(kmax, Math.abs(T.ks[i]));
    if (kmax > 1 / 45) errs.push('Hay una curva demasiado cerrada');
    if (T.L < 3000) errs.push('El circuito es demasiado corto');
    if (!T.pit.ok) errs.push('No hay sitio para la calle de boxes');
    T.minClear = worst; T.minR = 1 / kmax;
    return { ok: errs.length === 0, errs };
  }

  // Posiciones de parrilla (detrás de la meta, de dos en dos).
  G.gridSlot = function (T, k) {
    const back = k < 0 ? 520 : 70 + k * 30;
    const i = (T.N - Math.round(back / T.ds)) % T.N;
    const lat = k < 0 ? 0 : (k % 2 === 0 ? -1 : 1) * C.W * 0.22;
    return { i, x: T.x[i] + T.nx[i] * lat, y: T.y[i] + T.ny[i] * lat, h: T.a[i] };
  };

  // Construir pista de un GP (con caché).
  const cache = {};
  G.trackFor = function (src) {
    const key = src.id + (src.custom ? ':' + G.hash(JSON.stringify(src.pts)) : '');
    if (!cache[key]) cache[key] = G.buildTrack({ id: src.id, pts: src.pts, len: src.len, r: src.r, reverse: src.reverse });
    return cache[key];
  };
})();
