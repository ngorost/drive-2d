'use strict';
// Dibujo: sprites de coches, escenario por país, pista, clima, partículas y minimapa.
(function () {
  const C = G.C;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const shade = (h, a) => { const [r, g, b] = hex(h); const f = v => Math.round(a >= 0 ? v + (255 - v) * a : v * (1 + a)); return `rgb(${f(r)},${f(g)},${f(b)})`; };
  const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
  G.shade = shade; G.rgba = rgba;
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // ---------- Banderas ----------
  G.drawFlag = function (c, id, w, h) {
    const st = (cols, vert) => cols.forEach((col, k) => { c.fillStyle = col; if (vert) c.fillRect(w * k / cols.length, 0, w / cols.length + 0.5, h); else c.fillRect(0, h * k / cols.length, w, h / cols.length + 0.5); });
    const ukJack = (x, y, ww, hh) => {
      c.save(); c.beginPath(); c.rect(x, y, ww, hh); c.clip();
      c.fillStyle = '#012169'; c.fillRect(x, y, ww, hh);
      c.lineWidth = hh * 0.2; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + ww, y + hh); c.moveTo(x + ww, y); c.lineTo(x, y + hh); c.stroke();
      c.lineWidth = hh * 0.08; c.strokeStyle = '#c8102e'; c.stroke();
      c.fillStyle = '#fff'; c.fillRect(x + ww * 0.42, y, ww * 0.16, hh); c.fillRect(x, y + hh * 0.36, ww, hh * 0.28);
      c.fillStyle = '#c8102e'; c.fillRect(x + ww * 0.455, y, ww * 0.09, hh); c.fillRect(x, y + hh * 0.41, ww, hh * 0.18);
      c.restore();
    };
    switch (id) {
      case 'ESP': c.fillStyle = '#c60b1e'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc400'; c.fillRect(0, h / 4, w, h / 2); break;
      case 'MON': st(['#ce1126', '#ffffff']); break;
      case 'SGP': st(['#ef3340', '#ffffff']); c.fillStyle = '#fff'; c.beginPath(); c.arc(w * 0.2, h * 0.25, h * 0.15, 0, G.TAU); c.fill(); c.fillStyle = '#ef3340'; c.beginPath(); c.arc(w * 0.24, h * 0.25, h * 0.14, 0, G.TAU); c.fill(); break;
      case 'NED': st(['#ae1c28', '#ffffff', '#21468b']); break;
      case 'ITA': st(['#009246', '#ffffff', '#ce2b37'], true); break;
      case 'BEL': st(['#000000', '#fdda24', '#ef3340'], true); break;
      case 'JPN': c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#bc002d'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.3, 0, G.TAU); c.fill(); break;
      case 'BHR': c.fillStyle = '#ce1126'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.25, 0);
        for (let k = 0; k < 5; k++) { c.lineTo(w * 0.38, h * (k + 0.5) / 5); c.lineTo(w * 0.25, h * (k + 1) / 5); } c.lineTo(0, h); c.fill(); break;
      case 'GBR': ukJack(0, 0, w, h); break;
      case 'AUS': c.fillStyle = '#012169'; c.fillRect(0, 0, w, h); ukJack(0, 0, w / 2, h / 2); c.fillStyle = '#fff';
        [[0.25, 0.75, 0.09], [0.75, 0.25, 0.05], [0.66, 0.5, 0.05], [0.85, 0.45, 0.05], [0.75, 0.82, 0.05]].forEach(s => { c.beginPath(); c.arc(w * s[0], h * s[1], h * s[2], 0, G.TAU); c.fill(); }); break;
      case 'USA': for (let k = 0; k < 13; k++) { c.fillStyle = k % 2 ? '#fff' : '#b22234'; c.fillRect(0, h * k / 13, w, h / 13 + 0.5); } c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, w * 0.4, h * 7 / 13);
        c.fillStyle = '#fff'; for (let a = 0; a < 4; a++) for (let b = 0; b < 5; b++) { c.beginPath(); c.arc(w * 0.4 * (b + 0.5) / 5, h * 7 / 13 * (a + 0.5) / 4, h * 0.025, 0, G.TAU); c.fill(); } break;
      case 'BRA': c.fillStyle = '#009c3b'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffdf00'; c.beginPath(); c.moveTo(w * 0.5, h * 0.1); c.lineTo(w * 0.92, h * 0.5); c.lineTo(w * 0.5, h * 0.9); c.lineTo(w * 0.08, h * 0.5); c.fill();
        c.fillStyle = '#002776'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.22, 0, G.TAU); c.fill(); break;
      default: st(['#333', '#666']);
    }
  };
  G.flagURL = (() => { const cache = {}; return id => { if (cache[id]) return cache[id]; const c = mk(60, 40); G.drawFlag(c.getContext('2d'), id, 60, 40); return cache[id] = c.toDataURL(); }; })();

  // ---------- Sprites ----------
  const SPR = 4;
  function carSprite(color, num) {
    const L = C.CAR_L, Wd = C.CAR_W, pad = 3;
    const cv = mk((L + 2 * pad) * SPR, (Wd + 2 * pad) * SPR), c = cv.getContext('2d');
    c.scale(SPR, SPR); c.translate(pad + L / 2, pad + Wd / 2);
    const dark = hex(color).reduce((a, b) => a + b) < 200;
    // Ruedas
    c.fillStyle = '#121212';
    for (const fx of [-11, 11]) for (const sy of [-1, 1]) { rr(c, fx - 4.6, sy * (Wd / 2 - 1.1) - 2.3, 9.2, 4.6, 1.2); c.fill(); }
    // Carrocería
    const g = c.createLinearGradient(0, -Wd / 2, 0, Wd / 2);
    g.addColorStop(0, shade(color, -0.32)); g.addColorStop(0.22, color); g.addColorStop(0.5, shade(color, dark ? 0.18 : 0.12)); g.addColorStop(0.78, color); g.addColorStop(1, shade(color, -0.32));
    c.fillStyle = g; rr(c, -L / 2, -Wd / 2, L, Wd, 5); c.fill();
    c.lineWidth = 0.6; c.strokeStyle = shade(color, -0.5); c.stroke();
    // Líneas del capó y franja
    c.fillStyle = rgba('#ffffff', dark ? 0.16 : 0.22); c.fillRect(9, -1.6, 9, 3.2);
    // Parabrisas
    const glass = c.createLinearGradient(3, 0, 10, 0); glass.addColorStop(0, '#1a2633'); glass.addColorStop(1, '#4a6b88');
    c.fillStyle = glass; c.beginPath(); c.moveTo(9.5, -7.4); c.lineTo(9.5, 7.4); c.lineTo(3.6, 6.3); c.lineTo(3.6, -6.3); c.closePath(); c.fill();
    // Techo
    c.fillStyle = shade(color, 0.08); rr(c, -8.2, -6.3, 11.8, 12.6, 2.2); c.fill();
    c.fillStyle = '#16202b'; c.fillRect(-8.2, -7.5, 11.8, 1.3); c.fillRect(-8.2, 6.2, 11.8, 1.3);
    // Luneta
    const g2 = c.createLinearGradient(-13, 0, -8, 0); g2.addColorStop(0, '#22303e'); g2.addColorStop(1, '#41607b');
    c.fillStyle = g2; c.beginPath(); c.moveTo(-8.2, -6.3); c.lineTo(-8.2, 6.3); c.lineTo(-12.8, 5.5); c.lineTo(-12.8, -5.5); c.closePath(); c.fill();
    // Número
    c.fillStyle = '#fff'; c.beginPath(); c.arc(-2.3, 0, 4.3, 0, G.TAU); c.fill();
    c.fillStyle = '#111'; c.font = 'bold 5.6px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.save(); c.translate(-2.3, 0.2); c.rotate(Math.PI / 2); c.fillText(String(num), 0, 0.2); c.restore();
    // Faros y pilotos
    c.fillStyle = '#fffbe0'; for (const sy of [-1, 1]) { rr(c, 17.1, sy * 6.4 - 1.6, 1.9, 3.2, 0.8); c.fill(); }
    c.fillStyle = '#b5121b'; for (const sy of [-1, 1]) { rr(c, -19, sy * 6.6 - 1.7, 1.6, 3.4, 0.7); c.fill(); }
    // Retrovisores y alerón
    c.fillStyle = shade(color, -0.25); for (const sy of [-1, 1]) { rr(c, 4.3, sy * (Wd / 2 + 0.7) - 0.9, 2.4, 1.8, 0.6); c.fill(); }
    c.fillStyle = '#1b1d21'; rr(c, -18.6, -8.4, 2.2, 16.8, 0.8); c.fill();
    return cv;
  }
  function shadowSprite() {
    const L = C.CAR_L, Wd = C.CAR_W, pad = 6, S = 2;
    const cv = mk((L + 2 * pad) * S, (Wd + 2 * pad) * S), c = cv.getContext('2d');
    c.scale(S, S); c.translate(pad + L / 2, pad + Wd / 2);
    for (let k = 4; k >= 0; k--) { c.fillStyle = `rgba(0,0,0,${0.09})`; rr(c, -L / 2 - k, -Wd / 2 - k, L + 2 * k, Wd + 2 * k, 5 + k); c.fill(); }
    return cv;
  }
  function glowSprite(col, r) {
    const cv = mk(r * 2, r * 2), c = cv.getContext('2d');
    const g = c.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2); return cv;
  }
  function coneSprite() {
    const cv = mk(240, 140), c = cv.getContext('2d');
    const g = c.createRadialGradient(0, 70, 4, 0, 70, 230); g.addColorStop(0, 'rgba(255,240,190,0.55)'); g.addColorStop(1, 'rgba(255,240,190,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 62); c.lineTo(240, 0); c.lineTo(240, 140); c.lineTo(0, 78); c.fill(); return cv;
  }

  // Árboles (vista cenital).
  function treeSprite(type, r, seed) {
    const rnd = G.rng(seed), S = 2, pad = 4;
    const cv = mk((r + pad) * 2 * S, (r + pad) * 2 * S), c = cv.getContext('2d');
    c.scale(S, S); c.translate(r + pad, r + pad);
    const pal = {
      round: ['#2f6b2a', '#3f8a35', '#5aa845'], euca: ['#4d6e5a', '#668c72', '#86a88e'], olive: ['#5b6b3e', '#768753', '#95a56c'],
      cherry: ['#c45b86', '#e486ad', '#f8bdd3'], pine: ['#1f4a2b', '#2b6439', '#3d7f4a'], cypress: ['#1d3f24', '#2a5a31', '#3b7443'],
      shrub: ['#4f7a35', '#679a45', '#86b85a'], palm: ['#2f7a3a', '#47a04d', '#6cc062']
    }[type] || ['#2f6b2a', '#3f8a35', '#5aa845'];
    if (type === 'palm') {
      const n = 8 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) {
        const a = k / n * G.TAU + rnd() * 0.3;
        c.save(); c.rotate(a);
        c.fillStyle = k % 2 ? pal[1] : pal[2]; c.beginPath(); c.moveTo(2, 0); c.quadraticCurveTo(r * 0.55, -r * 0.32, r, 0); c.quadraticCurveTo(r * 0.55, r * 0.32, 2, 0); c.fill();
        c.strokeStyle = pal[0]; c.lineWidth = 0.8; c.beginPath(); c.moveTo(2, 0); c.lineTo(r * 0.95, 0); c.stroke();
        c.restore();
      }
      c.fillStyle = '#6b4a2b'; c.beginPath(); c.arc(0, 0, r * 0.14, 0, G.TAU); c.fill();
    } else if (type === 'pine' || type === 'cypress') {
      const layers = type === 'pine' ? 4 : 3;
      for (let l = 0; l < layers; l++) {
        const rr2 = r * (1 - l / layers * 0.75), pts = 9;
        c.fillStyle = pal[Math.min(2, l)];
        c.beginPath();
        for (let k = 0; k <= pts * 2; k++) { const a = k / (pts * 2) * G.TAU + l * 0.3, rad = k % 2 ? rr2 * 0.72 : rr2; c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
        c.fill();
      }
    } else {
      // Copa con bultos y luz desde arriba a la izquierda.
      c.fillStyle = pal[0]; c.beginPath(); c.arc(0, 0, r, 0, G.TAU); c.fill();
      const blobs = 6 + Math.floor(rnd() * 4);
      for (let k = 0; k < blobs; k++) {
        const a = rnd() * G.TAU, d = r * (0.25 + rnd() * 0.45), br = r * (0.35 + rnd() * 0.25);
        const x = Math.cos(a) * d, y = Math.sin(a) * d;
        const g = c.createRadialGradient(x - br * 0.4, y - br * 0.4, br * 0.1, x, y, br);
        g.addColorStop(0, pal[2]); g.addColorStop(1, pal[1]);
        c.fillStyle = g; c.beginPath(); c.arc(x, y, br, 0, G.TAU); c.fill();
      }
      if (type === 'cherry') { c.fillStyle = 'rgba(255,255,255,0.7)'; for (let k = 0; k < 14; k++) { c.beginPath(); c.arc((rnd() - 0.5) * r * 1.4, (rnd() - 0.5) * r * 1.4, 0.9, 0, G.TAU); c.fill(); } }
    }
    return cv;
  }

  function standSprite(len, dep, crowd, seed) {
    const rnd = G.rng(seed), S = 2, cv = mk(len * S, dep * S), c = cv.getContext('2d');
    c.scale(S, S);
    c.fillStyle = '#7d838b'; c.fillRect(0, 0, len, dep);
    const rows = 6, rh = (dep - 10) / rows;
    for (let r = 0; r < rows; r++) {
      c.fillStyle = r % 2 ? '#959ba3' : '#8a9098'; c.fillRect(0, 10 + r * rh, len, rh);
      for (let x = 2; x < len - 2; x += 3.2) {
        if (rnd() < 0.12) continue;
        const pick = rnd();
        c.fillStyle = pick < 0.55 ? crowd[Math.floor(rnd() * crowd.length)] : ['#f1d2b6', '#c99a74', '#8d5a3b', '#2b2b2b', '#e7e7e7', '#3a6fb5'][Math.floor(rnd() * 6)];
        c.beginPath(); c.arc(x + rnd(), 10 + r * rh + rh / 2, 1.3, 0, G.TAU); c.fill();
      }
    }
    // Tejado (franja trasera) con colores del país
    const grd = c.createLinearGradient(0, 0, 0, 10); grd.addColorStop(0, '#d9dde2'); grd.addColorStop(1, '#a5abb3');
    c.fillStyle = grd; c.fillRect(0, 0, len, 10);
    crowd.forEach((col, k) => { c.fillStyle = col; c.fillRect(k * len / crowd.length, 8, len / crowd.length, 2); });
    return cv;
  }

  function noisePattern(base, spots, size, seed, kind) {
    const rnd = G.rng(seed), cv = mk(size, size), c = cv.getContext('2d');
    c.fillStyle = base; c.fillRect(0, 0, size, size);
    for (let k = 0; k < spots; k++) {
      const x = rnd() * size, y = rnd() * size;
      if (kind === 'grass') {
        c.strokeStyle = rnd() < 0.5 ? rgba('#000000', 0.06) : rgba('#ffffff', 0.06); c.lineWidth = 1;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 3); c.stroke();
      } else {
        const r = kind === 'gravel' ? 0.6 + rnd() * 1.3 : 0.5 + rnd() * 1.1;
        c.fillStyle = rnd() < 0.5 ? rgba('#000000', kind === 'gravel' ? 0.16 : 0.08) : rgba('#ffffff', kind === 'gravel' ? 0.22 : 0.06);
        c.beginPath(); c.arc(x, y, r, 0, G.TAU); c.fill();
      }
    }
    if (kind === 'grass') { // manchas suaves
      for (let k = 0; k < 10; k++) { const x = rnd() * size, y = rnd() * size, r = 10 + rnd() * 30; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rnd() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    }
    return cv;
  }

  // ---------- Escena estática de un circuito ----------
  function buildScene(T, gp, env, ctx) {
    const hw = C.W / 2, N = T.N, sc = {};
    const P = (i, d) => [T.x[i % N] + T.nx[i % N] * d, T.y[i % N] + T.ny[i % N] * d];
    const center = new Path2D(); center.moveTo(T.x[0], T.y[0]); for (let i = 1; i < N; i++) center.lineTo(T.x[i], T.y[i]); center.closePath();
    sc.center = center;
    // Trazada (goma)
    const line = new Path2D(); for (let i = 0; i <= N; i++) { const [x, y] = P(i, T.line[i % N]); i ? line.lineTo(x, y) : line.moveTo(x, y); }
    sc.rubber = line;
    // Grava
    const gravel = new Path2D();
    [0, 1].forEach(si => {
      const side = si ? 1 : -1;
      for (const r of G.runsOf(T.run[si])) {
        const outer = [];
        for (let j = 0; j <= r.len; j++) {
          const i = r.s + j, ends = G.smooth(Math.min(j, r.len - j) / 9);
          const [x, y] = P(i, side * (hw - 2)); j ? gravel.lineTo(x, y) : gravel.moveTo(x, y);
          outer.push(P(i, side * (hw + 8 + (C.RUNOFF - 8) * (0.35 + 0.65 * ends))));
        }
        for (let k = outer.length - 1; k >= 0; k--) gravel.lineTo(outer[k][0], outer[k][1]);
        gravel.closePath();
      }
    });
    sc.gravel = gravel;
    // Pianos
    const kr = new Path2D(), kw = new Path2D();
    for (const r of G.runsOf(T.kerb)) {
      for (const side of [-1, 1]) {
        for (let j = 0; j < r.len; j += 2) {
          const i = r.s + j, i2 = r.s + Math.min(r.len, j + 2);
          const a = P(i, side * (hw - C.KERB * 0.45)), b = P(i2, side * (hw - C.KERB * 0.45)), c2 = P(i2, side * (hw + C.KERB * 0.55)), d = P(i, side * (hw + C.KERB * 0.55));
          const p = (j / 2) % 2 ? kw : kr;
          p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); p.lineTo(c2[0], c2[1]); p.lineTo(d[0], d[1]); p.closePath();
        }
      }
    }
    sc.kerbR = kr; sc.kerbW = kw;
    // Boxes
    const pit = T.pit; sc.pitOk = pit.ok;
    if (pit.ok) {
      const lane = new Path2D(), wall = new Path2D();
      for (let u = 0; u <= pit.len; u++) { const [x, y] = P(pit.sIn + u, G.pitOffset(T, u, pit.side * hw * 0.55, pit.side * hw * 0.55)); u ? lane.lineTo(x, y) : lane.moveTo(x, y); }
      sc.lane = lane;
      for (let u = Math.round(pit.ramp * 0.75); u <= pit.len - Math.round(pit.ramp * 0.75); u++) { const [x, y] = P(pit.sIn + u, pit.side * (hw + 11)); u > Math.round(pit.ramp * 0.75) ? wall.lineTo(x, y) : wall.moveTo(x, y); }
      sc.wall = wall;
      // Edificio de boxes
      const bld = new Path2D(); const u0 = pit.ramp - 2, u1 = pit.len - pit.ramp + 2;
      for (let u = u0; u <= u1; u++) { const [x, y] = P(pit.sIn + u, pit.side * (pit.off + C.PIT_W / 2 + 6)); u > u0 ? bld.lineTo(x, y) : bld.moveTo(x, y); }
      for (let u = u1; u >= u0; u--) { const [x, y] = P(pit.sIn + u, pit.side * (pit.off + C.PIT_W / 2 + 46)); bld.lineTo(x, y); }
      bld.closePath(); sc.pitBld = bld;
      sc.boxes = [];
      for (let k = 0; k < 12; k++) {
        const u = pit.box0 + k * pit.boxSp, i = Math.floor(pit.sIn + u) % N;
        const [x, y] = P(i, pit.side * pit.off), [gx, gy] = P(i, pit.side * (pit.off + C.PIT_W / 2 + 22));
        sc.boxes.push({ x, y, gx, gy, a: T.a[i] });
      }
    }
    // Meta y parrilla
    sc.start = { x: T.x[0], y: T.y[0], a: T.a[0] };
    sc.grid = []; for (let k = 0; k < 12; k++) sc.grid.push(G.gridSlot(T, k));

    // ---- Escenario ----
    const rnd = G.rng(G.hash(gp.id + ':scene'));
    const bb = T.bbox, M = 900;
    const X0 = bb.x0 - M, Y0 = bb.y0 - M, X1 = bb.x1 + M, Y1 = bb.y1 + M;
    sc.ext = { X0, Y0, X1, Y1 };
    const clearOf = (x, y, need) => {
      const g = G.nearestGlobal(T, x, y, need + 200);
      if (g.i >= 0 && g.d < need) return false;
      if (pit.ok && g.i >= 0) { const u = (g.i - pit.sIn + N) % N; const lat = (x - T.x[g.i]) * T.nx[g.i] + (y - T.y[g.i]) * T.ny[g.i]; if (u < pit.len + 10 && Math.sign(lat) === pit.side && g.d < pit.off + 140) return false; }
      return true;
    };
    const props = []; sc.props = props;
    // Agua (lagos / puerto)
    sc.water = [];
    for (let k = 0, tries = 0; k < (gp.water || 0) * 2 && tries < 300; tries++) {
      const x = G.lerp(X0, X1, rnd()), y = G.lerp(Y0, Y1, rnd());
      const g = G.nearestGlobal(T, x, y, 1400);
      if (g.i >= 0 && g.d < 480) continue;
      const r = Math.min(520, (g.i >= 0 ? g.d : 1400) - 260);
      if (r < 200) continue;
      const pts = []; const n = 18;
      for (let j = 0; j < n; j++) { const a = j / n * G.TAU; pts.push([x + Math.cos(a) * r * (0.75 + rnd() * 0.3), y + Math.sin(a) * r * (0.6 + rnd() * 0.3)]); }
      sc.water.push({ x, y, r, pts }); k++;
      if (gp.id === 'MON' || gp.id === 'SGP') for (let b = 0; b < 6; b++) props.push({ t: 'boat', x: x + (rnd() - 0.5) * r * 0.9, y: y + (rnd() - 0.5) * r * 0.6, a: rnd() * G.TAU, s: 0.8 + rnd() * 0.6 });
    }
    const inWater = (x, y, m) => sc.water.some(w => Math.hypot(x - w.x, y - w.y) < w.r + m);
    // Dunas / arena
    sc.sand = [];
    if (gp.sand) for (let k = 0; k < 40; k++) { const x = G.lerp(X0, X1, rnd()), y = G.lerp(Y0, Y1, rnd()); if (clearOf(x, y, hw + C.RUNOFF + 80)) sc.sand.push({ x, y, r: 80 + rnd() * 160, a: rnd() * Math.PI }); }
    // Tribunas
    sc.stands = [];
    const standAt = (i, side, len) => {
      const d = side * (hw + C.RUNOFF + 46);
      const [x, y] = P(i, d);
      if (!clearOf(x, y, hw + C.RUNOFF + 20)) return;
      sc.stands.push({ x, y, a: T.a[i % N] + (side > 0 ? 0 : Math.PI), len, dep: 46 });
    };
    if (pit.ok) for (let k = -2; k <= 2; k++) standAt((pit.sIn + Math.floor(pit.len / 2) + k * 30 + N) % N, -pit.side, 230);
    const crn = G.runsOf(T.kerb).sort((a, b) => b.len - a.len).slice(0, 4);
    for (const r of crn) { let ks = 0; for (let j = 0; j < r.len; j++) ks += T.ks[(r.s + j) % N]; standAt(r.s + Math.floor(r.len / 2), ks > 0 ? -1 : 1, 180); }
    // Edificios
    const bpal = { MON: ['#efe3cf', '#f3d2b0', '#e2bfa0', '#f6f0e6', '#e9c9c1'], SGP: ['#7d93a6', '#a6b6c4', '#5f7488', '#c4ccd4'] }[gp.id] || ['#c9c4bb', '#b8b3aa', '#d8d2c7', '#a7a39b'];
    const nb = Math.round((gp.build || 0) * 160);
    for (let k = 0, tries = 0; k < nb && tries < nb * 8; tries++) {
      const x = G.lerp(X0, X1, rnd()), y = G.lerp(Y0, Y1, rnd());
      const w = 60 + rnd() * 110, h = 50 + rnd() * 90;
      if (!clearOf(x, y, hw + C.RUNOFF + 60 + Math.max(w, h) * 0.6) || inWater(x, y, 60)) continue;
      const g = G.nearestGlobal(T, x, y, 900);
      props.push({ t: 'bld', x, y, w, h, a: g.i >= 0 ? T.a[g.i] : 0, col: bpal[Math.floor(rnd() * bpal.length)], hgt: 6 + rnd() * (gp.id === 'SGP' ? 26 : 12), roof: gp.id === 'MON' && rnd() < 0.5 ? '#c0643e' : null, win: gp.id === 'SGP' });
      k++;
    }
    // Árboles (en grupos)
    const types = gp.trees || ['round'];
    sc.treeSpr = {};
    const treeKey = (t, r) => t + ':' + r;
    const area = (X1 - X0) * (Y1 - Y0);
    const nTrees = Math.round(area / 52000 * (gp.treeD || 0.3));
    const clusters = []; for (let k = 0; k < Math.max(4, nTrees / 10); k++) clusters.push([G.lerp(X0, X1, rnd()), G.lerp(Y0, Y1, rnd())]);
    for (let k = 0, tries = 0; k < nTrees && tries < nTrees * 6; tries++) {
      let x, y;
      if (rnd() < 0.7) { const cc = clusters[Math.floor(rnd() * clusters.length)]; x = cc[0] + (rnd() - 0.5) * 700; y = cc[1] + (rnd() - 0.5) * 700; }
      else { x = G.lerp(X0, X1, rnd()); y = G.lerp(Y0, Y1, rnd()); }
      const t = types[Math.floor(rnd() * types.length)];
      const r = t === 'cypress' ? 9 + Math.floor(rnd() * 3) : t === 'shrub' ? 10 + Math.floor(rnd() * 5) : t === 'olive' ? 14 + Math.floor(rnd() * 5) : 18 + Math.floor(rnd() * 12);
      if (!clearOf(x, y, hw + C.RUNOFF + 30 + r) || inWater(x, y, r + 10)) continue;
      if (props.some(p => p.t === 'bld' && Math.abs(p.x - x) < p.w * 0.7 + r && Math.abs(p.y - y) < p.h * 0.7 + r)) continue;
      const key = treeKey(t, r);
      props.push({ t: 'tree', key, x, y, r, a: rnd() * G.TAU });
      k++;
    }
    // Rocas (desierto)
    if (gp.rocks) for (let k = 0; k < 120 * gp.rocks; k++) { const x = G.lerp(X0, X1, rnd()), y = G.lerp(Y0, Y1, rnd()); if (clearOf(x, y, hw + C.RUNOFF + 40)) props.push({ t: 'rock', x, y, r: 4 + rnd() * 10, a: rnd() * G.TAU }); }
    // Neumáticos/barreras en la escapatoria exterior de curvas fuertes
    sc.tyres = new Path2D();
    [0, 1].forEach(si => {
      const side = si ? 1 : -1;
      for (const r of G.runsOf(T.run[si])) for (let j = 4; j < r.len - 4; j += 3) {
        const [x, y] = P(r.s + j, side * (hw + C.RUNOFF + 14));
        const g = G.nearestGlobal(T, x, y, 300); if (g.d < hw + C.RUNOFF + 6) continue;
        sc.tyres.moveTo(x + 4.5, y); sc.tyres.arc(x, y, 4.5, 0, G.TAU);
      }
    });
    // Focos nocturnos
    sc.lamps = [];
    if (env.night) for (let i = 0; i < N; i += Math.round(330 / T.ds)) for (const side of [-1, 1]) { const [x, y] = P(i, side * (hw + 40)); sc.lamps.push([x, y]); }
    // Sprites de árboles
    for (const p of props) if (p.t === 'tree' && !sc.treeSpr[p.key]) { const [t, r] = p.key.split(':'); sc.treeSpr[p.key] = treeSprite(t, +r, G.hash(p.key)); }
    sc.standSpr = { 230: standSprite(230, 46, gp.crowd, 1), 180: standSprite(180, 46, gp.crowd, 2) };
    // Patrones
    const pat = (cv) => ctx.createPattern(cv, 'repeat');
    sc.patGround = pat(noisePattern(gp.ground, 1400, 256, 3, gp.sand || gp.id === 'BHR' ? 'sand' : gp.id === 'MON' || gp.id === 'SGP' ? 'sand' : 'grass'));
    sc.patBand = pat(noisePattern(gp.band, 1400, 256, 4, 'grass'));
    sc.patGravel = pat(noisePattern('#d6c49a', 2600, 128, 5, 'gravel'));
    sc.patAsph = pat(noisePattern(env.rain ? '#36393e' : '#46494f', 2200, 128, 6, 'asph'));
    sc.props.sort((a, b) => (a.t === 'tree') - (b.t === 'tree'));
    return sc;
  }

  // ---------- Renderer ----------
  G.Renderer = function (canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.carSpr = {}; this.shadow = shadowSprite();
    this.glowRed = glowSprite('rgba(255,40,30,0.85)', 24); this.glowLamp = glowSprite('rgba(255,236,200,0.5)', 140); this.cone = coneSprite();
    this.skids = new Float32Array(1600 * 4); this.skidA = new Float32Array(1600); this.skidHead = 0; this.skidCount = 0;
    this.parts = []; this.drops = [];
    this.cam = { x: 0, y: 0, z: 1, rot: 0, init: false };
    this.shake = 0;
  };
  const RP = G.Renderer.prototype;

  RP.resize = function () {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (this.cv.width !== Math.round(w * dpr) || this.cv.height !== Math.round(h * dpr)) { this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); }
    this.dpr = dpr; this.w = w; this.h = h;
  };

  RP.setRace = function (race) {
    this.race = race;
    this.scene = buildScene(race.T, race.gp, race.env, this.ctx);
    this.skidHead = 0; this.skidCount = 0; this.parts = []; this.cam.init = false;
    for (const c of race.cars) { const k = c.color + c.num; if (!this.carSpr[k]) this.carSpr[k] = carSprite(c.color, c.num); c.spr = this.carSpr[k]; c.lastRear = null; }
    this.drops = []; for (let k = 0; k < 170; k++) this.drops.push({ x: Math.random(), y: Math.random(), l: 0.6 + Math.random() * 0.6, v: 0.8 + Math.random() * 0.5 });
  };

  RP.addSkid = function (x1, y1, x2, y2, a) {
    const k = this.skidHead; this.skids[k * 4] = x1; this.skids[k * 4 + 1] = y1; this.skids[k * 4 + 2] = x2; this.skids[k * 4 + 3] = y2; this.skidA[k] = a;
    this.skidHead = (k + 1) % 1600; this.skidCount = Math.min(1600, this.skidCount + 1);
  };

  // Efectos por coche: marcas de frenada, polvo, agua.
  RP.effects = function (dt) {
    const race = this.race, env = race.env;
    for (const c of race.cars) {
      const ch = Math.cos(c.h), sh = Math.sin(c.h);
      const rear = [c.x - ch * 12 - sh * 7, c.y - sh * 12 + ch * 7, c.x - ch * 12 + sh * 7, c.y - sh * 12 - ch * 7];
      const sliding = c.slip > (env.rain ? 90 : 55) || (c.brk > 0.85 && c.speed > 230 && !env.rain);
      const onTar = c.surf === 'asphalt' || c.surf === 'kerb' || c.surf === 'pit';
      if (sliding && onTar && c.lastRear) {
        const a = G.clamp(c.slip / 200 + 0.25, 0.25, 0.6);
        this.addSkid(c.lastRear[0], c.lastRear[1], rear[0], rear[1], a); this.addSkid(c.lastRear[2], c.lastRear[3], rear[2], rear[3], a);
      }
      c.lastRear = rear;
      const sp = Math.hypot(c.vx, c.vy);
      if (!onTar && sp > 50 && Math.random() < dt * 40) {
        const col = c.surf === 'gravel' ? '#cdb58a' : race.gp.id === 'BHR' ? '#d3b47b' : '#6b8a3a';
        this.parts.push({ x: rear[0] + (Math.random() - 0.5) * 10, y: rear[1] + (Math.random() - 0.5) * 10, vx: -c.vx * 0.15 + (Math.random() - 0.5) * 30, vy: -c.vy * 0.15 + (Math.random() - 0.5) * 30, r: 4, g: 22, life: 0.9, t: 0, col });
      }
      if (onTar && sliding && Math.random() < dt * 25) this.parts.push({ x: rear[0], y: rear[1], vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, r: 5, g: 26, life: 0.8, t: 0, col: '#e8e8e8' });
      if (env.rain && sp > 220 && onTar && Math.random() < dt * 14) this.parts.push({ x: (rear[0] + rear[2]) / 2, y: (rear[1] + rear[3]) / 2, vx: -c.vx * 0.25, vy: -c.vy * 0.25, r: 4, g: 22, life: 0.4, t: 0, col: '#dfe7ee', a: 0.28 });
    }
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.g * dt; }
    this.parts = this.parts.filter(p => p.t < p.life);
    if (this.parts.length > 400) this.parts.splice(0, this.parts.length - 400);
  };

  // Cámara: sigue a un coche (fija al norte o girando con el coche).
  RP.updateCam = function (target, dt, rotating, zoomMul) {
    const cam = this.cam, sp = Math.hypot(target.vx, target.vy);
    const look = rotating ? 0 : 0.55;
    const tx = target.x + target.vx * look, ty = target.y + target.vy * look;
    const base = G.clamp(Math.sqrt(this.w * this.h) / 740, 0.45, 1.6) * (zoomMul || 1);
    const tz = base * (1 - 0.16 * Math.min(1, sp / C.VMAX));
    if (!cam.init) { cam.x = tx; cam.y = ty; cam.z = tz; cam.rot = target.h; cam.init = true; }
    const k = Math.min(1, dt * 5);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * Math.min(1, dt * 1.5);
    cam.rot += G.angDiff(target.h, cam.rot) * Math.min(1, dt * 4);
    cam.rotating = rotating;
  };

  RP.draw = function (dt) {
    const c = this.ctx, race = this.race, sc = this.scene, T = race.T, cam = this.cam, env = race.env, gp = race.gp;
    const dpr = this.dpr, w = this.w, h = this.h;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    let shx = 0, shy = 0; if (this.shake > 0) { shx = (Math.random() - 0.5) * this.shake; shy = (Math.random() - 0.5) * this.shake; this.shake = Math.max(0, this.shake - dt * 20); }
    c.translate(w / 2 + shx, (cam.rotating ? h * 0.64 : h / 2) + shy);
    if (cam.rotating) c.rotate(-cam.rot - Math.PI / 2);
    c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y);
    const vr = Math.hypot(w, h) / cam.z * 0.62 + 60;
    const vis = (x, y, m) => Math.abs(x - cam.x) < vr + m && Math.abs(y - cam.y) < vr + m;
    // Suelo
    c.fillStyle = sc.patGround; c.fillRect(cam.x - vr, cam.y - vr, vr * 2, vr * 2);
    for (const s of sc.sand) if (vis(s.x, s.y, s.r)) { c.fillStyle = 'rgba(244,232,196,0.45)'; c.beginPath(); c.ellipse(s.x, s.y, s.r, s.r * 0.45, s.a, 0, G.TAU); c.fill(); }
    for (const wv of sc.water) if (vis(wv.x, wv.y, wv.r * 1.3)) {
      c.beginPath(); wv.pts.forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath();
      c.lineWidth = 26; c.strokeStyle = '#e2d3a5'; c.lineJoin = 'round'; c.stroke();
      const g = c.createRadialGradient(wv.x, wv.y, 0, wv.x, wv.y, wv.r); g.addColorStop(0, '#1f6fa8'); g.addColorStop(1, '#3d9bcc');
      c.fillStyle = g; c.fill();
    }
    c.lineJoin = 'round'; c.lineCap = 'round';
    // Franja de hierba cortada y grava
    c.strokeStyle = sc.patBand; c.lineWidth = C.W + 2 * C.RUNOFF + 50; c.stroke(sc.center);
    c.fillStyle = sc.patGravel; c.fill(sc.gravel);
    c.fillStyle = '#2b2b2b'; c.fill(sc.tyres);
    // Calle de boxes
    if (sc.pitOk) {
      c.fillStyle = '#9a9ea4'; c.fill(sc.pitBld);
      c.strokeStyle = '#f2f2f2'; c.lineWidth = C.PIT_W + 4; c.stroke(sc.lane);
      c.strokeStyle = env.rain ? '#3d4045' : '#53565c'; c.lineWidth = C.PIT_W - 2; c.stroke(sc.lane);
    }
    // Asfalto con líneas blancas
    c.strokeStyle = '#f4f4f4'; c.lineWidth = C.W + 2; c.stroke(sc.center);
    c.strokeStyle = sc.patAsph; c.lineWidth = C.W - 6; c.stroke(sc.center);
    c.strokeStyle = env.rain ? 'rgba(160,190,220,0.08)' : 'rgba(0,0,0,0.13)'; c.lineWidth = 26; c.stroke(sc.rubber);
    // Pianos
    c.fillStyle = '#d8262c'; c.fill(sc.kerbR); c.fillStyle = '#f3f3f3'; c.fill(sc.kerbW);
    if (sc.pitOk) { c.strokeStyle = '#d7d9dc'; c.lineWidth = 6; c.stroke(sc.wall); }
    // Meta (cuadros) y parrilla
    {
      const s = sc.start; c.save(); c.translate(s.x, s.y); c.rotate(s.a);
      const q = 7.5, n = Math.floor((C.W - 6) / q);
      for (let a = 0; a < 2; a++) for (let b = 0; b < n; b++) { c.fillStyle = (a + b) % 2 ? '#111' : '#fafafa'; c.fillRect(-q + a * q, -n * q / 2 + b * q, q, q); }
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.2;
      for (const g of sc.grid) { c.save(); c.translate(g.x, g.y); c.rotate(g.h); c.beginPath(); c.moveTo(24, -12); c.lineTo(24, 12); c.moveTo(24, -12); c.lineTo(14, -12); c.moveTo(24, 12); c.lineTo(14, 12); c.stroke(); c.restore(); }
    }
    // Boxes: zonas de parada con el color de cada coche
    if (sc.pitOk) for (const car of race.cars) {
      const b = sc.boxes[car.box]; if (!b || !vis(b.x, b.y, 60)) continue;
      c.save(); c.translate(b.x, b.y); c.rotate(b.a);
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.5; c.strokeRect(-22, -12, 44, 24);
      c.restore();
      c.save(); c.translate(b.gx, b.gy); c.rotate(b.a);
      c.fillStyle = '#5d6168'; c.fillRect(-15, -14, 30, 28); c.fillStyle = car.color; c.fillRect(-15, 8, 30, 6);
      c.restore();
    }
    // Marcas de frenada
    if (this.skidCount) {
      c.lineWidth = 3.4; c.lineCap = 'butt';
      for (const lvl of [0.3, 0.5]) {
        c.strokeStyle = `rgba(18,18,18,${lvl * 0.55})`; c.beginPath();
        for (let k = 0; k < this.skidCount; k++) { const a = this.skidA[k]; if ((a > 0.4) !== (lvl > 0.4)) continue; const o = k * 4; c.moveTo(this.skids[o], this.skids[o + 1]); c.lineTo(this.skids[o + 2], this.skids[o + 3]); }
        c.stroke();
      }
      c.lineCap = 'round';
    }
    // Partículas bajo los coches
    for (const p of this.parts) { if (!vis(p.x, p.y, 20)) continue; c.globalAlpha = (1 - p.t / p.life) * (p.a || 0.5); c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r, 0, G.TAU); c.fill(); }
    c.globalAlpha = 1;
    // Coches
    const sw = this.shadow.width / 2, shh = this.shadow.height / 2;
    for (const car of race.cars) {
      if (!vis(car.x, car.y, 40)) continue;
      c.save(); c.translate(car.x + 3, car.y + 4); c.rotate(car.h); c.drawImage(this.shadow, -sw / 2, -shh / 2, sw, shh); c.restore();
    }
    for (const car of race.cars) {
      if (!vis(car.x, car.y, 40)) continue;
      const s = car.spr; c.save(); c.translate(car.x, car.y); c.rotate(car.h);
      if (car.surf === 'kerb' && Math.abs(car.speed) > 60) c.translate(0, (Math.random() - 0.5) * 1.2);
      c.drawImage(s, -s.width / SPR / 2, -s.height / SPR / 2, s.width / SPR, s.height / SPR);
      if (car.brakeOn) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.8; for (const sy of [-6.6, 6.6]) c.drawImage(this.glowRed, -19 - 8, sy - 8, 16, 16); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      c.restore();
    }
    // Indicador del jugador
    const pl = race.player;
    if (pl && vis(pl.x, pl.y, 60)) {
      c.save(); c.translate(pl.x, pl.y); if (cam.rotating) c.rotate(cam.rot + Math.PI / 2);
      c.fillStyle = 'rgba(255,255,255,0.92)'; c.beginPath(); c.moveTo(0, -30); c.lineTo(-6, -40); c.lineTo(6, -40); c.closePath(); c.fill();
      c.restore();
    }
    // Escenario elevado: edificios, tribunas, árboles
    for (const st of sc.stands) if (vis(st.x, st.y, 140)) {
      c.save(); c.translate(st.x, st.y); c.rotate(st.a);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-st.len / 2 + 6, -st.dep / 2 + 8, st.len, st.dep);
      c.drawImage(sc.standSpr[st.len], -st.len / 2, -st.dep / 2, st.len, st.dep); c.restore();
    }
    for (const p of sc.props) {
      if (!vis(p.x, p.y, 120)) continue;
      if (p.t === 'tree') {
        const s = sc.treeSpr[p.key], sz = s.width / 2;
        c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(p.x + p.r * 0.35, p.y + p.r * 0.45, p.r * 0.95, p.r * 0.8, 0, 0, G.TAU); c.fill();
        c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.drawImage(s, -sz / 2, -sz / 2, sz, sz); c.restore();
      } else if (p.t === 'bld') {
        c.save(); c.translate(p.x, p.y); c.rotate(p.a);
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-p.w / 2 + p.hgt * 0.5, -p.h / 2 + p.hgt * 0.7, p.w, p.h);
        c.fillStyle = p.roof || p.col; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-p.w / 2, -p.h / 2, p.w, 5); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(-p.w / 2, p.h / 2 - 5, p.w, 5);
        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.5; c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
        if (p.win) { c.fillStyle = env.night ? 'rgba(255,224,140,0.85)' : 'rgba(210,235,255,0.5)'; for (let xx = -p.w / 2 + 8; xx < p.w / 2 - 6; xx += 12) for (let yy = -p.h / 2 + 8; yy < p.h / 2 - 6; yy += 12) if ((xx * 7 + yy * 13 & 7) > 2) c.fillRect(xx, yy, 5, 5); }
        else { c.fillStyle = 'rgba(0,0,0,0.1)'; c.fillRect(-p.w / 2 + 10, -p.h / 2 + 10, 14, 10); }
        c.restore();
      } else if (p.t === 'rock') {
        c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.arc(p.x + 2, p.y + 3, p.r, 0, G.TAU); c.fill();
        c.fillStyle = '#a08866'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, G.TAU); c.fill(); c.fillStyle = '#b89f7a'; c.beginPath(); c.arc(p.x - p.r * 0.25, p.y - p.r * 0.3, p.r * 0.55, 0, G.TAU); c.fill();
      } else if (p.t === 'boat') {
        c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(p.s, p.s);
        c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.ellipse(4, 5, 34, 11, 0, 0, G.TAU); c.fill();
        c.fillStyle = '#fbfbfb'; c.beginPath(); c.moveTo(36, 0); c.quadraticCurveTo(20, -11, -30, -10); c.lineTo(-30, 10); c.quadraticCurveTo(20, 11, 36, 0); c.fill();
        c.fillStyle = '#c8d4de'; c.fillRect(-16, -6, 26, 12); c.fillStyle = '#2b3a4a'; c.fillRect(4, -5, 5, 10);
        c.restore();
      }
    }
    // Noche: oscurecer y añadir luces
    if (env.night) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(6,10,32,0.52)'; c.fillRect(0, 0, this.cv.width, this.cv.height); c.restore();
      c.globalCompositeOperation = 'lighter';
      for (const l of sc.lamps) if (vis(l[0], l[1], 160)) c.drawImage(this.glowLamp, l[0] - 140, l[1] - 140, 280, 280);
      for (const car of race.cars) if (vis(car.x, car.y, 240)) { c.save(); c.translate(car.x, car.y); c.rotate(car.h); c.globalAlpha = 0.75; c.drawImage(this.cone, 17, -45, 150, 90); c.restore(); }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    // Lluvia (en pantalla)
    if (env.rain) {
      c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = 'rgba(40,60,90,0.16)'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(210,225,245,0.42)'; c.lineWidth = 1.1; c.beginPath();
      for (const d of this.drops) {
        d.y += d.v * dt * 1.6; d.x -= d.v * dt * 0.3; if (d.y > 1) { d.y -= 1; d.x = Math.random(); } if (d.x < 0) d.x += 1;
        const x = d.x * w, y = d.y * h; c.moveTo(x, y); c.lineTo(x - 5 * d.l, y + 18 * d.l);
      }
      c.stroke(); c.restore();
    }
  };

  // ---------- Minimapa ----------
  G.drawMinimap = function (cv, race, opt) {
    const c = cv.getContext('2d'), T = race.T, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const bb = T.bbox, pad = 8, s = Math.min((W - 2 * pad) / (bb.x1 - bb.x0), (H - 2 * pad) / (bb.y1 - bb.y0));
    const ox = (W - (bb.x1 - bb.x0) * s) / 2 - bb.x0 * s, oy = (H - (bb.y1 - bb.y0) * s) / 2 - bb.y0 * s;
    if (!race._mini || race._miniS !== s) {
      const p = new Path2D(); for (let i = 0; i <= T.N; i += 2) { const j = i % T.N; i ? p.lineTo(T.x[j] * s + ox, T.y[j] * s + oy) : p.moveTo(T.x[j] * s + ox, T.y[j] * s + oy); } p.closePath();
      race._mini = p; race._miniS = s;
    }
    c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 6; c.stroke(race._mini);
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2.5; c.stroke(race._mini);
    c.fillStyle = '#fff'; c.fillRect(T.x[0] * s + ox - 2, T.y[0] * s + oy - 2, 4, 4);
    for (const car of race.cars.slice().sort((a, b) => a.human - b.human)) {
      c.fillStyle = car.color; c.strokeStyle = car.human ? '#fff' : 'rgba(0,0,0,0.6)'; c.lineWidth = car.human ? 2 : 1;
      c.beginPath(); c.arc(car.x * s + ox, car.y * s + oy, car.human ? 4.5 : 3.2, 0, G.TAU); c.fill(); c.stroke();
    }
  };

  // Vista previa de un circuito (menús y editor).
  G.drawTrackPreview = function (cv, src, opt) {
    opt = opt || {};
    const c = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth || cv.width, H = cv.clientHeight || cv.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const T = src.N ? src : G.trackFor(src), gp = G.GP_BY_ID[src.theme || src.id] || G.GPS[0];
    c.fillStyle = opt.bg || gp.ground; c.fillRect(0, 0, W, H);
    const bb = T.bbox, pad = opt.pad || 14, s = Math.min((W - 2 * pad) / (bb.x1 - bb.x0), (H - 2 * pad) / (bb.y1 - bb.y0));
    const ox = (W - (bb.x1 - bb.x0) * s) / 2 - bb.x0 * s, oy = (H - (bb.y1 - bb.y0) * s) / 2 - bb.y0 * s;
    const p = new Path2D(); for (let i = 0; i <= T.N; i++) { const j = i % T.N; i ? p.lineTo(T.x[j] * s + ox, T.y[j] * s + oy) : p.moveTo(T.x[j] * s + ox, T.y[j] * s + oy); } p.closePath();
    c.lineJoin = 'round';
    c.strokeStyle = gp.band; c.lineWidth = Math.max(5, (C.W + 2 * C.RUNOFF) * s); c.stroke(p);
    c.strokeStyle = '#f4f4f4'; c.lineWidth = Math.max(3.2, C.W * s + 2); c.stroke(p);
    c.strokeStyle = '#3f4248'; c.lineWidth = Math.max(2, C.W * s - 1); c.stroke(p);
    // Pianos
    c.lineWidth = Math.max(2.2, C.W * s * 0.5);
    c.strokeStyle = '#d8262c'; c.setLineDash([3, 3]);
    for (const r of G.runsOf(T.kerb)) { c.beginPath(); for (let j = 0; j <= r.len; j++) { const i = (r.s + j) % T.N; j ? c.lineTo(T.x[i] * s + ox, T.y[i] * s + oy) : c.moveTo(T.x[i] * s + ox, T.y[i] * s + oy); } c.stroke(); }
    c.setLineDash([]);
    c.fillStyle = '#fff'; c.save(); c.translate(T.x[0] * s + ox, T.y[0] * s + oy); c.rotate(T.a[0]); c.fillRect(-2, -C.W * s / 2 - 3, 4, C.W * s + 6); c.restore();
    return { s, ox, oy };
  };
})();
