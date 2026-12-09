// Prueba de flujos reales en Chrome (protocolo DevTools): menús, carrera, temporada, editor.
// Uso: node test/flow-test.js
const { spawn } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs');
const CH = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url = 'file:///' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'd2d-'));
const chrome = spawn(CH, ['--headless=new', '--remote-debugging-port=9333', '--window-size=844,390', '--user-data-dir=' + prof, '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = new Map(), errors = [];
const send = (method, params) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(expr + ' -> ' + JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description)); return r.result.value; };
const waitFor = async (expr, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(150); } throw new Error('Timeout esperando: ' + expr); };
const click = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) throw new Error('no existe ${sel}'); e.click(); return true})()`);
let fails = 0; const check = (ok, msg) => { console.log((ok ? 'OK   ' : 'FALLO ') + msg); if (!ok) fails++; };
const finishPlayer = `(()=>{const r=G.app.race; r.player.human=false; let n=0; while(!r.player.finished && n<400000){ r.step(1/120,{steer:0,thr:0,brk:0}); n++; } r.player.human=true; return r.player.finished})()`;

(async () => {
  let tabs;
  for (let k = 0; k < 50; k++) { try { tabs = await (await fetch('http://127.0.0.1:9333/json')).json(); if (tabs.length) break; } catch (e) { } await sleep(200); }
  const page = tabs.find(t => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { const p = pend.get(d.id); pend.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value || a.description).join(' '));
  };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url });
  await sleep(1500);
  await waitFor('window.G && G.app && document.querySelector("#sMenu.on")');
  check(true, 'menú cargado');
  await ev('localStorage.clear(); true');

  // --- Ajustes: nombre, iniciales e inclinación ---
  await click('[data-go=settings]'); await waitFor('document.querySelector("#sSettings.on")');
  await ev('(()=>{const n=document.querySelector("#setName"); n.value="Nico Prueba"; n.oninput(); const c=document.querySelector("#setCode"); c.value="npr"; c.oninput(); return true})()');
  await click('#setSteer button[data-v=tilt]');
  check(await ev('G.app.settings.steer') === 'tilt' && await ev('G.app.settings.code') === 'NPR', 'ajustes: nombre, iniciales NPR y dirección por inclinación');
  await ev('window.dispatchEvent(Object.assign(new Event("deviceorientation"), {alpha:0, beta:0, gamma:12})); true');
  const st1 = await ev('G.app.input().steer');
  await ev('window.dispatchEvent(Object.assign(new Event("deviceorientation"), {alpha:0, beta:0, gamma:-40})); true');
  const st2 = await ev('G.app.input().steer');
  check(st1 > 0.2 && st1 < 0.9 && st2 === -1, `inclinación -> dirección proporcional (${st1.toFixed(2)}, ${st2})`);
  await click('#sSettings [data-go=menu]');

  // --- Carrera rápida ---
  await click('[data-go=quick]'); await waitFor('document.querySelector("#sQuick.on")');
  await click('#qLaps'); await ev('(()=>{const r=document.querySelector("#qLaps"); r.value=5; r.oninput(); return true})()');
  await click('#qDiff button[data-v=expert]');
  check(await ev('G.app.settings.diff') === 'expert', 'dificultad Experto seleccionable');
  await click('#qNext'); await waitFor('document.querySelector("#sPre.on")');
  check(await ev('G.app.cfg.drivers.filter(d=>!d.human).every(d=>d.skill>=1.04)'), 'Experto: todos los rivales con nivel alto');
  check(await ev('document.querySelector("#preGo").textContent') === 'Ir a la clasificación', 'la previa ofrece clasificación');
  await click('#preGo'); await waitFor('G.app.race && G.app.race.quali');
  check(await ev('G.app.race.cars.length === 1 && Object.keys(G.app.race.qTimes).length === 11'), 'clasificación: solo tú en pista y 11 tiempos de la IA');
  check(await ev('document.querySelector("#hud").classList.contains("tilt")'), 'modo inclinación: freno a la izquierda, gas a la derecha');
  await sleep(1800);
  // Sector en clasificación: cartel con el parcial y la diferencia con la pole.
  await ev('G.app.race.events.push({t:"sector",k:1,time:G.app.race.qSplits.ai0[0]+0.25}); true');
  await waitFor('document.querySelector("#hSplit.on")', 3000);
  const qs = await ev('document.querySelector("#hSplit").textContent');
  check(/S1/.test(qs) && /[+−]0\.\d{3}/.test(qs) && /pole/.test(qs), 'parcial de clasificación con diferencia a la pole: ' + qs);
  await ev(finishPlayer);
  await waitFor('document.querySelector("#sResults.on")', 15000);
  check(await ev('document.querySelector("#resTitle").textContent.includes("Clasificación") && document.querySelectorAll("#resTable tbody tr").length === 12'), 'resultados de clasificación con 12 pilotos');
  check(await ev('[...document.querySelectorAll("#resTable .code")].some(e=>e.textContent==="NPR") && document.querySelector("#resTable").textContent.includes("Nico Prueba")'), 'tabla con iniciales y nombre completo');
  const grid = await ev('G.app.cfg.grid');
  await click('#rRace'); await waitFor('document.querySelector("#sPre.on")');
  // Estrategia: varias opciones, la primera recomendada, con gráfico; se elige una que empiece con duro.
  check(await ev('document.querySelectorAll("#preStrat .strat").length >= 3 && /Recomendada/.test(document.querySelector("#preStrat .strat").textContent)'), 'la previa propone estrategias con una recomendada');
  check(await ev('(()=>{const c=document.querySelector("#preChart"); const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]) n++; return n>500})()'), 'gráfico de ritmo por vuelta dibujado');
  await ev('[...document.querySelectorAll("#preStrat .strat")].find(b=>b.querySelector(".seq i").textContent==="D").click(); true');
  const stop0 = await ev('G.app.cfg.plan[0].laps');
  await click('#preStops button[data-d="1"]');
  check(await ev('G.app.cfg.plan[0].laps') === stop0 + 1, 'se puede mover la parada una vuelta');
  await click('#preGo'); await waitFor('G.app.race && !G.app.race.quali && G.app.race.state==="countdown"');
  check(await ev('G.app.race.player.tyre.c') === 'H' && await ev('G.app.race.player.plan[0].laps') === stop0 + 1, 'sale con la estrategia elegida (duro, parada movida)');
  check(JSON.stringify(await ev('G.app.race.cars.map(c=>c.did)')) === JSON.stringify(grid), 'la parrilla sigue el orden de la clasificación');
  const p0 = await ev('[G.app.race.player.x, G.app.race.player.y]'); await sleep(1500);
  const p1 = await ev('[G.app.race.player.x, G.app.race.player.y, G.app.race.state]');
  check(p1[2] !== 'countdown' || (Math.abs(p1[0] - p0[0]) < 0.01 && Math.abs(p1[1] - p0[1]) < 0.01), 'los coches no se mueven durante el semáforo');
  await sleep(5500);
  check(await ev('G.app.race.state') === 'racing', 'semáforo apagado y carrera en marcha tras 5 s reales');
  // Controles táctiles: el dedo se ajusta al botón más cercano con margen; lejos no pulsa nada.
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const bx = await ev(`[...document.querySelectorAll('.pad div')].filter(d=>d.offsetParent).map(d=>{const r=d.getBoundingClientRect(); return {k:d.dataset.k, x:r.left+r.width/2, y:r.top+r.height/2, r:r.width/2}})`);
  const tb = bx.find(b => b.k === 'b'), tg = bx.find(b => b.k === 'g');
  const onKeys = () => ev(`[...document.querySelectorAll('.pad div.on')].map(d=>d.dataset.k).filter((k,i,a)=>a.indexOf(k)===i).sort().join('')`);
  const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
  await touch('touchStart', [[tb.x + tb.r * 1.6, tb.y - tb.r * 0.6]]);
  const t1 = await onKeys();
  await touch('touchMove', [[400, 160]]);
  const t2 = await onKeys();
  await touch('touchEnd', []);
  await touch('touchStart', [[tb.x - tb.r * 1.2, tb.y], [tg.x, tg.y - tg.r * 1.5]]);
  const t3 = await onKeys();
  await touch('touchEnd', []);
  const t4 = await onKeys();
  check(t1 === 'b' && t2 === '' && t3 === 'bg' && t4 === '', `toques con margen: cerca=${t1} lejos=${t2 || '-'} dos dedos=${t3} soltar=${t4 || '-'}`);
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  // Sector en carrera: diferencia con el coche de delante.
  const rs = await ev(`(()=>{const r=G.app.race,p=r.player; p.human=false; let n=0; while(n<120*25){r.step(1/120,{steer:0,thr:0,brk:0}); n++;} p.human=true;
    const ahead=r.order[p.pos-2]; if(!ahead) return 'líder';
    const keys=Object.keys(p.secAt).map(Number).filter(k=>ahead.secAt[k]!=null&&k>0); const key=Math.max(...keys);
    r.events.length=0; r.events.push({t:'sector',k:key%3,key,lap:Math.floor(key/3)}); return ahead.code})()`);
  await waitFor('document.querySelector("#hSplit.on")', 3000);
  const rtx = await ev('document.querySelector("#hSplit").textContent');
  check(rs === 'líder' || (rtx.includes(rs) && /\+\d+\.\d\d/.test(rtx) && /delante/.test(rtx)), 'parcial de carrera con diferencia al de delante: ' + rtx);
  // Botón BOX: cambia el neumático preparado para la próxima parada
  const nc0 = await ev('G.app.race.player.nextComp');
  await click('#bBox');
  const nc1 = await ev('G.app.race.player.nextComp');
  check(nc0 !== nc1 && await ev('document.querySelector("#bBoxT").textContent') === (nc1 === 'S' ? 'B' : 'D'), `botón BOX cambia el neumático de la próxima parada (${nc0} -> ${nc1})`);
  await ev('G.app.race.player.pitReq = G.app.race.player.nextComp; true');
  // Pausa y continuar
  await click('#bPause'); check(await ev('!!document.querySelector("#sPause.on")'), 'pausa'); await click('#pResume');
  await ev(finishPlayer);
  await waitFor('document.querySelector("#sResults.on")', 15000);
  check(await ev('document.querySelectorAll("#resTable tbody tr").length') === 12, 'resultados con 12 coches');
  check(await ev('G.app.race.player.pits') >= 1, 'el jugador paró en boxes');
  await click('#rMenu'); await sleep(800);
  check(await ev('G.app.RD.race !== G.app.race && G.app.RD.race.laps === 60'), 'el menú vuelve a mostrar la carrera de fondo');

  // --- Temporada ---
  await click('[data-go=season]'); await waitFor('document.querySelector("#sSeason.on")');
  await ev('(()=>{const r=document.querySelector("#sRaces"); r.value=3; r.oninput(); const l=document.querySelector("#sLaps"); l.value=5; l.oninput(); return true})()');
  await click('#sQuali button[data-v="0"]');
  await click('#sStart'); await waitFor('document.querySelector("#sHub.on")');
  await click('#hubGo'); await waitFor('document.querySelector("#sPre.on")');
  await click('#preGo'); await waitFor('G.app.race && G.app.race.state==="countdown"');
  await ev(finishPlayer);
  await waitFor('document.querySelector("#sResults.on")', 15000);
  check(await ev('document.querySelector("#resTable thead").textContent.includes("Puntos")'), 'resultados de temporada con puntos');
  await click('#rHub'); await waitFor('document.querySelector("#sHub.on")');
  const st = await ev('JSON.parse(localStorage.getItem("d2d.season"))');
  const total = Object.values(st.standings).reduce((a, b) => a + b, 0);
  check(st.idx === 1 && total === 101, `campeonato actualizado (GP 2 de 3, puntos repartidos ${total})`);
  await click('#hubGo'); await waitFor('document.querySelector("#sPre.on")');
  await click('#preGo'); await waitFor('G.app.race && G.app.race.state==="countdown"');
  const leader = Object.entries(st.standings).sort((a, b) => b[1] - a[1])[0][0];
  check(await ev('G.app.race.cars[0].did') === leader, 'la parrilla del GP 2 sigue el orden del campeonato');
  await click('#bPause'); await click('#pQuit'); await waitFor('document.querySelector("#sHub.on")');

  // --- Editor ---
  await click('#sHub [data-go=menu]'); await click('[data-go=editor]'); await sleep(300);
  await ev(`(()=>{const E=G.app.ED, w=E.w, h=E.h, pts=[]; for(let k=0;k<=200;k++){const a=k/200*Math.PI*2, r=0.38+0.08*Math.sin(3*a); pts.push({x:w/2+Math.cos(a)*r*w*0.9, y:h/2+Math.sin(a)*r*h*1.1});} E.raw=pts; E.poly=G.simplifyStroke(pts,'mid'); E.rebuild(); return E.T.valid.ok})()`);
  await click('#edSave'); check(await ev('!!document.querySelector("#saveDlg.on")'), 'diálogo de guardar');
  await ev('document.querySelector("#svName").value="Circuito de prueba"; document.querySelector("#svTheme").value="JPN"; true');
  await click('#svPlay'); await waitFor('document.querySelector("#sQuick.on")');
  check(await ev('document.querySelector(".tcard.on b").textContent') === 'Circuito de prueba', 'el circuito guardado aparece seleccionado');
  await click('#qQuali button[data-v="0"]');
  await click('#qNext'); await click('#preGo'); await waitFor('G.app.race && G.app.race.state==="countdown"');
  check(await ev('G.app.race.gp.custom === true && G.app.race.gp.id === "JPN"'), 'carrera en el circuito propio con decorado de Japón');

  // --- Rendimiento con CPU x4 más lenta ---
  await sleep(4500);
  await send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const perf = await ev(`new Promise(res=>{const RD=G.app.RD, o=RD.draw.bind(RD); let tot=0,n=0,mx=0; RD.draw=function(dt){const t=performance.now(); o(dt); const d=performance.now()-t; tot+=d; n++; mx=Math.max(mx,d);}; let f=0; const t0=performance.now(); (function c(){f++; if(performance.now()-t0<3000) requestAnimationFrame(c); else { RD.draw=o; res({fps:f/3, drawAvg:tot/n, drawMax:mx}); }})();})`);
  console.log(`INFO rendimiento (CPU x4, sin GPU): ${perf.fps.toFixed(0)} fps, dibujo medio ${perf.drawAvg.toFixed(1)} ms, máximo ${perf.drawMax.toFixed(1)} ms`);
  await send('Emulation.setCPUThrottlingRate', { rate: 1 });

  check(errors.length === 0, 'sin errores de JavaScript' + (errors.length ? ': ' + errors.join(' | ') : ''));
  ws.close(); chrome.kill();
  console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('ERROR', e.message, errors); chrome.kill(); process.exit(1); });
