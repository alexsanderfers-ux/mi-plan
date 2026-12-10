/* Sección YOGA FACIAL: sesión del día, temporizador, videos y racha */
(function () {
  const { $, h, hoy, fmt, parse, sumarDias, lunesDe, fechaCorta } = App;
  const Y = () => window.DATA.yoga; // Lunes..Sábado
  const idxDe = f => { const dow = (parse(f).getDay() + 6) % 7; return dow < 6 ? dow : null; }; // domingo = descanso
  let dia = null;
  let timer = { n: null, restante: 0, total: 0, id: null };
  let wake = null;

  const log = () => Store.get('yoga', {});
  const deFecha = f => log()[f] || { hechos: [] };
  function guardar(f, val) { const all = log(); all[f] = val; Store.set('yoga', all); }
  const completo = (f) => { const i = idxDe(f); if (i == null) return false; const r = log()[f]; return !!r && r.hechos.length >= Y()[i].ejercicios.length; };

  function racha() {
    let f = completo(hoy()) ? hoy() : sumarDias(hoy(), -1), n = 0;
    for (let k = 0; k < 400; k++) {
      if (idxDe(f) == null) { f = sumarDias(f, -1); continue; } // el domingo no rompe la racha
      if (!completo(f)) break;
      n++; f = sumarDias(f, -1);
    }
    return n;
  }
  function semana() {
    const ini = lunesDe(hoy());
    let n = 0; for (let i = 0; i < 6; i++) if (completo(sumarDias(ini, i))) n++;
    return n;
  }

  App.registrar('yoga', main => {
    const hoyIdx = idxDe(hoy());
    if (dia == null) dia = hoyIdx == null ? 0 : hoyIdx;
    const s = Y()[dia];
    const f = hoy();
    const reg = dia === hoyIdx ? deFecha(f) : { hechos: [] };
    const esSesionHoy = dia === hoyIdx;
    const sem = semana(), ra = racha();

    main.innerHTML = `
      <div class="card"><div class="stat-grid">
        <div class="stat"><div class="label">Racha</div><div class="value num">${ra}<small> días</small></div></div>
        <div class="stat"><div class="label">Esta semana</div><div class="value num">${sem}<small>/6</small></div>
          <div class="bar" style="margin-top:6px"><div class="fill" style="width:${sem / 6 * 100}%;background:var(--ok)"></div></div></div>
      </div>${hoyIdx == null ? '<div class="kind-note">Hoy domingo es descanso. Puedes revisar cualquier sesión.</div>' : ''}</div>

      <div class="cats" style="margin-bottom:8px">${Y().map((x, i) => `<button class="chip ${i === dia ? 'on' : ''}" data-d="${i}">${x.dia.slice(0, 3)}${i === hoyIdx ? ' •' : ''}</button>`).join('')}</div>

      <div class="card"><div class="small muted">${h(s.dia)}${esSesionHoy ? ' · sesión de hoy' : ''}</div>
        <div style="font-size:21px;font-weight:750">${h(s.zona)}</div>
        <div class="small muted">${s.ejercicios.length} ejercicios · ${s.min_total} min aprox.</div>
        ${esSesionHoy ? `<div class="bar" style="margin-top:10px"><div class="fill" style="width:${reg.hechos.length / s.ejercicios.length * 100}%;background:var(--ok)"></div></div>` : '<p class="small muted" style="margin:8px 0 0">Vista de consulta. Los checks cuentan solo en la sesión de hoy.</p>'}
      </div>

      ${s.ejercicios.map(e => {
        const hecho = reg.hechos.includes(e.n);
        const activo = timer.n === e.n && timer.dia === dia;
        return `<section class="card" style="${hecho ? 'outline:2px solid var(--ok);outline-offset:-2px' : ''}">
          <div class="row" style="align-items:flex-start">
            ${esSesionHoy ? `<button class="check ${hecho ? 'on' : ''}" data-hecho="${e.n}" aria-label="Marcar hecho">${hecho ? '✓' : ''}</button>` : `<span class="check" style="display:grid;place-items:center;font-weight:700">${e.n}</span>`}
            <div class="grow"><div style="font-weight:700">Ejercicio ${e.n} · ${e.min} min</div>
              <div class="small" style="margin-top:4px">${h(e.texto.charAt(0).toUpperCase() + e.texto.slice(1))}</div></div>
          </div>
          <div class="row" style="margin-top:12px">
            <button class="btn ${activo ? '' : 'ghost'} small grow" data-timer="${e.n}"><span id="t-${e.n}" class="num">${activo ? mmss(timer.restante) : '▶ ' + mmss(e.min * 60)}</span></button>
            ${e.videos.map((v, k) => `<a class="btn ghost small" style="display:grid;place-items:center;text-decoration:none" href="${h(v)}" target="_blank" rel="noopener">Video${e.videos.length > 1 ? ' ' + (k + 1) : ''}</a>`).join('')}
          </div></section>`;
      }).join('')}
      ${s.videos_extra.length ? `<div class="card"><h2>Más videos del día</h2>${s.videos_extra.map((v, k) => `<a class="btn ghost small block" style="display:grid;place-items:center;text-decoration:none;margin-bottom:6px" href="${h(v)}" target="_blank" rel="noopener">Video extra ${k + 1}</a>`).join('')}</div>` : ''}
      <p class="small muted" style="margin:0 4px 14px">Frente a un espejo, con manos y rostro limpios, sin arrugar zonas que no estés trabajando. Los videos necesitan internet.</p>`;

    main.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { dia = +b.dataset.d; App.ir('yoga'); });
    main.querySelectorAll('[data-hecho]').forEach(b => b.onclick = () => marcar(+b.dataset.hecho));
    main.querySelectorAll('[data-timer]').forEach(b => b.onclick = () => alternarTimer(+b.dataset.timer));
  });

  function marcar(n) {
    const f = hoy(), reg = deFecha(f), s = Y()[idxDe(f)];
    const antes = completo(f);
    reg.hechos = reg.hechos.includes(n) ? reg.hechos.filter(x => x !== n) : reg.hechos.concat(n);
    guardar(f, reg);
    if (!antes && completo(f)) App.toast(`Sesión de ${s.zona.toLowerCase()} completa`);
    refrescar();
  }

  const refrescar = () => { if (Store.get('ultimaSeccion') === 'yoga') App.ir('yoga'); };
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function alternarTimer(n) {
    const e = Y()[dia].ejercicios.find(x => x.n === n);
    if (timer.n === n && timer.dia === dia) { // pausar / reanudar
      if (timer.id) { clearInterval(timer.id); timer.id = null; soltarPantalla(); pintarTimer(); }
      else arrancar();
      return;
    }
    if (timer.id) clearInterval(timer.id);
    timer = { n, dia, restante: e.min * 60, total: e.min * 60, id: null };
    App.ir('yoga'); arrancar();
  }
  function arrancar() {
    mantenerPantalla();
    timer.id = setInterval(() => {
      timer.restante--;
      pintarTimer();
      if (timer.restante <= 0) {
        clearInterval(timer.id); timer.id = null; soltarPantalla();
        aviso();
        const n = timer.n, d = timer.dia;
        timer = { n: null };
        if (d === idxDe(hoy()) && !deFecha(hoy()).hechos.includes(n)) marcar(n); else refrescar();
      }
    }, 1000);
    pintarTimer();
  }
  function pintarTimer() {
    const el = document.getElementById('t-' + timer.n);
    if (el) el.textContent = (timer.id ? '❚❚ ' : '▶ ') + mmss(Math.max(0, timer.restante));
  }
  function aviso() {
    try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) {}
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, .35].forEach(t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(.2, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + t + .3); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .3); });
    } catch (e) {}
  }
  async function mantenerPantalla() { try { wake = await navigator.wakeLock.request('screen'); } catch (e) {} }
  function soltarPantalla() { try { wake && wake.release(); } catch (e) {} wake = null; }

  App.yogaCompleto = completo;
  App.yogaFilas = () => {
    const all = log(), filas = [['Fecha', 'Zona', 'Ejercicios hechos', 'Total', 'Completa']];
    Object.keys(all).sort().forEach(f => { const i = idxDe(f); if (i == null) return; const s = Y()[i]; filas.push([f, s.zona, all[f].hechos.length, s.ejercicios.length, completo(f) ? 'sí' : 'no']); });
    return filas;
  };
})();
