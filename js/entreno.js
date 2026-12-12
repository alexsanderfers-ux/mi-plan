/* Sección ENTRENAMIENTO: rutina, check de ejercicios, pesos por serie, historial y edición */
(function () {
  const { $, h, hoy, fmt, parse, fechaLarga, fechaCorta } = App;
  const DIAS7 = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  let fecha = hoy(), dia = null, editando = false;

  const uid = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  // Rutina editable: se copia de tus datos del Excel la primera vez
  function rutina() {
    let r = Store.get('rutina', null);
    if (!r) {
      r = window.DATA.rutina.map((d, di) => ({ dia: d.dia, grupo: d.grupo, ejercicios: d.ejercicios.map((e, ei) => ({ ...e, id: e.id || `x${di}_${ei}` })) }));
    }
    return r;
  }
  const guardarRutina = r => { Store.set('rutina', r); Store.set('rutinaVersion', window.DATA.rutinaVersion || 1); };
  const registros = () => Store.get('entreno', {});
  function registro(f, id) { return (registros()[f] || {})[id] || { hecho: false, sets: [] }; }
  function setRegistro(f, id, val) {
    const all = registros();
    all[f] = all[f] || {};
    all[f][id] = val;
    Store.set('entreno', all);
  }

  // "4×10/8/6/12" = 4 series; reps por SEMANA del ciclo: sem1 10, sem2 8, sem3 6, sem4 12 (descarga)
  function parseSeries(s, semana) {
    const m = String(s || '').match(/^\s*(\d+)\s*[×x]\s*(.+)$/i);
    if (/3\s*\/\s*7/.test(String(s))) return { n: 2, reps: ['3→7', '3→7'], porSemana: [], m37: true }; // método 3/7: 2 bloques
    if (!m) return { n: 0, reps: [], porSemana: [] };
    const n = +m[1];
    let partes = m[2].split(/[\/x×]/i).map(t => t.trim()).filter(Boolean);
    if (!partes.every(p => /^\d/.test(p))) partes = [m[2].trim()]; // "12 c/lado" no son semanas
    const rep = partes[Math.min(semana || 1, partes.length) - 1] || partes[0];
    return { n, reps: Array(n).fill(rep), porSemana: partes };
  }
  /* ---------- Ciclo de 4 semanas ---------- */
  const cicloInicio = () => Store.get('cicloInicio', App.lunesDe(hoy()));
  function semanaDe(f) {
    const d = Math.round((parse(App.lunesDe(f)) - parse(cicloInicio())) / (7 * 864e5));
    return ((d % 4) + 4) % 4 + 1;
  }
  function fijarSemana(f, w) { Store.set('cicloInicio', App.sumarDias(App.lunesDe(f), -(w - 1) * 7)); }
  function ultimo(id, antesDe) {
    const all = registros();
    const fechas = Object.keys(all).filter(f => f < antesDe && all[f][id] && all[f][id].sets.some(s => s.kg)).sort();
    const f = fechas[fechas.length - 1];
    return f ? { fecha: f, sets: all[f][id].sets } : null;
  }
  const setsTxt = sets => sets.filter(s => s.kg || s.reps).map(s => `${s.kg || '–'}${s.reps ? '×' + s.reps : ''}`).join(' · ');

  const UNI = /una mano|un brazo|unilateral|a una pierna|c\/lado|alternad/i;
  App.registrar('entreno', main => {
    const vista = App.vistaEntreno ? App.vistaEntreno() : 'rutina';
    if (vista !== 'rutina' && !editando && App.cuerpo) return App.cuerpo(main, vista);
    const r = rutina();
    if (dia == null) dia = (parse(fecha).getDay() + 6) % 7;
    const d = r[dia];
    const hechos = d.ejercicios.filter(e => registro(fecha, e.id).hecho).length;
    const esHoy = fecha === hoy();
    const sem = semanaDe(fecha);

    main.innerHTML = (editando || !App.segEntreno ? '' : App.segEntreno()) + `
      <div class="row" style="margin-bottom:10px">
        <input type="date" id="fecha" value="${fecha}" max="${hoy()}" class="grow" aria-label="Fecha del entrenamiento">
        <button class="btn ${editando ? '' : 'ghost'} small" id="editar">${editando ? 'Listo' : 'Editar rutina'}</button>
      </div>
      ${!editando && Store.get('rutina', null) && Store.get('rutinaVersion', 1) < (window.DATA.rutinaVersion || 1) ? `<div class="card aviso">
        <b>Hay una rutina nueva</b><p class="small" style="margin:4px 0 10px">Tienes una rutina editada por ti. ¿Quieres usar la nueva versión? Tus registros se conservan.</p>
        <div class="row"><button class="btn small grow" id="usar-nueva">Usar la nueva</button><button class="btn ghost small grow" id="mantener">Mantener la mía</button></div></div>` : ''}
      <div class="cats" style="margin-bottom:8px">${r.map((x, i) => `<button class="chip ${i === dia ? 'on' : ''}" data-d="${i}">${x.dia.slice(0, 3)}</button>`).join('')}</div>

      <div class="card">
        ${editando
          ? `<label class="field"><span>Nombre del día (${h(d.dia)})</span><input type="text" id="grupo" value="${h(d.grupo)}"></label>`
          : `<div class="row between"><div><div class="small muted">${h(d.dia)}${esHoy ? '' : ' · registro del ' + fechaCorta(fecha)}</div><div style="font-size:21px;font-weight:750">${h(d.grupo)}</div></div>
             <div class="num" style="font-size:22px;font-weight:750">${hechos}<span class="muted small">/${d.ejercicios.length}</span></div></div>
             <div class="row between" style="margin-top:12px"><span class="small muted">Semana del ciclo</span>
               <div class="seg" style="width:200px">${[1, 2, 3, 4].map(w => `<button data-sem="${w}" class="${w === sem ? 'on' : ''}">${w}</button>`).join('')}</div></div>
             ${sem === 4 ? '<div class="small muted" style="margin-top:6px">Semana 4 = descarga: menos peso, más reps.</div>' : ''}
             <div class="bar" style="margin-top:10px"><div class="fill" style="width:${d.ejercicios.length ? hechos / d.ejercicios.length * 100 : 0}%;background:var(--ok)"></div></div>`}
      </div>

      ${!editando && d.ejercicios.some(e => UNI.test(e.nombre + ' ' + (e.series || ''))) ? '<div class="kind-note" style="margin-bottom:12px"><b>Simetría:</b> en los ejercicios a una mano o una pierna, empieza por el izquierdo e iguala las repeticiones con el derecho.</div>' : ''}
      ${d.ejercicios.map((e, i) => editando ? tarjetaEditar(e, i, d.ejercicios.length) : tarjeta(e, sem)).join('')}
      ${editando ? `<button class="btn block" id="nuevo">＋ Agregar ejercicio</button>
        <button class="btn ghost block small" id="restaurar" style="margin-top:10px">Restaurar la rutina del Excel</button>` : ''}
      ${!editando && d.ejercicios.length && hechos === d.ejercicios.length ? '<div class="kind-note">Sesión completa. Buen trabajo.</div>' : ''}`;

    if (App.bindSegEntreno && !editando) App.bindSegEntreno(main);
    $('#fecha', main).onchange = e => { fecha = e.target.value || hoy(); dia = (parse(fecha).getDay() + 6) % 7; App.ir('entreno'); };
    const un = $('#usar-nueva', main); if (un) un.onclick = () => { Store.set('rutina', null); Store.set('rutinaVersion', window.DATA.rutinaVersion); App.toast('Rutina nueva activada'); App.ir('entreno'); };
    const mt = $('#mantener', main); if (mt) mt.onclick = () => { Store.set('rutinaVersion', window.DATA.rutinaVersion); App.ir('entreno'); };
    $('#editar', main).onclick = () => { editando = !editando; App.ir('entreno'); };
    main.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { dia = +b.dataset.d; App.ir('entreno'); });
    main.querySelectorAll('[data-sem]').forEach(b => b.onclick = () => { fijarSemana(fecha, +b.dataset.sem); App.ir('entreno'); App.toast(`Ciclo ajustado: esta es la semana ${b.dataset.sem}`); });

    if (editando) {
      $('#grupo', main).onchange = e => { const rr = rutina(); rr[dia].grupo = e.target.value.trim(); guardarRutina(rr); };
      main.querySelectorAll('[data-campo]').forEach(inp => inp.onchange = () => {
        const [i, campo] = inp.dataset.campo.split(':');
        const rr = rutina(); rr[dia].ejercicios[+i][campo] = inp.value.trim(); guardarRutina(rr);
      });
      main.querySelectorAll('[data-mover]').forEach(b => b.onclick = () => {
        const [i, delta] = b.dataset.mover.split(':').map(Number);
        const rr = rutina(), ej = rr[dia].ejercicios, j = i + delta;
        if (j < 0 || j >= ej.length) return;
        [ej[i], ej[j]] = [ej[j], ej[i]]; guardarRutina(rr); App.ir('entreno');
      });
      main.querySelectorAll('[data-borrar]').forEach(b => b.onclick = () => {
        const i = +b.dataset.borrar, rr = rutina(), quitado = rr[dia].ejercicios.splice(i, 1)[0], d0 = dia;
        guardarRutina(rr); App.ir('entreno');
        App.toast(`${quitado.nombre} quitado`, { texto: 'Deshacer', fn: () => { const x = rutina(); x[d0].ejercicios.splice(i, 0, quitado); guardarRutina(x); App.ir('entreno'); } });
      });
      $('#nuevo', main).onclick = () => {
        const rr = rutina(); rr[dia].ejercicios.push({ id: uid(), nombre: 'Nuevo ejercicio', series: '3×12/10/8', clave: '', historial: [] });
        guardarRutina(rr); App.ir('entreno');
        setTimeout(() => { const ins = main.querySelectorAll('[data-campo$=":nombre"]'); const last = ins[ins.length - 1]; last && (last.focus(), last.select()); }, 50);
      };
      $('#restaurar', main).onclick = () => {
        const previa = Store.get('rutina', null);
        Store.set('rutina', null); App.ir('entreno');
        App.toast('Rutina del Excel restaurada', { texto: 'Deshacer', fn: () => { Store.set('rutina', previa); App.ir('entreno'); } });
      };
      return;
    }

    main.querySelectorAll('[data-hecho]').forEach(b => b.onclick = () => {
      const id = b.dataset.hecho, reg = registro(fecha, id);
      reg.hecho = !reg.hecho; setRegistro(fecha, id, reg); App.ir('entreno');
    });
    main.querySelectorAll('[data-set]').forEach(inp => inp.onchange = () => {
      const [id, k, campo] = inp.dataset.set.split(':');
      const reg = registro(fecha, id);
      while (reg.sets.length <= +k) reg.sets.push({ kg: '', reps: '' });
      reg.sets[+k][campo] = inp.value.trim();
      reg.semana = semanaDe(fecha);
      const ej = d.ejercicios.find(e => e.id === id), n = parseSeries(ej.series, reg.semana).n;
      if (!reg.hecho && n && reg.sets.filter(s => s.kg || s.reps).length >= n) { reg.hecho = true; setRegistro(fecha, id, reg); App.toast(`${ej.nombre} completado`); App.ir('entreno'); return; }
      setRegistro(fecha, id, reg);
    });
    main.querySelectorAll('[data-nota]').forEach(inp => inp.onchange = () => {
      const id = inp.dataset.nota, reg = registro(fecha, id); reg.nota = inp.value.trim(); setRegistro(fecha, id, reg);
    });
    main.querySelectorAll('[data-hist]').forEach(b => b.onclick = () => historial(d.ejercicios.find(e => e.id === b.dataset.hist)));
  });

  function tarjeta(e, sem) {
    const reg = registro(fecha, e.id);
    const { n, reps, porSemana, m37 } = parseSeries(e.series, sem);
    const prev = ultimo(e.id, fecha);
    const hx = (e.historial || [])[sem - 1];
    const excel = hx != null && hx !== '' ? `Excel semana ${sem}: <b>${h(hx)} ${App.unidadCarga()}</b>` : '';
    return `<section class="card" style="${reg.hecho ? 'outline:2px solid var(--ok);outline-offset:-2px' : ''}">
      <div class="row" style="align-items:flex-start">
        <button class="check ${reg.hecho ? 'on' : ''}" data-hecho="${e.id}" aria-label="Marcar hecho">${reg.hecho ? '✓' : ''}</button>
        <div class="grow">
          <div style="font-weight:700;font-size:17px">${h(e.nombre)}</div>
          <div class="small">${m37 ? '<b>Método 3/7 · 2 bloques</b>' : n ? `<b>${n} series × ${h(reps[0])}</b>${porSemana.length > 1 ? ` <span class="muted">(semana ${sem})</span>` : ''}` : `<b>${h(e.series || '')}</b>`}${e.clave ? ' · <span class="muted">' + h(e.clave) + '</span>' : ''}</div>
          ${porSemana.length > 1 ? `<div class="semanas">${porSemana.slice(0, 4).map((r, i) => `<span class="${i + 1 === sem ? 'on' : ''}">S${i + 1}: ${h(r)}</span>`).join('')}</div>` : ''}
        </div>
        <button class="btn ghost small" data-hist="${e.id}" aria-label="Historial">Historial</button>
      </div>
      ${prev || excel ? `<div class="small muted" style="margin:8px 0 0">${prev ? `Última vez (${fechaCorta(prev.fecha)}): <b class="num">${h(setsTxt(prev.sets))}</b>` : ''}${prev && excel ? '<br>' : ''}${excel}</div>` : ''}
      ${n ? `<div class="sets">${reps.map((rep, k) => {
        const s = reg.sets[k] || {}, ps = prev && prev.sets[k] || {};
        return `<div class="set"><span class="sn">${m37 ? 'B' : ''}${k + 1}<small>${h(rep)}</small></span>
          <input type="number" inputmode="decimal" step="0.5" placeholder="${h(ps.kg || App.unidadCarga())}" value="${h(s.kg || '')}" data-set="${e.id}:${k}:kg" aria-label="Peso serie ${k + 1}"><span class="u">${App.unidadCarga()}</span>
          <input type="number" inputmode="numeric" placeholder="${m37 ? 'hasta' : h(String(parseInt(rep) || 'reps'))}" value="${h(s.reps || '')}" data-set="${e.id}:${k}:reps" aria-label="Reps serie ${k + 1}"><span class="u">${m37 ? 'rep' : 'reps'}</span></div>`;
      }).join('')}</div>` : `<input type="text" style="margin-top:10px" placeholder="Nota (opcional): tiempo, sensación…" value="${h(reg.nota || '')}" data-nota="${e.id}">`}
    </section>`;
  }

  function tarjetaEditar(e, i, total) {
    return `<section class="card">
      <label class="field"><span>Ejercicio</span><input type="text" value="${h(e.nombre)}" data-campo="${i}:nombre"></label>
      <div class="grid2">
        <label class="field"><span>Series × reps por semana (4×10/8/6/12)</span><input type="text" value="${h(e.series || '')}" data-campo="${i}:series"></label>
        <label class="field"><span>Clave técnica</span><input type="text" value="${h(e.clave || '')}" data-campo="${i}:clave"></label>
      </div>
      <div class="row">
        <button class="btn ghost small" data-mover="${i}:-1" ${i === 0 ? 'disabled style="opacity:.3"' : ''} aria-label="Subir">↑</button>
        <button class="btn ghost small" data-mover="${i}:1" ${i === total - 1 ? 'disabled style="opacity:.3"' : ''} aria-label="Bajar">↓</button>
        <span class="grow"></span>
        <button class="btn ghost small" data-borrar="${i}" style="color:var(--bad)">Quitar</button>
      </div></section>`;
  }

  function historial(e) {
    const all = registros();
    const filas = Object.keys(all).filter(f => all[f][e.id] && (all[f][e.id].sets.some(s => s.kg || s.reps) || all[f][e.id].nota || all[f][e.id].hecho)).sort().reverse();
    const maxKg = f => Math.max(0, ...all[f][e.id].sets.map(s => parseFloat(s.kg) || 0));
    const excel = (e.historial || []).map((x, i) => x == null || x === '' ? '' : `<li><span class="grow">Semana ${i + 1} (Excel)</span><b class="num">${h(x)} ${App.unidadCarga()}</b></li>`).join('');
    App.hoja(`<h3>${h(e.nombre)}</h3>
      <p class="small muted" style="margin-top:-6px">${h(e.series || '')}</p>
      ${filas.length ? `<ul class="list">${filas.map(f => {
        const reg = all[f][e.id];
        return `<li><span class="grow">${fechaLarga(f)}${reg.semana ? ' · sem ' + reg.semana : ''}<br><span class="small muted num">${h(setsTxt(reg.sets) || reg.nota || 'hecho')}</span></span>${maxKg(f) ? `<b class="num">${fmt(maxKg(f), 1)} ${App.unidadCarga()}</b>` : ''}</li>`;
      }).join('')}</ul>` : '<div class="empty">Aún no hay registros en la app.</div>'}
      ${excel ? `<h3 style="margin-top:18px;font-size:16px">Del Excel</h3><ul class="list">${excel}</ul>` : ''}
      <button class="btn ghost block" style="margin-top:14px" onclick="App.cerrarHoja()">Cerrar</button>`);
  }

  // Para exportar a Excel
  App.rutinaActual = rutina;
  App.semanaCiclo = f => semanaDe(f);
  App.entrenoFilas = () => {
    const r = rutina(), idx = {};
    r.forEach(d => d.ejercicios.forEach(e => { idx[e.id] = { dia: d.dia, nombre: e.nombre }; }));
    const all = registros(), filas = [['Fecha', 'Semana ciclo', 'Día rutina', 'Ejercicio', 'Hecho', 'Serie', 'Peso ' + App.unidadCarga(), 'Reps', 'Nota']];
    Object.keys(all).sort().forEach(f => Object.entries(all[f]).forEach(([id, reg]) => {
      const info = idx[id] || { dia: '', nombre: id };
      const sets = reg.sets.filter(s => s.kg || s.reps);
      if (!sets.length) filas.push([f, reg.semana || '', info.dia, info.nombre, reg.hecho ? 'sí' : 'no', '', '', '', reg.nota || '']);
      sets.forEach((s, k) => filas.push([f, reg.semana || '', info.dia, info.nombre, reg.hecho ? 'sí' : 'no', k + 1, parseFloat(s.kg) || s.kg, parseFloat(s.reps) || s.reps, k === 0 ? reg.nota || '' : '']));
    }));
    return filas;
  };
})();
