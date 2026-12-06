'use strict';
// Editor: el trazo a mano se simplifica (Ramer-Douglas-Peucker) a un polígono;
// el constructor de pistas convierte cada lado en recta y cada vértice en curva.
(function () {
  const C = G.C;

  function rdp(pts, eps) {
    if (pts.length < 3) return pts.slice();
    let dmax = 0, idx = 0; const a = pts[0], b = pts[pts.length - 1];
    const L = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6;
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i], d = Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x) / L;
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (dmax > eps) { const l = rdp(pts.slice(0, idx + 1), eps), r = rdp(pts.slice(idx), eps); return l.slice(0, -1).concat(r); }
    return [a, b];
  }
  // Simplifica un trazo cerrado.
  G.simplifyStroke = function (stroke, detail) {
    // Remuestreo a pasos regulares para que el resultado no dependa de la velocidad del dedo.
    let xs = stroke.map(p => p.x), ys = stroke.map(p => p.y);
    const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const step = diag / 120, pts = [stroke[0]];
    let acc = 0;
    for (let i = 1; i < stroke.length; i++) { const d = Math.hypot(stroke[i].x - pts[pts.length - 1].x, stroke[i].y - pts[pts.length - 1].y); if (d >= step) pts.push(stroke[i]); acc += d; }
    // Cerrar: quitar la cola que se solape con el inicio.
    while (pts.length > 4 && Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y) < step * 2) pts.pop();
    // RDP sobre el lazo partido por el punto más lejano al inicio.
    let far = 0, fd = 0; pts.forEach((p, i) => { const d = Math.hypot(p.x - pts[0].x, p.y - pts[0].y); if (d > fd) { fd = d; far = i; } });
    const eps = diag * ({ low: 0.05, mid: 0.032, high: 0.02 }[detail] || 0.032);
    const A = rdp(pts.slice(0, far + 1), eps), B = rdp(pts.slice(far).concat([pts[0]]), eps);
    let poly = A.slice(0, -1).concat(B.slice(0, -1));
    // Unir vértices muy próximos y quitar los casi alineados.
    let changed = true;
    while (changed && poly.length > 3) {
      changed = false;
      for (let i = 0; i < poly.length && poly.length > 3; i++) {
        const p = poly[(i - 1 + poly.length) % poly.length], q = poly[i], r = poly[(i + 1) % poly.length];
        const a1 = Math.atan2(q.y - p.y, q.x - p.x), a2 = Math.atan2(r.y - q.y, r.x - q.x);
        if (Math.abs(G.angDiff(a2, a1)) < 0.12 || Math.hypot(q.x - p.x, q.y - p.y) < diag * 0.03) { poly.splice(i, 1); changed = true; break; }
      }
    }
    return poly.map(p => ({ x: p.x, y: p.y }));
  };

  G.Editor = function (root, opts) {
    const E = this;
    E.root = root; E.opts = opts;
    E.cv = root.querySelector('canvas'); E.ctx = E.cv.getContext('2d');
    E.stroke = null; E.poly = null; E.T = null; E.detail = 'mid'; E.len = 8500; E.theme = 'ESP'; E.drag = -1;
    E.status = root.querySelector('.ed-status');
    const pos = e => { const r = E.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    let lastTap = { t: 0, i: -1 };
    E.cv.addEventListener('pointerdown', e => {
      e.preventDefault(); E.cv.setPointerCapture(e.pointerId);
      const p = pos(e);
      if (E.poly) {
        const hi = E.hit(p);
        if (hi.type === 'v') {
          const now = performance.now();
          if (lastTap.i === hi.i && now - lastTap.t < 350 && E.poly.length > 4) { E.poly.splice(hi.i, 1); E.rebuild(); lastTap = { t: 0, i: -1 }; return; }
          lastTap = { t: now, i: hi.i }; E.drag = hi.i; return;
        }
        if (hi.type === 'm') { E.poly.splice(hi.i + 1, 0, hi.p); E.drag = hi.i + 1; E.rebuild(); return; }
        return; // con un trazado hecho, tocar fuera no hace nada (usar Borrar)
      }
      E.stroke = [p]; E.draw();
    });
    E.cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (E.drag >= 0) { E.poly[E.drag] = p; E.rebuild(true); return; }
      if (E.stroke) { E.stroke.push(p); E.draw(); }
    });
    const up = () => {
      if (E.drag >= 0) { E.drag = -1; E.rebuild(); return; }
      if (!E.stroke) return;
      const s = E.stroke; E.stroke = null;
      let len = 0; for (let i = 1; i < s.length; i++) len += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
      if (s.length < 10 || len < 300) { E.setStatus('Dibuja un trazo más largo: una vuelta completa al circuito.', 'warn'); E.draw(); return; }
      const poly = G.simplifyStroke(s, E.detail);
      if (poly.length < 3) { E.setStatus('No he podido entender el trazo. Prueba otra vez.', 'warn'); E.draw(); return; }
      E.raw = s; E.poly = poly; E.rebuild();
    };
    E.cv.addEventListener('pointerup', up); E.cv.addEventListener('pointercancel', up);
  };
  const EP = G.Editor.prototype;

  EP.resize = function () {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = this.cv.clientWidth, h = this.cv.clientHeight;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.dpr = dpr; this.w = w; this.h = h; this.draw();
  };
  EP.setStatus = function (t, cls) { this.status.textContent = t; this.status.className = 'ed-status ' + (cls || ''); };
  EP.clear = function () { this.poly = null; this.T = null; this.raw = null; this.setStatus('Dibuja el circuito con el dedo, de una sola vez, y suelta cerca del punto de inicio.'); this.draw(); this.opts.onChange && this.opts.onChange(); };
  EP.reverse = function () { if (this.poly) { this.poly.reverse(); this.rebuild(); } };
  EP.setDetail = function (d) { this.detail = d; if (this.raw) { this.poly = G.simplifyStroke(this.raw, d); this.rebuild(); } };
  EP.load = function (src) { this.poly = src.pts.map(p => ({ x: p[0], y: p[1] })); this.len = src.len || 8500; this.theme = src.theme || 'ESP'; this.fitPoly(); this.rebuild(); };
  // Ajusta un polígono guardado al tamaño de la pantalla.
  EP.fitPoly = function () {
    const P = this.poly, xs = P.map(p => p.x), ys = P.map(p => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const s = Math.min((this.w - 120) / (x1 - x0 || 1), (this.h - 120) / (y1 - y0 || 1));
    const ox = (this.w - (x1 - x0) * s) / 2, oy = (this.h - (y1 - y0) * s) / 2;
    this.poly = P.map(p => ({ x: (p.x - x0) * s + ox, y: (p.y - y0) * s + oy }));
  };

  EP.rebuild = function (fast) {
    if (!this.poly || this.poly.length < 3) return;
    try { this.T = G.buildTrack({ id: 'custom', pts: this.poly.map(p => [p.x, p.y]), len: this.len }); }
    catch (e) { this.T = null; }
    const T = this.T;
    if (!T) this.setStatus('Trazado no válido.', 'bad');
    else if (T.valid.ok) this.setStatus(`Circuito válido · ${(T.L / 1000 * 0.6).toFixed(1)} km · ${T.corners} curvas · arrastra los puntos para ajustar`, 'ok');
    else this.setStatus(T.valid.errs.join(' · ') + '. Mueve los puntos o vuelve a dibujar.', 'bad');
    this.draw();
    if (!fast) this.opts.onChange && this.opts.onChange();
  };

  EP.hit = function (p) {
    const P = this.poly, r = 26;
    for (let i = 0; i < P.length; i++) if (Math.hypot(P[i].x - p.x, P[i].y - p.y) < r) return { type: 'v', i };
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (Math.hypot(m.x - p.x, m.y - p.y) < 20) return { type: 'm', i, p: m }; }
    return { type: 'none' };
  };

  EP.draw = function () {
    const c = this.ctx, w = this.w, h = this.h, dpr = this.dpr || 1;
    if (!w) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gp = G.GP_BY_ID[this.theme] || G.GPS[0];
    c.fillStyle = gp.ground; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1; c.beginPath();
    for (let x = 0; x < w; x += 40) { c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); } for (let y = 0; y < h; y += 40) { c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); } c.stroke();
    const T = this.T;
    if (this.poly && T) {
      const xf = T.xf, toS = (x, y) => [x / xf.k + xf.cx, y / xf.k + xf.cy], s = 1 / xf.k;
      const path = new Path2D(); for (let i = 0; i <= T.N; i++) { const j = i % T.N, [x, y] = toS(T.x[j], T.y[j]); i ? path.lineTo(x, y) : path.moveTo(x, y); }
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.strokeStyle = gp.band; c.lineWidth = (C.W + 2 * C.RUNOFF) * s; c.stroke(path);
      // grava
      c.strokeStyle = '#d6c49a';
      for (const si of [0, 1]) for (const r of G.runsOf(T.run[si])) { c.lineWidth = C.RUNOFF * s * 0.8; c.beginPath(); for (let j = 0; j <= r.len; j++) { const i = (r.s + j) % T.N, d = (si ? 1 : -1) * (C.W / 2 + C.RUNOFF * 0.45); const [x, y] = toS(T.x[i] + T.nx[i] * d, T.y[i] + T.ny[i] * d); j ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      if (T.pit.ok) { c.strokeStyle = '#5a5d63'; c.lineWidth = C.PIT_W * s; c.beginPath(); for (let u = 0; u <= T.pit.len; u++) { const i = (T.pit.sIn + u) % T.N, d = G.pitOffset(T, u, T.pit.side * C.W * 0.3, T.pit.side * C.W * 0.3); const [x, y] = toS(T.x[i] + T.nx[i] * d, T.y[i] + T.ny[i] * d); u ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      c.strokeStyle = '#f4f4f4'; c.lineWidth = C.W * s + 3; c.stroke(path);
      c.strokeStyle = T.valid.ok ? '#43464c' : '#6a3434'; c.lineWidth = C.W * s - 2; c.stroke(path);
      c.lineWidth = Math.max(3, C.KERB * s * 1.4); c.setLineDash([4, 4]); c.strokeStyle = '#d8262c';
      for (const r of G.runsOf(T.kerb)) for (const side of [-1, 1]) { c.beginPath(); for (let j = 0; j <= r.len; j++) { const i = (r.s + j) % T.N, d = side * C.W / 2; const [x, y] = toS(T.x[i] + T.nx[i] * d, T.y[i] + T.ny[i] * d); j ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      c.setLineDash([]);
      // Meta y sentido de giro
      const [sx, sy] = toS(T.x[0], T.y[0]); c.save(); c.translate(sx, sy); c.rotate(T.a[0]);
      c.fillStyle = '#fff'; c.fillRect(-3, -C.W * s / 2, 6, C.W * s);
      c.fillStyle = '#ffc61a'; c.beginPath(); c.moveTo(C.W * s * 0.9 + 14, 0); c.lineTo(C.W * s * 0.9, -9); c.lineTo(C.W * s * 0.9, 9); c.fill();
      c.restore();
    }
    // Polígono editable
    if (this.poly) {
      const P = this.poly;
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.5; c.setLineDash([6, 6]); c.beginPath();
      P.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath(); c.stroke(); c.setLineDash([]);
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.arc((a.x + b.x) / 2, (a.y + b.y) / 2, 5, 0, G.TAU); c.fill(); }
      P.forEach((p, i) => { c.fillStyle = i === this.drag ? '#ffc61a' : '#fff'; c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 10, 0, G.TAU); c.fill(); c.stroke(); });
    }
    if (this.stroke) {
      c.strokeStyle = '#ffc61a'; c.lineWidth = 5; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
      this.stroke.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
      const p0 = this.stroke[0]; c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; c.beginPath(); c.arc(p0.x, p0.y, 22, 0, G.TAU); c.stroke();
    }
    if (!this.poly && !this.stroke) {
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = '600 18px Barlow, Arial, sans-serif'; c.textAlign = 'center';
      c.fillText('Dibuja aquí tu circuito con el dedo', w / 2, h / 2 - 6);
      c.font = '15px Barlow, Arial, sans-serif'; c.fillStyle = 'rgba(255,255,255,0.7)';
      c.fillText('Una vuelta completa, sin levantar el dedo', w / 2, h / 2 + 20);
    }
  };

  // Datos para guardar: polígono normalizado.
  EP.export = function () {
    const P = this.poly, xs = P.map(p => p.x), ys = P.map(p => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
    return P.map(p => [Math.round((p.x - x0) * 10) / 10, Math.round((p.y - y0) * 10) / 10]);
  };
})();
