'use strict';
// Aplicación: menús, temporada, controles, sonido y bucle principal.
(function () {
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const S = G.store, STEP = 1 / 120;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const settings = Object.assign({ cam: 'fixed', zoom: '1', auto: '0', sound: '1', color: '#e5302a', diff: 'normal', cars: '12', laps: 10, name: '', code: '', steer: 'buttons', tiltSens: '25', tiltInv: '0', quali: '1' }, S.get('d2d.settings', {}));
  const meInfo = () => ({ name: (settings.name || '').trim() || 'Tú', code: settings.code });
  const withCode = d => Object.assign({}, d, { code: d.code || G.initials(d.name) });
  const nameCell = r => `<i class="chip" style="background:${r.color}"></i><span class="code">${esc(r.code || G.initials(r.name))}</span>${esc(r.name)}`;
  const saveSettings = () => S.set('d2d.settings', settings);

  const cv = $('#game'), RD = new G.Renderer(cv);
  let mode = 'menu', race = null, raceCfg = null, attract = null, attractCam = null, finishT = 0, curScreen = 'sMenu';
  let quickSel = 'ESP';

  // ---------- Utilidades de UI ----------
  function show(id) { curScreen = id; $$('.screen').forEach(s => s.classList.toggle('on', s.id === id)); if (id === 'sEditor') setTimeout(layoutEditor, 0); }
  function seg(el, value, onPick) {
    const btns = $$('#' + el + ' button');
    const set = v => btns.forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
    set(value);
    btns.forEach(b => b.onclick = () => { set(b.dataset.v); onPick(b.dataset.v); });
  }
  function swatches(el, onPick) {
    const box = $('#' + el);
    box.innerHTML = G.COLORS.map(c => `<button style="background:${c.c}" data-c="${c.c}" aria-label="${c.n}" title="${c.n}"></button>`).join('');
    const set = () => box.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.c === settings.color));
    set();
    box.querySelectorAll('button').forEach(b => b.onclick = () => { settings.color = b.dataset.c; saveSettings(); set(); onPick && onPick(); });
    return set;
  }
  const customTracks = () => S.get('d2d.tracks', []);
  const customGP = t => Object.assign({}, G.GP_BY_ID[t.theme] || G.GPS[0], { custom: true, cid: t.cid, name: t.name, pts: t.pts, len: t.len });
  const gpTitle = gp => gp.custom ? gp.name : G.gpName(gp);
  const gpSub = gp => gp.custom ? 'Circuito propio · ' + gp.country : gp.city + ' · ' + gp.country;
  const findGP = key => key && key.startsWith('c') && key.length > 3 ? (t => t ? customGP(t) : null)(customTracks().find(t => t.cid === key)) : G.GP_BY_ID[key];
  const icon = {
    sun: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="7" fill="#ffc61a"/><g stroke="#ffc61a" stroke-width="2.5" stroke-linecap="round"><path d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M26 6l-3 3M9 23l-3 3"/></g></svg>',
    rain: '<svg viewBox="0 0 32 32"><path d="M9 20a6 6 0 0 1 1-12 8 8 0 0 1 15 3 5 5 0 0 1-1 9z" fill="#c9d3df"/><g stroke="#5fb0ff" stroke-width="2.5" stroke-linecap="round"><path d="M11 24l-2 5M17 24l-2 5M23 24l-2 5"/></g></svg>',
    moon: '<svg viewBox="0 0 32 32"><path d="M21 4a12 12 0 1 0 7 18A10 10 0 0 1 21 4z" fill="#e9e3c4"/></svg>',
    temp: '<svg viewBox="0 0 32 32"><path d="M13 5a3 3 0 0 1 6 0v13a6 6 0 1 1-6 0z" fill="none" stroke="#f3f4f6" stroke-width="2.2"/><circle cx="16" cy="22" r="3.4" fill="#e5302a"/><path d="M16 11v10" stroke="#e5302a" stroke-width="2.4"/></svg>'
  };

  // ---------- Navegación ----------
  $$('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  function go(where) {
    if (where === 'menu') { show('sMenu'); mode = 'menu'; ensureAttract(); updateMenu(); }
    else if (where === 'quick') { buildQuick(); show('sQuick'); }
    else if (where === 'season') { if (S.get('d2d.season', null)) showHub(); else { buildSeasonSetup(); show('sSeason'); } }
    else if (where === 'editor') { show('sEditor'); }
    else if (where === 'settings') { show('sSettings'); }
  }
  // En Safari del iPhone (no instalado en la pantalla de inicio) se explica cómo instalarlo.
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('#iosHint').hidden = !(isIOS && !navigator.standalone && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);
  function updateMenu() { const s = S.get('d2d.season', null); $('#mSeason').textContent = s ? (s.idx >= s.races.length ? 'Temporada (terminada)' : `Temporada · GP ${s.idx + 1} de ${s.races.length}`) : 'Temporada'; }

  // ---------- Carrera rápida ----------
  function trackCards(el, sel, onPick, withDelete) {
    const box = $('#' + el);
    const list = G.GPS.map(g => ({ key: g.id, gp: g })).concat(customTracks().map(t => ({ key: t.cid, gp: customGP(t), custom: true })));
    box.innerHTML = list.map(it => `<button class="tcard${it.key === sel ? ' on' : ''}" data-k="${esc(it.key)}"><canvas></canvas><div class="tn"><img class="flag" src="${G.flagURL(it.gp.id)}" alt=""><div><b>${esc(it.custom ? it.gp.name : it.gp.country)}</b><small>${esc(it.custom ? 'Propio · ' + it.gp.country : it.gp.city)}</small></div></div>${it.custom && withDelete ? '<span class="del" role="button" aria-label="Borrar">✕</span>' : ''}</button>`).join('');
    box.querySelectorAll('.tcard').forEach((b, k) => {
      requestAnimationFrame(() => G.drawTrackPreview(b.querySelector('canvas'), list[k].gp, { pad: 10 }));
      b.onclick = e => {
        if (e.target.classList.contains('del')) {
          if (e.target.dataset.sure) { S.set('d2d.tracks', customTracks().filter(t => t.cid !== list[k].key)); if (quickSel === list[k].key) quickSel = 'ESP'; trackCards(el, quickSel, onPick, withDelete); }
          else { e.target.dataset.sure = 1; e.target.textContent = '¿Borrar?'; e.target.style.width = 'auto'; e.target.style.padding = '0 8px'; }
          return;
        }
        box.querySelectorAll('.tcard').forEach(x => x.classList.toggle('on', x === b)); onPick(list[k].key);
      };
    });
  }
  function buildQuick() {
    if (!findGP(quickSel)) quickSel = 'ESP';
    trackCards('qTracks', quickSel, k => quickSel = k, true);
    const lr = $('#qLaps'); lr.value = settings.laps; $('#qLapsV').textContent = lr.value;
    lr.oninput = () => { $('#qLapsV').textContent = lr.value; settings.laps = +lr.value; saveSettings(); };
    seg('qCars', settings.cars, v => { settings.cars = v; saveSettings(); });
    seg('qDiff', settings.diff, v => { settings.diff = v; saveSettings(); });
    seg('qQuali', settings.quali, v => { settings.quali = v; saveSettings(); });
    swatches('qColor');
  }
  $('#qNext').onclick = () => {
    const gp = findGP(quickSel) || G.GP_BY_ID.ESP;
    const seed = (Date.now() & 0xfffff) + 1;
    showPre({ gp, laps: +settings.laps, cars: +settings.cars, diff: settings.diff, color: settings.color, seed, env: G.makeEnv(gp, seed), season: false,
      quali: settings.quali === '1', drivers: G.makeDrivers(+settings.cars, settings.color, settings.diff, seed, meInfo()) });
  };

  // ---------- Previa ----------
  function showPre(cfg) {
    raceCfg = cfg;
    const gp = cfg.gp, env = cfg.env;
    $('#preFlag').src = G.flagURL(gp.id);
    $('#preName').textContent = gpTitle(gp);
    $('#preCity').textContent = gpSub(gp);
    $('#preRound').textContent = cfg.season ? `Temporada · Gran Premio ${cfg.round + 1} de ${cfg.total}` : 'Carrera rápida';
    const sky = env.rain ? icon.rain + 'Lluvia' : env.night ? icon.moon + 'Noche despejada' : icon.sun + 'Soleado';
    $('#preWx').innerHTML = `<div>${sky}</div><div>${icon.temp}${env.temp} °C</div><div class="cond" style="font-size:22px;font-style:italic;font-weight:800">${cfg.laps} vueltas · ${cfg.cars} coches</div>`;
    buildStrategy(cfg);
    $('#preGo').textContent = cfg.quali && !cfg.grid ? 'Ir a la clasificación' : '¡A la parrilla!';
    $('#preAdvice').textContent = `${env.temp >= 27 ? 'Hace calor: los neumáticos se gastan antes. ' : env.rain ? 'Con lluvia hay menos agarre, pero el neumático sufre menos. ' : ''}Cuando la goma se acaba, el coche se vuelve muy lento: ninguna aguanta la carrera entera. Para parar, entra por el carril de boxes; te pondrán el neumático que marque el botón BOX (tócalo para cambiarlo).`;
    show('sPre');
    requestAnimationFrame(() => { const T = G.trackFor(gp); G.drawTrackPreview($('#preMap'), gp, { pad: 16 }); $('#preInfo').textContent = `${(T.L / 1000 * 0.6).toFixed(1)} km por vuelta · ${T.corners} curvas · boxes en la recta de meta`; });
  }
  // ---------- Estrategia (previa) ----------
  // Las mejores combinaciones de neumáticos, con la recomendada primero, y un gráfico del ritmo
  // estimado de cada vuelta según el desgaste. Las paradas de la elegida se pueden mover.
  const STRAT_COL = ['#338ced', '#e76624', '#00a888', '#d28e05']; // validadas sobre el panel oscuro
  const tyreDot = c => `<i style="color:${G.COMPOUNDS[c].color}">${G.COMPOUNDS[c].short}</i>`;
  const stopLaps = st => { const o = []; let a = 0; for (let k = 0; k < st.length - 1; k++) { a += st[k].laps; o.push(a); } return o; };
  const fmtTot = t => G.fmtTime(t).replace(/\d$/, '');
  function buildStrategy(cfg) {
    const T = G.trackFor(cfg.gp), M = G.stratModel(T, cfg.env, cfg.laps);
    const list = [];
    // Hasta cuatro combinaciones distintas, de la más rápida a la más lenta.
    for (const s of G.strategies(M)) { const key = s.stints.map(y => y.c).join(''); if (list.length < 4 && !list.some(x => x.key === key)) list.push(Object.assign({ key }, s)); }
    const best = list[0].total;
    const st = cfg.strat && cfg.strat.laps === cfg.laps ? cfg.strat : (cfg.strat = { laps: cfg.laps, sel: 0, plans: list.map(s => s.stints.map(x => ({ c: x.c, laps: x.laps }))) });
    const draw = () => {
      $('#preStrat').innerHTML = st.plans.map((pl, k) => {
        const tot = G.stratTotal(M, pl), stops = stopLaps(pl), d = tot - best;
        const tag = k === 0 ? 'Recomendada' : (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(1) + ' s';
        return `<button class="strat${k === st.sel ? ' on' : ''}" data-k="${k}"><span class="sw" style="background:${STRAT_COL[k]}"></span><span class="seq">${pl.map(x => tyreDot(x.c)).join('<b>›</b>')}</span>` +
          `<span class="tx">${stops.length === 1 ? '1 parada' : stops.length + ' paradas'}<small>${stops.length === 1 ? 'en la vuelta ' + stops[0] : 'en las vueltas ' + stops.join(' y ')}</small></span>` +
          `<span class="tt">${fmtTot(tot)}<small>${tag}</small></span></button>`;
      }).join('');
      $$('#preStrat .strat').forEach(b => b.onclick = () => { st.sel = +b.dataset.k; draw(); });
      // Mover las paradas de la estrategia elegida.
      const pl = st.plans[st.sel], stops = stopLaps(pl);
      $('#preStops').innerHTML = stops.map((l, k) => `<div><span class="note">Parada${stops.length > 1 ? ' ' + (k + 1) : ''}</span><button data-k="${k}" data-d="-1" aria-label="Parar una vuelta antes">−</button><b>V${l}</b><button data-k="${k}" data-d="1" aria-label="Parar una vuelta después">+</button></div>`).join('');
      $$('#preStops button').forEach(b => b.onclick = () => {
        const k = +b.dataset.k, d = +b.dataset.d;
        if (pl[k].laps + d >= 1 && pl[k + 1].laps - d >= 1) { pl[k].laps += d; pl[k + 1].laps -= d; draw(); }
      });
      cfg.plan = st.plans[st.sel];
      requestAnimationFrame(() => drawStratChart($('#preChart'), M, st));
    };
    draw();
  }
  function drawStratChart(cv, M, st) {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height;
    cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    // Ritmo de cada vuelta sin la parada ni la salida (si no, esas vueltas aplastan el resto).
    const series = st.plans.map(pl => { const o = []; pl.forEach(s => { for (let j = 0; j < s.laps; j++) o.push(M.lapT(s.c, (j + 0.5) * M.wpl(s.c))); }); return o; });
    const n = M.laps; let lo = Infinity, hi = -Infinity;
    series.forEach(s => s.forEach(v => { lo = Math.min(lo, v); hi = Math.max(hi, v); }));
    const span = Math.max(0.6, hi - lo); lo -= span * 0.08; hi += span * 0.08;
    const L = 46, Rr = 16, Tp = 8, B = 22;
    const px = i => L + (W - L - Rr) * (n > 1 ? i / (n - 1) : 0.5), py = v => Tp + (H - Tp - B) * (1 - (v - lo) / (hi - lo));
    c.font = '12px Barlow, sans-serif'; c.fillStyle = '#a3a9b6'; c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1;
    for (let k = 0; k <= 2; k++) {
      const v = lo + (hi - lo) * (0.1 + 0.4 * k), y = Math.round(py(v)) + 0.5;
      c.beginPath(); c.moveTo(L, y); c.lineTo(W - Rr, y); c.stroke();
      c.textAlign = 'right'; c.fillText(v.toFixed(1) + ' s', L - 6, y + 4);
    }
    c.textAlign = 'center';
    const stepL = n > 20 ? 5 : n > 10 ? 2 : 1;
    for (let i = 0; i < n; i++) if ((i + 1) % stepL === 0 || i === 0) c.fillText('V' + (i + 1), px(i), H - 6);
    // Paradas de la elegida: línea vertical discontinua entre la vuelta de entrada y la de salida.
    c.setLineDash([3, 3]); c.strokeStyle = 'rgba(255,255,255,.35)';
    for (const l of stopLaps(st.plans[st.sel])) { const x = Math.round((px(l - 1) + px(l)) / 2) + 0.5; c.beginPath(); c.moveTo(x, Tp); c.lineTo(x, H - B); c.stroke(); }
    c.setLineDash([]);
    const order = series.map((_, k) => k).filter(k => k !== st.sel).concat([st.sel]);
    for (const k of order) {
      const s = series[k], on = k === st.sel;
      c.globalAlpha = on ? 1 : 0.45; c.strokeStyle = STRAT_COL[k]; c.lineWidth = on ? 2.5 : 1.5; c.lineJoin = 'round';
      c.beginPath(); s.forEach((v, i) => i ? c.lineTo(px(i), py(v)) : c.moveTo(px(i), py(v))); c.stroke();
    }
    c.globalAlpha = 1;
    // Tooltip: la vuelta más cercana al dedo o al ratón, con el tiempo de cada estrategia.
    const tip = $('#preTip');
    cv.onpointermove = cv.onpointerdown = e => {
      const b = cv.getBoundingClientRect(), x = e.clientX - b.left;
      const i = G.clamp(Math.round((x - L) / (W - L - Rr) * (n - 1)), 0, n - 1);
      const tyreAt = pl => { let a = 0; for (const s of pl) { a += s.laps; if (i < a) return s.c; } return pl[pl.length - 1].c; };
      tip.innerHTML = `<b>Vuelta ${i + 1}</b>` + series.map((s, k) => `<div><span class="sw" style="background:${STRAT_COL[k]}"></span>${G.COMPOUNDS[tyreAt(st.plans[k])].name} · ${s[i].toFixed(2)} s</div>`).join('');
      tip.style.display = 'block';
      const tw = tip.offsetWidth;
      tip.style.left = (px(i) + 16 + tw > W ? px(i) - tw - 4 : px(i) + 16) + 'px'; tip.style.top = '10px';
    };
    cv.onpointerleave = () => { tip.style.display = 'none'; };
  }
  $('#preBack').onclick = () => { if (raceCfg && raceCfg.season) showHub(); else go('quick'); };
  $('#preGo').onclick = () => {
    AU.init();
    if (settings.steer === 'tilt') askTilt();
    if (raceCfg.quali && !raceCfg.grid) startQuali(raceCfg); else startRace(raceCfg);
  };

  // ---------- Carrera ----------
  function startRace(cfg) {
    raceCfg = cfg;
    if (!cfg.drivers) cfg.drivers = G.makeDrivers(cfg.cars, cfg.color, cfg.diff, cfg.seed, meInfo());
    let drivers = cfg.drivers.map(withCode);
    if (cfg.grid) drivers = cfg.grid.map(did => drivers.find(d => d.did === did)).filter(Boolean);
    else if (cfg.season) {
      const s = S.get('d2d.season'), st = s.standings;
      if (s.idx === 0) drivers = G.shuffle(drivers, G.rng(cfg.seed));
      else drivers.sort((a, b) => (st[b.did] || 0) - (st[a.did] || 0));
    } else {
      const rnd = G.rng(cfg.seed + 3), me = drivers.find(d => d.human);
      drivers = G.shuffle(drivers.filter(d => !d.human), rnd);
      drivers.splice(Math.floor(drivers.length / 2 + rnd() * drivers.length / 2), 0, me);
    }
    race = new G.Race({ gp: cfg.gp, env: cfg.env, laps: cfg.laps, drivers, playerPlan: cfg.plan, seed: cfg.seed });
    beginSession(false);
  }
  // Clasificación: el jugador rueda solo 3 vueltas lanzadas; la IA tiene sus tiempos calculados.
  function startQuali(cfg) {
    raceCfg = cfg;
    const drivers = cfg.drivers.map(withCode), me = drivers.find(d => d.human);
    race = new G.Race({ gp: cfg.gp, env: cfg.env, laps: 3, drivers: [me], seed: cfg.seed, quali: true });
    const qa = cfg.qAI || (cfg.qAI = G.qualiAI(cfg.gp, cfg.env, drivers, cfg.seed));
    race.qTimes = qa.t; race.qSplits = qa.sp;
    race.qDrivers = drivers;
    beginSession(true);
    msg('Clasificación<small>3 vueltas lanzadas · cuenta la mejor</small>', 3);
  }
  function beginSession(quali) {
    RD.setRace(race);
    mode = 'race'; finishT = 0; lastLights = -1; lastHud = 0; sessionT = 0; splitT = 0; lastGap = {};
    $('#hSplit').classList.remove('on'); qRef = quali ? qualiRef() : null;
    $$('.screen').forEach(s => s.classList.remove('on')); curScreen = null;
    const h = $('#hud'); h.classList.add('on'); h.classList.toggle('quali', quali); h.classList.toggle('tilt', settings.steer === 'tilt');
    $('#lights').classList.toggle('on', !quali); msg('');
    $('#padR .gas').style.display = settings.auto === '1' ? 'none' : '';
    AU.start();
  }
  function endRaceUI() { padReset(); $('#hud').classList.remove('on'); $('#lights').classList.remove('on'); AU.stop(); }

  // Mensajes en pantalla
  let msgTimer = 0;
  // Tiempos por sectores: cartel arriba en el centro durante unos segundos.
  let splitT = 0, lastGap = {}, qRef = null;
  const SEC_NAME = ['META', 'S1', 'S2'];
  function fmtD(d) { return (d < 0 ? '−' : '+') + Math.abs(d).toFixed(3); }
  function showSplit(html, dur) { const el = $('#hSplit'); el.innerHTML = html; el.classList.add('on'); splitT = dur || 3; }
  // Referencia en clasificación: los parciales de la mejor vuelta (la tuya o la de la IA).
  function qualiRef() {
    const p = race.player; let best = p.bestLap ? { t: p.bestLap, sp: p.bestSec, code: p.code } : null;
    for (const d of race.qDrivers) {
      const t = race.qTimes[d.did], sp = race.qSplits && race.qSplits[d.did];
      if (t && sp && (!best || t < best.t)) best = { t, sp, code: d.code };
    }
    return best;
  }
  function qRefName() { const p = race.player; return qRef.code === p.code && qRef.t === p.bestLap ? 'vs tu mejor' : 'vs pole ' + esc(qRef.code); }
  function qualiSplit(k, time) {
    const idx = k - 1, name = SEC_NAME[k];
    let h = `<b>${name}</b><span>${G.fmtTime(time)}</span>`;
    if (qRef && qRef.sp) {
      const d = time - qRef.sp[idx];
      h += `<span class="d ${d < 0 ? 'g' : 'r'}">${fmtD(d)}</span><small>${qRefName()}</small>`;
    }
    showSplit(h, 3);
  }
  // En carrera: diferencia con el de delante (o con el segundo si vas líder).
  function raceSplit(k, other, gap) {
    const prev = lastGap[other.id];
    lastGap[other.id] = gap;
    const trend = prev == null ? '' : Math.abs(gap) < Math.abs(prev) - 0.02 ? (gap > 0 ? 'g' : 'r') : Math.abs(gap) > Math.abs(prev) + 0.02 ? (gap > 0 ? 'r' : 'g') : '';
    const lbl = gap > 0 ? 'delante' : 'detrás';
    const m = $('#msg');
    if (k === 0 && m.classList.contains('on')) { m.insertAdjacentHTML('beforeend', gap > 0 ? `<small>a <span class="${trend}">${gap.toFixed(2)} s</span> de ${esc(other.code)}</small>` : `<small><span class="${trend}">${(-gap).toFixed(2)} s</span> de ventaja sobre ${esc(other.code)}</small>`); return; }
    showSplit(`<b>${SEC_NAME[k]}</b><i class="chip" style="background:${other.color}"></i><span>${esc(other.code)}</span><span class="d ${trend}">${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(2)}</span><small>${lbl}</small>`, 3);
  }
  function msg(html, dur) { const m = $('#msg'); if (!html) { m.classList.remove('on'); return; } m.innerHTML = html; m.classList.add('on'); msgTimer = dur || 2; }

  // ---------- Controles ----------
  // Toda la pantalla es zona táctil: cada dedo activa el botón más cercano si cae dentro de
  // PAD_SNAP radios de su centro (un radio de margen fuera del círculo). Deslizar el dedo
  // cambia de botón sin levantarlo.
  const ctl = { l: false, r: false, g: false, b: false }, ptrs = new Map(), padBtns = $$('.pad div'), PAD_SNAP = 2;
  function padUpd() {
    const on = new Set(), vis = padBtns.filter(d => d.offsetParent !== null);
    for (const p of ptrs.values()) {
      let best = null, bd = Infinity;
      for (const d of vis) {
        const r = d.getBoundingClientRect(), rad = r.width / 2;
        const dd = Math.hypot(p.x - r.left - rad, p.y - r.top - r.height / 2) / rad;
        if (dd < bd) { bd = dd; best = d; }
      }
      if (best && bd <= PAD_SNAP) on.add(best.dataset.k);
    }
    for (const k in ctl) ctl[k] = on.has(k);
    padBtns.forEach(d => d.classList.toggle('on', on.has(d.dataset.k)));
  }
  const inGame = e => mode === 'race' && !(e.target.closest && e.target.closest('button, .screen'));
  document.addEventListener('pointerdown', e => {
    if (!inGame(e)) return;
    e.preventDefault(); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); padUpd(); AU.init();
  });
  document.addEventListener('pointermove', e => { if (ptrs.has(e.pointerId)) { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); padUpd(); } });
  const ptrEnd = e => { if (ptrs.has(e.pointerId)) { ptrs.delete(e.pointerId); padUpd(); } };
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, ptrEnd));
  function padReset() { ptrs.clear(); padUpd(); }
  // Sin zoom de Safari al pulsar rápido o con dos pulgares (doble toque / pellizco).
  const noZoom = e => { if (inGame(e)) e.preventDefault(); };
  ['touchstart', 'touchmove', 'touchend'].forEach(t => document.addEventListener(t, noZoom, { passive: false }));
  ['gesturestart', 'gesturechange', 'dblclick'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  document.addEventListener('contextmenu', e => { if (mode === 'race') e.preventDefault(); });
  const keys = {};
  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && mode === 'race') e.preventDefault();
    if (mode === 'race') {
      if (e.code === 'KeyB') boxButton();
      if (e.code === 'Escape' || e.code === 'KeyP') pause();
    } else if (mode === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) resume();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  function input() {
    const L = ctl.l || keys.ArrowLeft || keys.KeyA, Rr = ctl.r || keys.ArrowRight || keys.KeyD;
    const brk = ctl.b || keys.ArrowDown || keys.KeyS || keys.Space;
    const gas = ctl.g || keys.ArrowUp || keys.KeyW || (settings.auto === '1' && !brk);
    let steer = (Rr ? 1 : 0) - (L ? 1 : 0);
    if (settings.steer === 'tilt' && tilt.ok && !L && !Rr) steer = tilt.v;
    return { steer, thr: gas ? 1 : 0, brk: brk ? 1 : 0 };
  }

  // ---------- Inclinación del móvil ----------
  // Se usa la componente de la gravedad a lo largo del lado largo del teléfono: funciona
  // tanto con el móvil plano como levantado hacia la cara.
  const tilt = { v: 0, ok: false };
  function askTilt() {
    try {
      const D = window.DeviceOrientationEvent;
      if (D && typeof D.requestPermission === 'function') D.requestPermission().then(r => { tilt.perm = r; }).catch(() => { tilt.perm = 'denied'; });
    } catch (e) { tilt.perm = 'denied'; }
  }
  addEventListener('deviceorientation', e => {
    if (e.beta == null || e.gamma == null) return;
    const so = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0);
    const ang = ((so % 360) + 360) % 360, r = Math.PI / 180;
    let sv;
    if (ang === 90) sv = Math.sin(e.beta * r);
    else if (ang === 270) sv = -Math.sin(e.beta * r);
    else sv = Math.sin(e.gamma * r) * (ang === 180 ? -1 : 1);
    if (settings.tiltInv === '1') sv = -sv;
    const max = Math.sin(+settings.tiltSens * r), dz = 0.06;
    let v = sv / max; v = Math.abs(v) < dz ? 0 : Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);
    tilt.v = G.clamp(v, -1, 1); tilt.ok = true;
  });

  // Boxes: la parada está siempre preparada; al entrar por el carril se pone el neumático que
  // marca el botón. Tocarlo cambia entre blando y duro.
  function boxButton() {
    const p = race && race.player; if (!p || p.finished || race.quali) return;
    p.nextComp = p.nextComp === 'S' ? 'H' : 'S';
    if (p.pitReq) p.pitReq = p.nextComp;
    updBox(); msg(`Próxima parada: ${G.COMPOUNDS[p.nextComp].name}`, 1);
  }
  function updBox() {
    const p = race && race.player; if (!p) return;
    const c = G.COMPOUNDS[p.nextComp || 'H'], due = G.dueLap(p), lap = p.lapsDone + 1;
    const i = $('#bBoxT'); i.textContent = c.short; i.style.borderColor = c.color;
    $('#bBoxL').textContent = p.pit ? 'en boxes' : due != null && due < race.laps ? (due === lap ? '¡esta vuelta!' : 'plan V' + due) : '';
    $('#bBox').classList.toggle('due', due === lap);
  }
  $('#bBox').onclick = boxButton;

  // Pausa
  function pause() {
    if (mode !== 'race') return; mode = 'paused'; padReset(); show('sPause'); AU.stop();
    $('#pRestart').textContent = race.quali ? 'Reiniciar clasificación' : 'Reiniciar carrera';
    $('#pQuit').textContent = race.quali ? 'Terminar clasificación' : 'Abandonar';
  }
  function resume() { show(null); curScreen = null; $$('.screen').forEach(s => s.classList.remove('on')); mode = 'race'; last = performance.now(); AU.start(); }
  $('#bPause').onclick = pause;
  $('#pResume').onclick = resume;
  $('#pRestart').onclick = () => { $$('.screen').forEach(s => s.classList.remove('on')); if (race.quali) startQuali(raceCfg); else startRace(raceCfg); };
  $('#pQuit').onclick = () => { if (race.quali) { showQualiResults(); return; } endRaceUI(); race = null; if (raceCfg.season) showHub(); else go('menu'); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // ---------- Sonido ----------
  const AU = {
    ctx: null, g: null, o1: null, o2: null, f: null, on: false,
    init() {
      if (settings.sound !== '1' || this.ctx) { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); return; }
      try {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
        const c = this.ctx = new A();
        this.g = c.createGain(); this.g.gain.value = 0;
        this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 700;
        this.o1 = c.createOscillator(); this.o1.type = 'sawtooth';
        this.o2 = c.createOscillator(); this.o2.type = 'square'; this.o2.detune.value = -1200;
        const g2 = c.createGain(); g2.gain.value = 0.4;
        this.o1.connect(this.f); this.o2.connect(g2); g2.connect(this.f); this.f.connect(this.g); this.g.connect(c.destination);
        this.o1.start(); this.o2.start();
      } catch (e) { this.ctx = null; }
    },
    start() { this.on = settings.sound === '1' && !!this.ctx; if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    stop() { this.on = false; if (this.g) this.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); },
    update(car) {
      if (!this.on || !this.g) return;
      const v = Math.max(0, car.speed), gears = [0, 95, 175, 250, 320, 470];
      let k = 1; while (k < gears.length - 1 && v > gears[k]) k++;
      const fr = (v - gears[k - 1]) / (gears[k] - gears[k - 1]);
      const f = 48 + fr * 70 + k * 9;
      const t = this.ctx.currentTime;
      this.o1.frequency.setTargetAtTime(f, t, 0.03); this.o2.frequency.setTargetAtTime(f, t, 0.03);
      this.f.frequency.setTargetAtTime(500 + car.thr * 900, t, 0.05);
      this.g.gain.setTargetAtTime(0.03 + car.thr * 0.035, t, 0.05);
    },
    beep(freq, dur) {
      if (!this.ctx || settings.sound !== '1') return;
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = 'square'; o.frequency.value = freq; g.gain.value = 0.06; o.connect(g); g.connect(c.destination);
      g.gain.setTargetAtTime(0, c.currentTime + dur, 0.03); o.start(); o.stop(c.currentTime + dur + 0.2);
    }
  };

  // ---------- HUD ----------
  let lastLights = -1, lastHud = 0, sessionT = 0;
  // Parrilla provisional de la clasificación (tiempos de la IA + tu mejor vuelta).
  function qualiOrder() {
    const p = race.player;
    return race.qDrivers.map(d => ({ d, t: d.human ? p.bestLap : race.qTimes[d.did] }))
      .sort((a, b) => (a.t == null) - (b.t == null) || (a.t || 0) - (b.t || 0));
  }
  function hudQuali() {
    const p = race.player, q = qualiOrder(), n = q.length, idx = q.findIndex(x => x.d.human);
    $('#hPos').innerHTML = p.bestLap ? `P${idx + 1}<small>/${n}</small>` : `P–<small>/${n}</small>`;
    $('#hLap').innerHTML = p.lapsDone < 0 ? 'Lanzada' : `V ${Math.min(3, p.lapsDone + 1)}<small>/3</small>`;
    const lt = race.state === 'countdown' ? 0 : race.t - p.lapStart;
    $('#hTime').textContent = p.finished ? 'Terminada' : (p.lapsDone < 0 ? 'Vuelta de lanzamiento' : G.fmtTime(lt)) + (p.bestLap ? '  ·  mejor ' + G.fmtTime(p.bestLap) : '');
    const show = new Set([0]); for (let k = idx - 2; k <= idx + 2; k++) if (k >= 0 && k < n) show.add(k);
    let rows = '', prev = -1;
    [...show].sort((a, b) => a - b).forEach(k => {
      const x = q[k]; if (prev >= 0 && k - prev > 1) rows += '<div><b></b><span class="tiny">···</span></div>'; prev = k;
      rows += `<div class="${x.d.human ? 'me' : ''}"><b>${k + 1}</b><i class="chip" style="background:${x.d.color}"></i><span>${esc(x.d.code)}</span><em>${x.t ? G.fmtTime(x.t).replace(/^0:/, '') : 'sin tiempo'}</em></div>`;
    });
    $('#hBoard').innerHTML = rows;
  }
  function hud(dt) {
    const p = race.player, n = race.cars.length;
    sessionT += dt;
    if (settings.steer === 'tilt' && !tilt.ok && sessionT > 2.5 && $('#hud').classList.contains('tilt')) {
      $('#hud').classList.remove('tilt');
      msg('No se detecta la inclinación<small>Usa los botones (mira Ajustes)</small>', 3);
    }
    if (splitT > 0) { splitT -= dt; if (splitT <= 0) $('#hSplit').classList.remove('on'); }
    if (race.quali) {
      lastHud -= dt; if (lastHud <= 0) { lastHud = 0.1; hudQuali(); }
      G.drawMinimap($('#mini'), race);
      if (msgTimer > 0) { msgTimer -= dt; if (msgTimer <= 0) msg(''); }
      return;
    }
    if (race.state === 'countdown') {
      if (race.lights !== lastLights) { lastLights = race.lights; $$('#lights i').forEach((l, k) => l.classList.toggle('lit', k < race.lights)); if (race.lights > 0) AU.beep(440, 0.12); }
    }
    lastHud -= dt;
    if (lastHud <= 0) {
      lastHud = 0.1;
      $('#hPos').innerHTML = `P${p.pos}<small>/${n}</small>`;
      const lap = G.clamp(p.lapsDone + 1, 1, race.laps);
      $('#hLap').innerHTML = `V ${p.finished ? race.laps : lap}<small>/${race.laps}</small>`;
      const lt = race.state === 'countdown' ? 0 : race.t - p.lapStart;
      $('#hTime').textContent = p.finished ? 'Final' : G.fmtTime(lt) + (p.bestLap ? '  ·  mejor ' + G.fmtTime(p.bestLap) : '');
      // Torre de posiciones: líder + los de alrededor
      const ord = race.order, idx = ord.indexOf(p), show = new Set([0]);
      for (let k = idx - 2; k <= idx + 2; k++) if (k >= 0 && k < n) show.add(k);
      let rows = '', prev = -1;
      [...show].sort((a, b) => a - b).forEach(k => {
        const c = ord[k];
        if (prev >= 0 && k - prev > 1) rows += '<div><b></b><span class="tiny">···</span></div>';
        prev = k;
        let gap = '';
        if (k === 0) gap = c.finished ? 'Meta' : 'Líder';
        else if (c.pit) gap = '<span class="pit">BOX</span>';
        else { const dp = race.progress(ord[0]) - race.progress(c); gap = !ord[0].finished && dp > race.T.L ? '+' + Math.floor(dp / race.T.L) + ' V' : (c.gapRef != null ? '+' + c.gapRef.toFixed(1) : ''); }
        rows += `<div class="${c.human ? 'me' : ''}"><b>${k + 1}</b><i class="chip" style="background:${c.color}"></i><span>${esc(c.code)}</span><em>${gap}</em></div>`;
      });
      $('#hBoard').innerHTML = rows;
      const t = $('#hTyre'), comp = G.COMPOUNDS[p.tyre.c];
      t.textContent = comp.short; t.style.borderColor = comp.color;
      const life = Math.max(0, 1 - p.tyre.w), pct = Math.round(life * 100);
      $('#hWearT').textContent = pct + '%';
      const wb = $('#hWear'); wb.style.width = pct + '%'; wb.style.background = life > 0.5 ? 'var(--grn)' : life > 0.25 ? 'var(--yel)' : 'var(--red)';
      $('#hWearT').style.color = life > 0.25 ? '' : (Math.floor(race.t * 3) % 2 ? 'var(--red)' : '');
      updBox();
    }
    G.drawMinimap($('#mini'), race);
    if (msgTimer > 0) { msgTimer -= dt; if (msgTimer <= 0) msg(''); }
  }

  function handleEvents() {
    const p = race.player;
    for (const e of race.events) {
      if (race.quali) {
        if (e.t === 'go') msg('¡Vamos!<small>Lanza la vuelta: el tiempo empieza en la meta</small>', 2);
        else if (e.t === 'sector') qualiSplit(e.k, e.time);
        else if (e.t === 'lap') {
          const q = qualiOrder(), pos = q.findIndex(x => x.d.human) + 1;
          const dl = qRef ? ` · <span class="${e.time < qRef.t ? 'g' : 'r'}">${fmtD(e.time - qRef.t)}</span> ${qRefName()}` : '';
          msg(`Vuelta ${e.lap}: ${G.fmtTime(e.time)}<small>${p.bestLap === e.time ? 'Tu mejor vuelta · ' : ''}provisional P${pos}${dl}</small>`, 2.6);
          qRef = qualiRef();
        }
        else if (e.t === 'cpMiss') msg('¡Curva cortada!<small>El tiempo de esta vuelta no valdrá</small>', 2.4);
        else if (e.t === 'lapVoid') msg('Vuelta anulada<small>Has cortado una curva</small>', 2.4);
        else if (e.t === 'finish') { msg(`Clasificación terminada<small>Mejor vuelta ${G.fmtTime(p.bestLap)}</small>`, 3); finishT = 2.6; }
        continue;
      }
      if (e.t === 'go') { $$('#lights i').forEach(l => l.classList.remove('lit')); msg('¡YA!', 1); AU.beep(880, 0.35); setTimeout(() => $('#lights').classList.remove('on'), 600); }
      else if (e.t === 'lap') {
        const best = race.bestLap && race.bestLap.car === p && Math.abs(race.bestLap.t - e.time) < 1e-6;
        if (e.lap === race.laps - 1) msg(`¡Última vuelta!<small>${G.fmtTime(e.time)}${best ? ' · vuelta rápida' : ''}</small>`, 2.2);
        else if (e.lap < race.laps) msg(`Vuelta ${e.lap + 1}<small>${G.fmtTime(e.time)}${best ? ' · vuelta rápida de la carrera' : ''}</small>`, 1.8);
      }
      else if (e.t === 'pitin') msg('Entrando en boxes<small>Límite de velocidad</small>', 2);
      else if (e.t === 'boxLap') msg(`Box esta vuelta<small>Entra por el carril de boxes · ${G.COMPOUNDS[e.comp].name}</small>`, 2.4);
      else if (e.t === 'cpMiss') msg('¡Te has saltado una curva!<small>Esta vuelta no contará</small>', 2.4);
      else if (e.t === 'lapVoid') msg('Vuelta no válida<small>Te saltaste una curva: tienes que dar otra vuelta</small>', 2.6);
      else if (e.t === 'pitdone') msg(`Neumático ${G.COMPOUNDS[e.comp].name}<small>¡Sal a por ellos!</small>`, 1.6);
      else if (e.t === 'finish') { msg(`¡Bandera a cuadros!<small>Terminas ${e.pos}º</small>`, 3.5); finishT = 3.2; }
      else if (e.t === 'bump') RD.shake = Math.min(7, e.j / 25);
      else if (e.t === 'sector' && !(e.lap === 0 && e.k === 0) && p.pos > 1) {
        const ahead = race.order[p.pos - 2], ta = ahead && ahead.secAt[e.key];
        if (ta != null) raceSplit(e.k, ahead, race.t - ta);
      }
      else if (e.t === 'sectorBehind' && !(e.key === 0)) raceSplit(e.k, e.car, -e.gap);
    }
    race.events.length = 0;
  }

  // ---------- Resultados ----------
  function showQualiResults() {
    const q = qualiOrder();
    raceCfg.grid = q.map(x => x.d.did);
    endRaceUI(); mode = 'results';
    const pos = q.findIndex(x => x.d.human) + 1, pole = q[0].t;
    $('#resTitle').textContent = `${gpTitle(raceCfg.gp)} · Clasificación · sales ${pos}º`;
    $('#resTable').innerHTML = `<thead><tr><th>Pos</th><th>Piloto</th><th class="n">Mejor vuelta</th><th class="n">Diferencia</th></tr></thead><tbody>` +
      q.map((x, k) => `<tr class="${x.d.human ? 'me' : ''}"><td>${k + 1}</td><td>${nameCell(x.d)}</td><td class="n">${G.fmtTime(x.t)}</td><td class="n">${k === 0 ? 'Pole' : x.t ? '+' + (x.t - pole).toFixed(3) : 'sin tiempo'}</td></tr>`).join('') + '</tbody>';
    $('#resBtns').innerHTML = '<button class="btn pri" id="rRace">Ir a la carrera</button><button class="btn" id="rQAgain">Repetir clasificación</button>';
    show('sResults');
    $('#rRace').onclick = () => showPre(raceCfg);
    $('#rQAgain').onclick = () => { raceCfg.grid = null; startQuali(raceCfg); };
  }
  function showResults() {
    if (race.quali) { showQualiResults(); return; }
    race.fastForward(400);
    const res = race.results();
    endRaceUI(); mode = 'results';
    const s = raceCfg.season ? S.get('d2d.season') : null;
    if (s) {
      res.forEach(r => s.standings[r.did] = (s.standings[r.did] || 0) + r.points);
      s.history.push(res.map(r => ({ did: r.did, pos: r.pos, points: r.points })));
      s.idx++; S.set('d2d.season', s);
    }
    const winner = res[0], me = res.find(r => r.human);
    $('#resTitle').textContent = `${gpTitle(raceCfg.gp)} · ${me ? 'terminas ' + me.pos + 'º' : 'resultado'}`;
    const lead = winner.time;
    $('#resTable').innerHTML = `<thead><tr><th>Pos</th><th>Piloto</th><th class="n">Tiempo</th><th class="n">Mejor vuelta</th><th>Neumáticos</th>${s ? '<th class="n">Puntos</th>' : ''}</tr></thead><tbody>` +
      res.map((r, k) => `<tr class="${r.human ? 'me' : ''}"><td>${r.pos}</td><td>${nameCell(r)}</td><td class="n">${k === 0 ? G.fmtTime(r.time) : r.time != null && r.laps >= winner.laps ? '+' + (r.time - lead).toFixed(3) : '+' + Math.max(1, winner.laps - r.laps) + ' V'}</td><td class="n">${G.fmtTime(r.best)}${r.fastest ? ' ★' : ''}</td><td>${r.stints.map(c => G.COMPOUNDS[c].short).join(' › ')}</td>${s ? `<td class="n">${r.points || ''}</td>` : ''}</tr>`).join('') + '</tbody>';
    const btns = $('#resBtns');
    if (s) btns.innerHTML = `<button class="btn pri" id="rHub">${s.idx >= s.races.length ? 'Ver campeón' : 'Ver campeonato'}</button>`;
    else btns.innerHTML = '<button class="btn pri" id="rAgain">Repetir carrera</button><button class="btn" id="rMenu">Menú</button>';
    show('sResults');
    if (s) $('#rHub').onclick = showHub; else { $('#rAgain').onclick = () => { raceCfg.seed++; raceCfg.env = G.makeEnv(raceCfg.gp, raceCfg.seed); raceCfg.grid = null; raceCfg.strat = null; raceCfg.qAI = null; showPre(raceCfg); }; $('#rMenu').onclick = () => go('menu'); }
  }

  // ---------- Temporada ----------
  function buildSeasonSetup() {
    const rr = $('#sRaces'), lr = $('#sLaps');
    rr.oninput = () => $('#sRacesV').textContent = rr.value; rr.oninput();
    lr.value = settings.laps; lr.oninput = () => $('#sLapsV').textContent = lr.value; lr.oninput();
    let pool = 'base'; seg('sPool', pool, v => pool = v);
    seg('sQuali', settings.quali, v => { settings.quali = v; saveSettings(); });
    seg('sCars', settings.cars, v => { settings.cars = v; saveSettings(); });
    seg('sDiff', settings.diff, v => { settings.diff = v; saveSettings(); });
    swatches('sColor');
    $('#sStart').onclick = () => {
      const n = +rr.value, seed = (Date.now() & 0xfffff) + 7, rnd = G.rng(seed);
      // Calendario: países oficiales en orden de temporada (+ propios si se eligen).
      let cal = G.shuffle(G.GPS.map(g => g.id), rnd).slice(0, n);
      cal.sort((a, b) => G.GPS.findIndex(g => g.id === a) - G.GPS.findIndex(g => g.id === b));
      let races = cal.map(id => ({ id }));
      if (pool === 'all') {
        const mine = G.shuffle(customTracks(), rnd).slice(0, Math.min(customTracks().length, Math.ceil(n / 3)));
        mine.forEach((t, k) => races[Math.floor((k + 1) * n / (mine.length + 1))] = { custom: t });
      }
      const drivers = G.makeDrivers(+settings.cars, settings.color, settings.diff, seed, meInfo());
      const s = { v: 1, races, laps: +lr.value, cars: +settings.cars, diff: settings.diff, drivers, idx: 0, standings: {}, history: [], seed, quali: settings.quali === '1' };
      S.set('d2d.season', s); showHub();
    };
  }
  const seasonGP = r => r.custom ? customGP(r.custom) : G.GP_BY_ID[r.id];
  function showHub() {
    const s = S.get('d2d.season'); if (!s) { go('season'); return; }
    const done = s.idx >= s.races.length;
    const byDid = {}; s.drivers.forEach(d => byDid[d.did] = d);
    const table = s.drivers.slice().sort((a, b) => (s.standings[b.did] || 0) - (s.standings[a.did] || 0));
    const wins = did => s.history.filter(h => h.find(r => r.did === did && r.pos === 1)).length;
    $('#hubTitle').textContent = done ? 'Temporada terminada' : `Temporada · GP ${s.idx + 1} de ${s.races.length}`;
    $('#hubTable').innerHTML = `<thead><tr><th>Pos</th><th>Piloto</th><th class="n">Victorias</th><th class="n">Puntos</th></tr></thead><tbody>` +
      table.map((d, k) => `<tr class="${d.human ? 'me' : ''}"><td>${k + 1}</td><td>${nameCell(d)}</td><td class="n">${wins(d.did)}</td><td class="n">${s.standings[d.did] || 0}</td></tr>`).join('') + '</tbody>';
    $('#hubCal').innerHTML = s.races.map((r, k) => {
      const gp = seasonGP(r), h = s.history[k], me = h && h.find(x => x.did === 'me'), win = h && byDid[h[0].did];
      return `<div class="${k < s.idx ? 'done' : k === s.idx ? 'next' : ''}"><b class="cond" style="width:22px">${k + 1}</b><img class="flag" src="${G.flagURL(gp.id)}" alt=""><span>${esc(gpTitle(gp))}</span><small class="note">${h ? 'Tú ' + me.pos + 'º · gana ' + esc(win.name) : k === s.idx ? 'Siguiente' : ''}</small></div>`;
    }).join('');
    const nx = $('#hubNext');
    if (done) {
      const champ = table[0];
      nx.innerHTML = `<div class="gphead"><div><div class="note">Campeón del mundo</div><h2>${esc(champ.name)}</h2><div class="note">${s.standings[champ.did] || 0} puntos · tú terminas ${table.findIndex(d => d.human) + 1}º</div></div></div><div class="row"><button class="btn pri" id="hubNew">Nueva temporada</button></div>`;
      $('#hubNew').onclick = () => { S.del('d2d.season'); buildSeasonSetup(); show('sSeason'); };
    } else {
      const gp = seasonGP(s.races[s.idx]);
      nx.innerHTML = `<div class="gphead"><img class="flag" src="${G.flagURL(gp.id)}" alt=""><div><div class="note">Próxima carrera</div><h2>${esc(gpTitle(gp))}</h2></div></div><div class="row"><button class="btn pri" id="hubGo">Ir al Gran Premio</button></div>`;
      $('#hubGo').onclick = () => {
        const seed = s.seed + s.idx * 101;
        const me = s.drivers.find(d => d.human);
        if (settings.name.trim()) { me.name = settings.name.trim(); me.code = G.cleanCode(settings.code).length === 3 ? G.cleanCode(settings.code) : G.initials(me.name); S.set('d2d.season', s); }
        showPre({ gp, laps: s.laps, cars: s.cars, diff: s.diff, color: me.color, seed, env: G.makeEnv(gp, seed), season: true, round: s.idx, total: s.races.length,
          quali: s.quali !== false, drivers: s.drivers.map(withCode) });
      };
    }
    $('#hubQuit').onclick = e => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Pulsa otra vez para borrarla'; return; } S.del('d2d.season'); go('menu'); };
    $('#hubQuit').textContent = 'Abandonar temporada'; delete $('#hubQuit').dataset.sure;
    show('sHub'); mode = 'menu';
  }

  // ---------- Editor ----------
  const ED = new G.Editor($('#sEditor'), { onChange() { } });
  function layoutEditor() { const bar = $('#sEditor .edbar'), h = bar.getBoundingClientRect().height; ED.cv.style.top = h + 'px'; ED.cv.style.height = (innerHeight - h) + 'px'; ED.resize(); if (!ED.poly) ED.clear(); }
  $('#edClear').onclick = () => ED.clear();
  $('#edRev').onclick = () => ED.reverse();
  seg('edDetail', 'mid', v => ED.setDetail(v));
  seg('edLen', '8500', v => { ED.len = +v; ED.rebuild(); });
  $('#svTheme').innerHTML = G.GPS.map(g => `<option value="${g.id}">${esc(g.country)}</option>`).join('');
  $('#edSave').onclick = () => {
    if (!ED.T || !ED.T.valid.ok) { ED.setStatus(ED.poly ? 'Corrige el trazado antes de guardar.' : 'Primero dibuja un circuito.', 'warn'); return; }
    $('#svName').value = ''; $('#svTheme').value = ED.theme; $('#saveDlg').classList.add('on');
  };
  $('#svTheme').onchange = () => { ED.theme = $('#svTheme').value; ED.draw(); };
  const doSave = () => {
    const name = ($('#svName').value || '').trim() || 'Mi circuito ' + (customTracks().length + 1);
    const t = { cid: 'c' + Date.now().toString(36), name, theme: $('#svTheme').value, pts: ED.export(), len: ED.len };
    S.set('d2d.tracks', customTracks().concat([t])); $('#saveDlg').classList.remove('on');
    ED.setStatus(`Guardado «${name}». Lo encontrarás en Carrera rápida.`, 'ok');
    return t;
  };
  $('#svOk').onclick = doSave;
  $('#svPlay').onclick = () => { const t = doSave(); quickSel = t.cid; go('quick'); };
  $('#svCancel').onclick = () => $('#saveDlg').classList.remove('on');

  // ---------- Ajustes ----------
  seg('setCam', settings.cam, v => { settings.cam = v; saveSettings(); });
  {
    const nm = $('#setName'), cd = $('#setCode');
    nm.value = settings.name; cd.value = settings.code;
    const ph = () => cd.placeholder = nm.value.trim() ? G.initials(nm.value.trim()) : 'TÚ';
    ph();
    nm.oninput = () => { settings.name = nm.value; ph(); saveSettings(); };
    cd.oninput = () => { settings.code = G.cleanCode(cd.value); saveSettings(); };
    cd.onblur = () => { cd.value = settings.code; };
    const showTilt = () => $('#tiltOpts').style.display = settings.steer === 'tilt' ? '' : 'none';
    seg('setSteer', settings.steer, v => { settings.steer = v; saveSettings(); showTilt(); if (v === 'tilt') askTilt(); });
    seg('setSens', settings.tiltSens, v => { settings.tiltSens = v; saveSettings(); });
    seg('setInv', settings.tiltInv, v => { settings.tiltInv = v; saveSettings(); });
    showTilt();
  }
  seg('setZoom', settings.zoom, v => { settings.zoom = v; saveSettings(); });
  seg('setAuto', settings.auto, v => { settings.auto = v; saveSettings(); });
  seg('setSound', settings.sound, v => { settings.sound = v; saveSettings(); if (v === '1') AU.init(); });
  if (!S.ok) $('#storeNote').textContent = 'Aviso: este navegador no permite guardar datos. Los circuitos propios y la temporada se perderán al cerrar la página.';

  // ---------- Carrera de fondo en el menú ----------
  function ensureAttract() {
    if (attract) { if (RD.race !== attract) RD.setRace(attract); return; }
    const gp = G.GPS[Math.floor(Math.random() * G.GPS.length)], seed = (Date.now() & 0xffff) + 1;
    const drivers = G.makeDrivers(10, '#e5302a', 'hard', seed); drivers[0].human = false; drivers[0].name = G.AI_NAMES[11]; drivers[0].code = G.initials(G.AI_NAMES[11]);
    attract = new G.Race({ gp, env: Object.assign(G.makeEnv(gp, seed), { night: !!gp.night }), laps: 60, drivers, seed });
    attract.cd = 0.01; attractCam = { k: 0, t: 0 };
    RD.setRace(attract);
    $('#attractInfo').textContent = G.gpName(gp) + ' · en directo';
  }

  // ---------- Bucle ----------
  let last = performance.now(), acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    RD.resize();
    if (mode === 'race' && race) {
      acc += dt; let n = 0;
      const inp = input();
      while (acc >= STEP && n < 14) { race.step(STEP, inp); acc -= STEP; n++; }
      if (acc > STEP * 14) acc = 0;
      handleEvents();
      RD.effects(dt); RD.updateCam(race.player, dt, settings.cam === 'rotate', +settings.zoom); RD.draw(dt);
      hud(dt); AU.update(race.player);
      if (race.player.finished && !race._finSeen) { race._finSeen = true; if (finishT <= 0) finishT = 3.2; }
      if (finishT > 0) { finishT -= dt; if (finishT <= 0) showResults(); }
    } else if (mode === 'menu' && curScreen === 'sMenu' && attract) {
      acc += dt; let n = 0;
      while (acc >= STEP && n < 14) { attract.step(STEP, null); acc -= STEP; n++; }
      if (acc > STEP * 14) acc = 0;
      attract.events.length = 0;
      attractCam.t -= dt;
      if (attractCam.t <= 0) { attractCam.t = 9; attractCam.k = Math.floor(Math.random() * 4); }
      const target = attract.order[attractCam.k] || attract.cars[0];
      RD.effects(dt); RD.updateCam(target, dt, false, 1.1); RD.draw(dt);
    } else if (mode === 'paused' && race) { RD.draw(0); }
  }

  // Arranque
  go('menu');
  requestAnimationFrame(frame);
  addEventListener('resize', () => { if (curScreen === 'sEditor') layoutEditor(); });
  // Depuración: ?race=ESP abre una carrera directamente.
  const q = new URLSearchParams(location.search);
  if (q.get('race')) { const gp = G.GP_BY_ID[q.get('race')] || G.GPS[0], seed = 5; const env = G.makeEnv(gp, seed); if (q.get('rain')) { env.rain = true; env.grip = 0.8; } if (q.get('night')) env.night = true; startRace({ gp, laps: +(q.get('laps') || 5), cars: 12, diff: 'normal', color: settings.color, seed, env, season: false }); if (q.get('cam')) settings.cam = q.get('cam'); if (q.get('auto')) { race.player.human = false; } if (q.get('t')) { const tt = +q.get('t'); for (let k = 0; k < tt * 120; k++) { race.step(STEP, { steer: 0, thr: 0, brk: 0 }); if (k % 2) RD.effects(STEP * 2); } race.events.length = 0; RD.cam.init = false; $('#lights').classList.remove('on'); } if (q.get('box')) race.player.pitReq = 'H'; if (q.get('quali')) { const cfg = raceCfg; cfg.drivers = G.makeDrivers(12, settings.color, 'normal', seed, meInfo()); startQuali(cfg); } if (q.get('res')) { race.player.human = false; race.fastForward(2000); race.player.human = true; showResults(); } }
  if (q.get('screen')) { const sc = q.get('screen'); if (sc === 'quick') go('quick'); else if (sc === 'season') { buildSeasonSetup(); show('sSeason'); } else if (sc === 'editor') go('editor'); else if (sc === 'pre') { const gp = G.GP_BY_ID.BEL; showPre({ gp, laps: 12, cars: 12, diff: 'normal', color: settings.color, seed: 3, env: G.makeEnv(gp, 3), season: false }); } else if (sc === 'settings') go('settings'); else if (sc === 'hub') { buildSeasonSetup(); $('#sStart').click(); } }
  if (q.get('demo')) setTimeout(() => {
    // Trazo de prueba "a mano": una forma irregular con ruido.
    const w = ED.w, h = ED.h, pts = [], rnd = G.rng(9);
    for (let k = 0; k <= 220; k++) {
      const a = k / 220 * G.TAU, r = 0.36 + 0.08 * Math.sin(a * 3) + 0.05 * Math.cos(a * 2);
      pts.push({ x: w / 2 + Math.cos(a) * r * w * 0.95 + (rnd() - 0.5) * 6, y: h / 2 + Math.sin(a) * r * h * 0.95 + (rnd() - 0.5) * 6 });
    }
    ED.raw = pts; ED.poly = G.simplifyStroke(pts, 'mid'); ED.rebuild();
  }, 100);
  G.app = { go, startRace, input, tilt, settings, get race() { return race; }, get cfg() { return raceCfg; }, RD, ED };
})();
