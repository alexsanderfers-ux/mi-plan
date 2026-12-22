/* Sección REVISIÓN: check-in semanal + resumen listo para enviar a Claude */
(function () {
  const { $, h, hoy, fmt, sumarDias, lunesDe, fechaCorta, totalDia, parse } = App;
  const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const ESCALAS = [
    ['energia', 'Energía', 'Muy baja', 'Muy alta'],
    ['sueno', 'Sueño', 'Muy malo', 'Muy bueno'],
    ['hambre', 'Hambre', 'Poca', 'Mucha'],
    ['estres', 'Estrés', 'Bajo', 'Alto'],
    ['recuperacion', 'Recuperación muscular', 'Muy cargado', 'Fresco'],
  ];
  const ZONAS = ['Ninguna', 'Lumbar', 'Rodilla', 'Hombro', 'Codo', 'Cadera', 'Otra'];
  let semana = 'esta';

  const checkins = () => Store.get('checkins', {});
  const inicioSemana = () => semana === 'esta' ? lunesDe(hoy()) : sumarDias(lunesDe(hoy()), -7);

  App.registrar('revision', main => {
    const ini = inicioSemana();
    const ck = checkins()[ini] || { energia: 3, sueno: 3, hambre: 3, estres: 3, recuperacion: 3, adherencia: 80, zonas: ['Ninguna'] };
    main.innerHTML = `
      <div class="seg" style="margin-bottom:12px">${[['esta', 'Esta semana'], ['pasada', 'Semana pasada']].map(([k, l]) => `<button data-s="${k}" class="${k === semana ? 'on' : ''}">${l}</button>`).join('')}</div>
      <p class="small muted" style="margin:0 4px 12px">Del ${fechaCorta(ini)} al ${fechaCorta(sumarDias(ini, 6))}. Llena el check-in y copia el resumen para enviármelo en el chat; así revisamos juntos tu progreso.</p>

      <form class="card" id="f-ck"><h2>Check-in de la semana</h2>
        ${ESCALAS.map(([k, l, a, b]) => `<div class="escala">
          <div class="row between"><span>${l}</span><b class="num" id="v-${k}">${ck[k]}/5</b></div>
          <input type="range" min="1" max="5" name="${k}" value="${ck[k]}" aria-label="${l}">
          <div class="row between small muted"><span>${a}</span><span>${b}</span></div></div>`).join('')}
        <div class="escala"><div class="row between"><span>Cumplimiento de la dieta</span><b class="num" id="v-adherencia">${ck.adherencia}%</b></div>
          <input type="range" min="0" max="100" step="10" name="adherencia" value="${ck.adherencia}" aria-label="Cumplimiento de la dieta"></div>
        <div class="field"><span class="small muted">Molestias o dolor</span>
          <div class="chips-wrap" style="margin-top:6px">${ZONAS.map(z => `<button type="button" class="chip ${ck.zonas.includes(z) ? 'on' : ''}" data-z="${z}">${z}</button>`).join('')}</div></div>
        <label class="field"><span>Detalle de la molestia (opcional)</span><input type="text" name="detalle" value="${h(ck.detalle || '')}" placeholder="Ej.: leve en lumbar después de hiperextensión"></label>
        <label class="field"><span>¿Qué fue lo más difícil esta semana?</span><textarea name="dificil" placeholder="Ej.: cenas fuera de casa, poco sueño…">${h(ck.dificil || '')}</textarea></label>
        <label class="field"><span>¿Qué quieres preguntarme o cambiar?</span><textarea name="pregunta" placeholder="Ej.: ¿subo peso en hip thrust? ¿cambio algún ejercicio?">${h(ck.pregunta || '')}</textarea></label>
        <button class="btn block">Guardar check-in</button>
      </form>

      <div class="card"><h2>Resumen para Claude</h2>
        <textarea id="resumen" class="resumen" readonly>${h(resumen(ini))}</textarea>
        <div class="row" style="margin-top:10px">
          <button class="btn grow" id="copiar">Copiar resumen</button>
          ${navigator.share ? '<button class="btn ghost" id="compartir">Compartir</button>' : ''}
        </div>
        <p class="small muted" style="margin:10px 2px 0">Pégalo en tu conversación conmigo. Incluye peso, comida, entrenos, yoga y tu check-in.</p>
      </div>
      ${historial()}`;

    main.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { semana = b.dataset.s; App.ir('revision'); });
    const f = $('#f-ck', main);
    f.querySelectorAll('input[type=range]').forEach(r => r.oninput = () => { $('#v-' + r.name, main).textContent = r.value + (r.name === 'adherencia' ? '%' : '/5'); });
    let zonas = ck.zonas.slice();
    f.querySelectorAll('[data-z]').forEach(b => b.onclick = () => {
      const z = b.dataset.z;
      if (z === 'Ninguna') zonas = ['Ninguna'];
      else { zonas = zonas.filter(x => x !== 'Ninguna'); zonas = zonas.includes(z) ? zonas.filter(x => x !== z) : zonas.concat(z); if (!zonas.length) zonas = ['Ninguna']; }
      f.querySelectorAll('[data-z]').forEach(x => x.classList.toggle('on', zonas.includes(x.dataset.z)));
    });
    f.onsubmit = e => {
      e.preventDefault();
      const all = checkins();
      all[ini] = { ...Object.fromEntries(ESCALAS.map(([k]) => [k, +f[k].value])), adherencia: +f.adherencia.value, zonas,
        detalle: f.detalle.value.trim(), dificil: f.dificil.value.trim(), pregunta: f.pregunta.value.trim(), guardado: hoy() };
      Store.set('checkins', all);
      App.toast('Check-in guardado');
      App.ir('revision');
    };
    $('#copiar', main).onclick = async () => {
      const ta = $('#resumen', main);
      try { await navigator.clipboard.writeText(ta.value); App.toast('Resumen copiado. Pégalo en el chat.'); }
      catch (err) { ta.select(); try { document.execCommand('copy'); App.toast('Resumen copiado'); } catch (e2) { App.toast('Selecciónalo y cópialo manualmente'); } }
    };
    const cp = $('#compartir', main);
    if (cp) cp.onclick = () => navigator.share({ title: 'Resumen Evolución', text: $('#resumen', main).value }).catch(() => {});
  });

  function historial() {
    const all = checkins(), ks = Object.keys(all).sort().reverse().slice(0, 8);
    if (!ks.length) return '';
    return `<div class="card"><h2>Check-ins anteriores</h2><ul class="list">${ks.map(k => {
      const c = all[k];
      return `<li><span class="grow">Semana del ${fechaCorta(k)}<br><span class="small muted">Energía ${c.energia} · Sueño ${c.sueno} · Estrés ${c.estres} · Dieta ${c.adherencia}%</span></span></li>`;
    }).join('')}</ul></div>`;
  }

  /* ---------- Construye el texto del resumen ---------- */
  function resumen(ini) {
    const fin = sumarDias(ini, 6);
    const dias = Array.from({ length: 7 }, (_, i) => sumarDias(ini, i)).filter(f => f <= hoy());
    const a = App.ajustes(), U = App.unidadPeso(), UC = App.unidadCarga();
    const L = [`Resumen Evolución · semana del ${fechaCorta(ini)} al ${fechaCorta(fin)} ${parse(fin).getFullYear()}`, ''];

    // Peso
    const sem = App.semanas(Store.get('peso', []));
    const s = sem.find(x => x.inicio === ini), p = sem.find(x => x.inicio === sumarDias(ini, -7));
    if (s) {
      const d = p ? App.aPeso(s.prom) - App.aPeso(p.prom) : null;
      L.push(`PESO: promedio ${fmt(App.aPeso(s.prom), 1)} ${U}${d == null ? '' : ` (${d > 0 ? '+' : d < 0 ? '−' : ''}${fmt(Math.abs(d), 1)} vs semana anterior)`}, ${s.n} registros.`);
    } else L.push('PESO: sin registros esta semana.');

    // Comida (registro libre + plan seguido con ajustes)
    const comida = Store.get('comida', {});
    const tots = dias.map(f => { const pl = App.planEfectivo ? App.planEfectivo(f) : null; return { f, t: totalDia((comida[f] || []).concat(pl ? pl.items : [])), pl }; }).filter(x => x.t.kcal > 0);
    if (tots.length) {
      const prom = k => tots.reduce((s2, x) => s2 + x.t[k], 0) / tots.length;
      const r = a.rangos;
      const enRango = tots.filter(x => x.t.kcal >= r.kcal[0] && x.t.kcal <= r.kcal[1]).length;
      const sobre = tots.filter(x => x.t.kcal > r.kcal[1]).length;
      const protOk = tots.filter(x => x.t.p >= r.p[0]).length;
      L.push(`COMIDA (${tots.length} ${tots.length === 1 ? 'día registrado' : 'días registrados'}): promedio ${fmt(prom('kcal'))} kcal · P ${fmt(prom('p'))} g · C ${fmt(prom('c'))} g · G ${fmt(prom('g'))} g.`);
      L.push(`  Objetivo ${fmt(a.objetivo)} kcal (rango ${fmt(r.kcal[0])}–${fmt(r.kcal[1])}). Días en rango: ${enRango}/${tots.length}; por encima: ${sobre}. Días con proteína ≥ ${r.p[0]} g: ${protOk}/${tots.length}.`);
      const planes = tots.filter(x => x.pl);
      if (planes.length) L.push(`  Planes seguidos: ${planes.map(x => `${DIAS[(parse(x.f).getDay() + 6) % 7]} ${x.pl.titulo}${x.pl.cambios ? ` (${x.pl.cambios} ajustes)` : ''}`).join('; ')}.`);
    } else L.push('COMIDA: sin registros esta semana.');
    const desc = dias.flatMap(f => (comida[f] || []).filter(i => i.tipo === 'texto').map(i => `  ${DIAS[(parse(f).getDay() + 6) % 7]} ${i.comida}: ${i.texto}`));
    if (desc.length) { L.push('COMIDAS DESCRITAS (sin gramos):'); desc.forEach(x => L.push(x)); }

    // Entreno
    const ent = Store.get('entreno', {});
    const rut = App.rutinaActual ? App.rutinaActual() : [];
    const nombres = {}; Object.assign(nombres, window.DATA.rutinaRetirados || {}); rut.forEach(d => d.ejercicios.forEach(e => { nombres[e.id] = e.nombre; }));
    const sesiones = dias.filter(f => ent[f] && Object.values(ent[f]).some(r2 => r2.hecho || r2.sets.some(x => x.kg || x.reps)));
    const cic = App.semanaCiclo ? App.semanaCiclo(ini) : null;
    L.push(`ENTRENO: ${sesiones.length} ${sesiones.length === 1 ? 'sesión' : 'sesiones'}${sesiones.length ? ` (${sesiones.map(f => DIAS[(parse(f).getDay() + 6) % 7]).join(', ')})` : ''}${cic ? `. Semana ${cic} del ciclo` : ''}.`);
    const mejor = (sets) => sets.reduce((b, x) => { const kg = parseFloat(x.kg) || 0; return kg > (b ? b.kg : -1) ? { kg, reps: x.reps } : b; }, null);
    sesiones.forEach(f => Object.entries(ent[f]).forEach(([id, r2]) => {
      const v = r2.sets.filter(x => x.kg || x.reps);
      if (!v.length) { if (r2.nota) L.push(`  - ${nombres[id] || id}: ${r2.nota}`); return; }
      const b = mejor(v);
      const prev = Object.keys(ent).filter(x => x < ini && ent[x][id] && ent[x][id].sets.some(y => y.kg)).sort().pop();
      const pb = prev ? mejor(ent[prev][id].sets.filter(y => y.kg)) : null;
      const es37 = /3\/7/.test(nombres[id] || '');
      L.push(`  - ${nombres[id] || id}: ${v.map((x, k) => es37 ? `bloque ${k + 1}: ${x.kg || '–'} ${UC} hasta ${x.reps || '?'}` : `${x.kg || '–'}${x.reps ? '×' + x.reps : ''}`).join(', ')}${es37 ? '' : ' ' + UC}${pb ? ` (antes: mejor ${pb.kg}${pb.reps ? '×' + pb.reps : ''})` : ''}${r2.nota ? ` · ${r2.nota}` : ''}`);
    }));

    // Yoga
    if (App.yogaCompleto) {
      const y = dias.filter(f => App.yogaCompleto(f)).length;
      L.push(`YOGA FACIAL: ${y}/6 sesiones completas.`);
    }

    // Check-in
    const c = checkins()[ini];
    if (c) {
      L.push(`CHECK-IN: energía ${c.energia}/5 · sueño ${c.sueno}/5 · hambre ${c.hambre}/5 · estrés ${c.estres}/5 · recuperación ${c.recuperacion}/5 · cumplimiento dieta ${c.adherencia}%.`);
      L.push(`  Molestias: ${c.zonas.join(', ')}${c.detalle ? ' — ' + c.detalle : ''}.`);
      if (c.dificil) L.push(`  Lo más difícil: ${c.dificil}`);
      if (c.pregunta) L.push(`  Pregunta / cambio: ${c.pregunta}`);
    } else L.push('CHECK-IN: no completado.');

    L.push('', `Perfil: objetivo ${fmt(a.objetivo)} kcal, P ${a.macros.p} g / C ${a.macros.c} g / G ${a.macros.g} g.`);
    return L.join('\n');
  }

  App.revisionFilas = () => [['Semana (lunes)', 'Energía', 'Sueño', 'Hambre', 'Estrés', 'Recuperación', 'Dieta %', 'Molestias', 'Detalle', 'Lo más difícil', 'Pregunta']]
    .concat(Object.entries(checkins()).sort().map(([k, c]) => [k, c.energia, c.sueno, c.hambre, c.estres, c.recuperacion, c.adherencia, c.zonas.join(', '), c.detalle || '', c.dificil || '', c.pregunta || '']));
})();
