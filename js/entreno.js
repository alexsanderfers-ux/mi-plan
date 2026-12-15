/* Sección ENTRENAMIENTO: rutina, check de ejercicios, pesos por serie, historial y edición */
(function () {
  const { $, h, hoy, fmt, parse, fechaLarga, fechaCorta } = App;
  const DIAS7 = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  let fecha = hoy(), dia = null, editando = false;

  const uid = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  // Rutina editable: se copia de tus datos del Excel la primera vez
  function rutina() {
    let r = Store.get('rutina', null);
    // Rutina editada sobre el plan de tres meses: se le aplican los cambios nuevos del plan sin perder los tuyos
    if (r) {
      const b = rutinaBase();
      if (b >= 3 && b < VERSION_PLAN()) {
        for (let v = b + 1; v <= VERSION_PLAN(); v++) if (MIGRACIONES[v]) r = MIGRACIONES[v](r);
        Store.set('rutina', r); Store.set('rutinaBase', VERSION_PLAN());
      }
    }
    if (!r) {
      r = window.DATA.rutina.map((d, di) => ({ dia: d.dia, grupo: d.grupo, ejercicios: d.ejercicios.map((e, ei) => ({ ...e, id: e.id || `x${di}_${ei}` })) }));
    }
    return r;
  }
  const VERSION_PLAN = () => window.DATA.rutinaVersion || 1;
  const delPlan = id => { for (const d of window.DATA.rutina) for (const e of d.ejercicios) if (e.id === id) return { ...e }; return null; };
  const cambiarEj = (r, deId, aId) => { const nuevo = delPlan(aId); return nuevo ? r.map(d => ({ ...d, ejercicios: d.ejercicios.map(e => e.id === deId ? nuevo : e) })) : r; };
  const MIGRACIONES = {
    4: r => cambiarEj(r, 'v3-vie-curl', 'v2-mie-curl-predicador-maquina-metodo-3-7'), // viernes: curl con método 3/7
  };
  // Versión de la rutina del plan de la que salió tu rutina editada.
  // Antes solo se guardaba la versión en que la editaste, y eso escondía el aviso de rutina nueva.
  function rutinaBase() {
    const guardada = Store.get('rutina', null);
    if (!guardada) return VERSION_PLAN();
    const b = Store.get('rutinaBase', null);
    if (b != null) return b;
    // Rutinas editadas antes de la v0.8.3: si no tiene ningún ejercicio del plan de tres meses, viene del Excel
    return guardada.some(d => (d.ejercicios || []).some(e => String(e.id || '').startsWith('v3-'))) ? 3 : 2;
  }
  const guardarRutina = r => {
    if (Store.get('rutinaBase', null) == null) Store.set('rutinaBase', rutinaBase());
    Store.set('rutina', r); Store.set('rutinaVersion', VERSION_PLAN());
  };
  const hayRutinaNueva = () => !!Store.get('rutina', null) && rutinaBase() < VERSION_PLAN() && Store.get('rutinaMantener', 0) < VERSION_PLAN();
  // Cambiar a la rutina del plan sin tocar tus registros (se guardan por ejercicio y fecha)
  function usarRutinaPlan(msg) {
    const previa = Store.get('rutina', null), base = Store.get('rutinaBase', null);
    Store.set('rutina', null); Store.set('rutinaBase', null); Store.set('rutinaVersion', VERSION_PLAN());
    App.ir('entreno');
    App.toast(msg, { texto: 'Deshacer', fn: () => { Store.set('rutina', previa); Store.set('rutinaBase', base); App.ir('entreno'); } });
  }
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
  const UNI = /una mano|un brazo|unilateral|a una pierna|c\/lado|alternad/i;
  const esUni = e => UNI.test(e.nombre + ' ' + (e.series || ''));
  const conDatos = s => s && (s.kg || s.reps || s.der);
  // La tabla está llena cuando cada serie tiene reps (izquierdo y derecho en ejercicios a un lado)
  const tablaLlena = (e, sets, n) => n > 0 && Array.from({ length: n }, (_, k) => sets[k] || {}).every(s => s.reps && (!esUni(e) || s.der));
  // Series con reps; un peso copiado sin reps no se muestra como serie hecha
  const setsTxt = sets => (sets.some(s => s.reps || s.der) ? sets.filter(s => s.reps || s.der) : sets.filter(conDatos)).map(s => `${s.kg || 'PC'}${s.reps || s.der ? '×' + (s.reps || '–') + (s.der ? '/' + s.der : '') : ''}`).join(' · ');

  /* ---------- Marcas: récords, sugerencia y simetría ---------- */
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  // Mismo ejercicio en otro día de la rutina (p. ej. pájaros martes y viernes) comparte marcas
  function idsDe(e) {
    const ids = new Set([e.id]);
    rutina().forEach(d => d.ejercicios.forEach(x => { if (norm(x.nombre) === norm(e.nombre)) ids.add(x.id); }));
    return [...ids];
  }
  // Sesiones anteriores a una fecha, de la más antigua a la más nueva
  function sesiones(ids, antesDe) {
    const all = registros(), out = [];
    Object.keys(all).filter(f => !antesDe || f < antesDe).sort().forEach(f => ids.forEach(id => {
      const r = all[f][id];
      if (r && r.sets && r.sets.some(conDatos)) out.push({ fecha: f, id, sets: r.sets });
    }));
    return out;
  }
  const num = v => parseFloat(String(v || '').replace(',', '.')) || 0;
  // Reps que cuentan: en ejercicios a un lado, el lado más flojo
  const repsDe = s => { const a = num(s.reps), b = num(s.der); return a && b ? Math.min(a, b) : a || b; };
  const e1rm = (kg, r) => kg * (1 + r / 30); // Epley: fuerza estimada para comparar pesos y reps distintos
  function mejores(ids, antesDe) {
    const b = { kg: 0, e1: 0, reps: 0, hay: false, top: null };
    sesiones(ids, antesDe).forEach(ses => ses.sets.filter(conDatos).forEach(s => {
      const kg = num(s.kg), r = repsDe(s);
      if (!r) return; // peso copiado sin reps: no cuenta
      b.hay = true;
      if (kg) {
        if (kg > b.kg) b.kg = kg;
        if (r && e1rm(kg, r) > b.e1) { b.e1 = e1rm(kg, r); b.top = { kg, r, fecha: ses.fecha }; }
      } else if (r > b.reps) { b.reps = r; if (!b.top || !b.top.kg) b.top = { kg: 0, r, fecha: ses.fecha }; }
    }));
    return b;
  }
  // ¿Esta serie supera lo anterior? 'peso' = más peso que nunca; 'fuerza' = mejor combinación peso×reps
  function tipoRP(s, b) {
    if (!b.hay || !conDatos(s)) return '';
    const kg = num(s.kg), r = repsDe(s);
    if (!r) return ''; // sin reps todavía no hay marca
    if (kg) {
      if (kg > b.kg + 1e-9) return 'peso';
      if (r && e1rm(kg, r) > b.e1 + 0.01) return 'fuerza';
      return '';
    }
    return r > b.reps ? 'reps' : '';
  }
  const rango = rep => { const m = String(rep || '').match(/(\d+)\s*[-–]\s*(\d+)/); return m ? [+m[1], +m[2]] : null; };
  const paso = () => App.unidadCarga() === 'lb' ? 5 : 2.5;
  // Progresión de 8 a 12: si llegaste arriba en todas las series, sube el peso y vuelve abajo
  function sugerencia(e, rep) {
    const rg = rango(rep);
    if (!rg) return null;
    const [lo, hi] = rg, prev = sesiones(idsDe(e), fecha).pop();
    if (!prev) return { kg: '', reps: lo, txt: `Primera vez: busca un peso con el que llegues a ${lo} reps a 1 o 2 del fallo.` };
    const sets = prev.sets.filter(s => repsDe(s));
    if (!sets.length) return null;
    const top = Math.max(0, ...sets.map(s => num(s.kg))), arriba = sets.filter(s => num(s.kg) === top);
    const minR = Math.min(...arriba.map(repsDe)), todas = arriba.every(s => repsDe(s) >= hi);
    if (!top) return todas
      ? { kg: '', reps: hi, txt: `Llegaste a ${hi} con tu peso: agrega lastre o baja más lento.` }
      : { kg: '', reps: Math.min(hi, minR + 1), txt: `Busca ${Math.min(hi, minR + 1)} reps por serie.` };
    if (todas) { const kg = +(top + paso()).toFixed(1); return { kg, reps: lo, sube: true, txt: `Llegaste a ${hi} en todas: sube a ${fmtKg(kg)} y vuelve a ${lo}.` }; }
    const r = Math.min(hi, minR + 1);
    return { kg: top, reps: r, txt: `Mismo peso: busca ${r} reps en cada serie.` };
  }
  const fmtKg = v => `${App.fmt(v, v % 1 ? 1 : 0)} ${App.unidadCarga()}`;
  // Diferencia izquierdo − derecho en reps (negativo = el izquierdo hizo menos)
  function difLados(sets) {
    const ambos = sets.filter(s => num(s.reps) && num(s.der));
    if (!ambos.length) return null;
    return ambos.reduce((a, s) => a + num(s.reps) - num(s.der), 0);
  }
  const txtLados = d => d == null ? '' : d === 0 ? 'Lados parejos' : d < 0 ? `Izquierdo: ${-d} rep${d === -1 ? '' : 's'} menos que el derecho` : `Izquierdo: ${d} rep${d === 1 ? '' : 's'} más que el derecho`;
  App.registrar('entreno', main => {
    const vista = App.vistaEntreno ? App.vistaEntreno() : 'rutina';
    if (vista !== 'rutina' && !editando && App.cuerpo) return App.cuerpo(main, vista);
    const r = rutina();
    if (dia == null) dia = (parse(fecha).getDay() + 6) % 7;
    const d = r[dia];
    const hechos = d.ejercicios.filter(e => registro(fecha, e.id).hecho).length;
    const esHoy = fecha === hoy();
    const sem = semanaDe(fecha);
    const conCiclo = d.ejercicios.some(e => parseSeries(e.series, 1).porSemana.length > 1);

    main.innerHTML = (editando || !App.segEntreno ? '' : App.segEntreno()) + `<div class="bru">
      <div class="row" style="margin-bottom:10px">
        <input type="date" id="fecha" value="${fecha}" max="${hoy()}" class="grow" aria-label="Fecha del entrenamiento">
        <button class="btn ${editando ? '' : 'ghost'} small" id="editar">${editando ? 'Listo' : 'Editar rutina'}</button>
      </div>
      ${!editando && hayRutinaNueva() ? `<div class="card aviso">
        <b>Hay una rutina nueva</b><p class="small" style="margin:4px 0 10px">Tienes una rutina editada por ti. ¿Quieres usar la nueva versión? Tus registros se conservan.</p>
        <div class="row"><button class="btn small grow" id="usar-nueva">Usar la nueva</button><button class="btn ghost small grow" id="mantener">Mantener la mía</button></div></div>` : ''}
      <div class="cats" style="margin-bottom:8px">${r.map((x, i) => `<button class="chip ${i === dia ? 'on' : ''}" data-d="${i}">${x.dia.slice(0, 3)}</button>`).join('')}</div>

      <div class="card">
        ${editando
          ? `<label class="field"><span>Nombre del día (${h(d.dia)})</span><input type="text" id="grupo" value="${h(d.grupo)}"></label>`
          : `<div class="row between"><div><div class="small muted">${h(d.dia)}${esHoy ? '' : ' · registro del ' + fechaCorta(fecha)}</div><div style="font-size:21px;font-weight:750">${h(d.grupo)}</div></div>
             ${d.ejercicios.length ? `<div class="num mono" style="font-size:22px;font-weight:800">${hechos}<span class="muted small">/${d.ejercicios.length}</span></div>` : ''}</div>
             ${conCiclo ? `<div class="row between" style="margin-top:12px"><span class="small muted">Semana del ciclo</span>
               <div class="seg" style="width:200px">${[1, 2, 3, 4].map(w => `<button data-sem="${w}" class="${w === sem ? 'on' : ''}">${w}</button>`).join('')}</div></div>
             ${sem === 4 ? '<div class="small muted" style="margin-top:6px">Semana 4 = descarga: menos peso, más reps.</div>' : ''}` : ''}
             ${d.ejercicios.length ? `<div class="bar" style="margin-top:10px"><div class="fill" style="width:${hechos / d.ejercicios.length * 100}%;background:var(--ok)"></div></div>`
               : '<p class="small" style="margin:10px 0 0">Día de descanso. Caminar o estirar suma, pero no hace falta registrar nada.</p>'}`}
      </div>

      ${!editando && d.ejercicios.some(e => parseSeries(e.series, sem).n) ? '<div class="small muted" style="margin:0 4px 10px">Al llenar las reps de todas las series, el ejercicio se marca solo. Si no escribes peso, se usa el de la serie de arriba.</div>' : ''}
      ${!editando && d.ejercicios.some(esUni) ? '<div class="kind-note" style="margin-bottom:12px"><b>Simetría:</b> en los ejercicios a un lado, empieza por el izquierdo e iguala las repeticiones con el derecho. Anota las reps de cada lado.</div>' : ''}
      ${d.ejercicios.map((e, i) => editando ? tarjetaEditar(e, i, d.ejercicios.length) : tarjeta(e, sem)).join('')}
      ${editando ? `<button class="btn block" id="nuevo">＋ Agregar ejercicio</button>
        <button class="btn ghost block small" id="restaurar" style="margin-top:10px">Usar la rutina del plan de tres meses</button>` : ''}
      ${!editando && d.ejercicios.length && hechos === d.ejercicios.length ? '<div class="kind-note">Sesión completa. Buen trabajo.</div>' : ''}</div>`;

    if (App.bindSegEntreno && !editando) App.bindSegEntreno(main);
    $('#fecha', main).onchange = e => { fecha = e.target.value || hoy(); dia = (parse(fecha).getDay() + 6) % 7; App.ir('entreno'); };
    const un = $('#usar-nueva', main); if (un) un.onclick = () => usarRutinaPlan('Rutina nueva activada');
    const mt = $('#mantener', main); if (mt) mt.onclick = () => { Store.set('rutinaMantener', VERSION_PLAN()); App.ir('entreno'); };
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
      $('#restaurar', main).onclick = () => { editando = false; usarRutinaPlan('Rutina del plan de tres meses activada'); };
      return;
    }

    main.querySelectorAll('[data-hecho]').forEach(b => b.onclick = () => {
      const id = b.dataset.hecho, reg = registro(fecha, id);
      reg.hecho = !reg.hecho; setRegistro(fecha, id, reg); App.ir('entreno');
    });
    main.querySelectorAll('[data-set]').forEach(inp => inp.onchange = () => {
      const [id, k, campo] = inp.dataset.set.split(':');
      const ej = d.ejercicios.find(e => e.id === id), n = parseSeries(ej.series, semanaDe(fecha)).n;
      const reg = registro(fecha, id);
      while (reg.sets.length < Math.max(n, +k + 1)) reg.sets.push({ kg: '', reps: '' });
      const antes = marcasRP(ej, reg.sets);
      reg.sets[+k][campo] = inp.value.trim();
      // Reps sin peso: toma el de la serie de arriba o, en la primera, el que muestra la casilla
      if (campo !== 'kg' && inp.value.trim() && !reg.sets[+k].kg) {
        const cas = main.querySelector(`[data-set="${id}:${k}:kg"]`);
        const kg = +k > 0 ? reg.sets[+k - 1].kg : (cas && /^\d/.test(cas.placeholder) ? cas.placeholder : '');
        if (kg) { reg.sets[+k].kg = kg; if (cas) cas.value = kg; }
      }
      // Un peso escrito se copia a las series siguientes que siguen vacías
      if (campo === 'kg' && inp.value.trim()) for (let j = +k + 1; j < n; j++) {
        if (reg.sets[j].kg) continue;
        reg.sets[j].kg = inp.value.trim();
        const otro = main.querySelector(`[data-set="${id}:${j}:kg"]`); if (otro) otro.value = reg.sets[j].kg;
      }
      guardarSets(ej, reg, n, antes);
    });
    let tAuto;
    main.querySelectorAll('[data-set]').forEach(inp => inp.addEventListener('input', () => {
      clearTimeout(tAuto);
      const id = inp.dataset.set.split(':')[0], ej = d.ejercicios.find(e => e.id === id), n = parseSeries(ej.series, semanaDe(fecha)).n;
      const val = (k, c) => { const x = main.querySelector(`[data-set="${id}:${k}:${c}"]`); return x ? x.value.trim() : ''; };
      const sets = Array.from({ length: n }, (_, k) => ({ reps: val(k, 'reps'), der: val(k, 'der') }));
      if (!registro(fecha, id).hecho && tablaLlena(ej, sets, n)) tAuto = setTimeout(() => { if (document.activeElement === inp) inp.blur(); }, 1200);
    }));
    main.querySelectorAll('[data-usar]').forEach(b => b.onclick = () => {
      const id = b.dataset.usar, ej = d.ejercicios.find(e => e.id === id), n = parseSeries(ej.series, semanaDe(fecha)).n;
      const reg = registro(fecha, id), kg = b.dataset.kg;
      while (reg.sets.length < n) reg.sets.push({ kg: '', reps: '' });
      const antes = marcasRP(ej, reg.sets);
      reg.sets.forEach((s, j) => { if (!s.kg && j < n) { s.kg = kg; const x = main.querySelector(`[data-set="${id}:${j}:kg"]`); if (x) x.value = kg; } });
      guardarSets(ej, reg, n, antes);
      const r1 = main.querySelector(`[data-set="${id}:0:reps"]`); if (r1 && !r1.value) r1.focus();
    });
    // Guarda, marca récords nuevos y actualiza la simetría sin recargar la pantalla
    function guardarSets(ej, reg, n, antes) {
      reg.semana = semanaDe(fecha);
      const marcas = marcasRP(ej, reg.sets);
      const nuevo = marcas.findIndex((m, j) => m && !antes[j]);
      if (!reg.hecho && tablaLlena(ej, reg.sets, n)) {
        reg.hecho = true; setRegistro(fecha, ej.id, reg);
        App.toast(nuevo >= 0 ? `Récord personal en ${ej.nombre}` : `${ej.nombre} completado`); App.ir('entreno'); return;
      }
      setRegistro(fecha, ej.id, reg);
      marcas.forEach((m, j) => { const c = main.querySelector(`[data-rp="${ej.id}:${j}"]`); if (c) { c.textContent = m ? 'RP' : ''; c.title = m ? (m === 'peso' ? 'Récord de peso' : m === 'fuerza' ? 'Récord de fuerza (peso × reps)' : 'Récord de reps') : ''; } });
      const lad = main.querySelector(`[data-lados="${ej.id}"]`); if (lad) lad.textContent = txtLados(difLados(reg.sets));
      if (nuevo >= 0) { const s = reg.sets[nuevo]; App.toast(`Récord personal: ${s.kg ? fmtKg(num(s.kg)) + ' × ' : ''}${repsDe(s)} reps`); }
    }
    main.querySelectorAll('[data-nota]').forEach(inp => inp.onchange = () => {
      const id = inp.dataset.nota, reg = registro(fecha, id); reg.nota = inp.value.trim(); setRegistro(fecha, id, reg);
    });
    main.querySelectorAll('[data-hist]').forEach(b => b.onclick = () => historial(d.ejercicios.find(e => e.id === b.dataset.hist)));
  });

  // Solo cuenta como récord la serie que supera todo lo anterior, incluidas las series previas de hoy
  function marcasRP(e, sets) {
    const b = mejores(idsDe(e), fecha);
    return sets.map(s => {
      const t = tipoRP(s, b), kg = num(s.kg), r = repsDe(s);
      if (kg && r) { b.kg = Math.max(b.kg, kg); b.e1 = Math.max(b.e1, e1rm(kg, r)); } else if (r) b.reps = Math.max(b.reps, r);
      return t;
    });
  }

  function tarjeta(e, sem) {
    const reg = registro(fecha, e.id);
    const { n, reps, porSemana, m37 } = parseSeries(e.series, sem);
    const uni = esUni(e), prev = sesiones(idsDe(e), fecha).pop();
    const sug = n && !m37 ? sugerencia(e, reps[0]) : null;
    const marcas = marcasRP(e, reg.sets || []);
    const u = App.unidadCarga();
    const meta = m37 ? 'Método 3/7 · 2 bloques' : n ? `${n} × ${reps[0]}` : (e.series || '');
    return `<section class="card ej ${reg.hecho ? 'hecho' : ''}">
      <div class="row" style="align-items:flex-start">
        <button class="check ${reg.hecho ? 'on' : ''}" data-hecho="${e.id}" aria-label="Marcar hecho">${reg.hecho ? '✓' : ''}</button>
        <div class="grow">
          <div class="ej-nom">${h(e.nombre)}</div>
          <div class="ej-meta mono">${h(meta)}${porSemana.length > 1 ? ` · sem ${sem}` : ''}</div>
          ${e.clave ? `<div class="small muted" style="margin-top:2px">${h(e.clave)}</div>` : ''}
          ${porSemana.length > 1 ? `<div class="semanas">${porSemana.slice(0, 4).map((r, i) => `<span class="${i + 1 === sem ? 'on' : ''}">S${i + 1}: ${h(r)}</span>`).join('')}</div>` : ''}
        </div>
        <button class="btn ghost small" data-hist="${e.id}" aria-label="Historial">Historial</button>
      </div>
      ${prev ? `<div class="ant mono"><span>ANTERIOR ${h(fechaCorta(prev.fecha))}</span> ${h(setsTxt(prev.sets))}</div>` : ''}
      ${sug ? `<div class="sug"><div class="grow"><div class="mono sug-k">HOY ${sug.kg ? h(fmtKg(sug.kg)) + ' × ' : ''}${sug.reps} REPS</div><div class="small">${h(sug.txt)}</div></div>
        ${sug.kg ? `<button class="btn small" data-usar="${e.id}" data-kg="${sug.kg}">Usar</button>` : ''}</div>` : ''}
      ${n ? `<div class="tset ${uni ? 'uni' : ''}">
        <div class="th mono"><span>#</span><span>META</span><span>PESO ${u}</span>${uni ? '<span>IZQ</span><span>DER</span>' : '<span>REPS</span>'}<span></span></div>
        ${reps.map((rep, k) => {
          const s = reg.sets[k] || {}, ps = prev && prev.sets[k] || {}, m = marcas[k];
          return `<div class="tr">
            <span class="sn mono">${m37 ? 'B' : ''}${k + 1}</span>
            <span class="meta mono">${h(String(rep).replace(/\s*c\/lado/i, ''))}</span>
            <input type="number" inputmode="decimal" step="0.5" placeholder="${h(ps.kg || (sug && sug.kg) || '—')}" value="${h(s.kg || '')}" data-set="${e.id}:${k}:kg" aria-label="Peso serie ${k + 1} en ${u}">
            <input type="number" inputmode="numeric" placeholder="${h(String(ps.reps || (sug && sug.reps) || parseInt(rep) || ''))}" value="${h(s.reps || '')}" data-set="${e.id}:${k}:reps" aria-label="Reps serie ${k + 1}${uni ? ' lado izquierdo' : ''}">
            ${uni ? `<input type="number" inputmode="numeric" placeholder="${h(String(ps.der || (sug && sug.reps) || parseInt(rep) || ''))}" value="${h(s.der || '')}" data-set="${e.id}:${k}:der" aria-label="Reps serie ${k + 1} lado derecho">` : ''}
            <span class="rp mono" data-rp="${e.id}:${k}" title="${m ? 'Récord personal' : ''}">${m ? 'RP' : ''}</span>
          </div>`;
        }).join('')}
        ${uni ? `<div class="lados mono" data-lados="${e.id}">${h(txtLados(difLados(reg.sets || [])))}</div>` : ''}
      </div>` : `<input type="text" style="margin-top:10px" placeholder="Nota (opcional): tiempo, sensación…" value="${h(reg.nota || '')}" data-nota="${e.id}">`}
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
    const ids = idsDe(e), uni = esUni(e), u = App.unidadCarga();
    const ses = sesiones(ids);
    // Recorre de la más antigua a la más nueva para saber en qué sesión hubo récord
    const b = { kg: 0, e1: 0, reps: 0, hay: false };
    const filas = ses.map(x => {
      let rp = '';
      x.sets.filter(conDatos).forEach(st => {
        const t = tipoRP(st, b); if (t && !rp) rp = t;
        const kg = num(st.kg), r = repsDe(st);
        if (kg && r) { b.kg = Math.max(b.kg, kg); b.e1 = Math.max(b.e1, e1rm(kg, r)); } else if (r) b.reps = Math.max(b.reps, r);
      });
      b.hay = true;
      return { ...x, rp, top: Math.max(0, ...x.sets.map(st => num(st.kg))), lados: uni ? difLados(x.sets) : null };
    }).reverse();
    const mej = mejores(ids);
    const excel = (e.historial || []).map((x, i) => x == null || x === '' ? '' : `<li><span class="grow">Semana ${i + 1} (Excel)</span><b class="num mono">${h(x)} ${u}</b></li>`).join('');
    App.hoja(`<div class="bru"><h3>${h(e.nombre)}</h3>
      <p class="small muted mono" style="margin-top:-6px">${h(e.series || '')}</p>
      ${mej.top ? `<div class="marca"><div class="mono small">MEJOR MARCA</div>
        <div class="mono marca-v">${mej.top.kg ? h(fmtKg(mej.top.kg)) + ' × ' : ''}${mej.top.r} reps</div>
        <div class="small muted">${h(fechaLarga(mej.top.fecha))}${mej.kg && mej.kg !== mej.top.kg ? ` · peso más alto: ${h(fmtKg(mej.kg))}` : ''}</div></div>` : ''}
      ${filas.length ? `<ul class="list">${filas.map(x => `<li><span class="grow">${fechaLarga(x.fecha)}${x.rp ? ' <span class="rp-tag mono">RP</span>' : ''}<br>
          <span class="small muted mono">${h(setsTxt(x.sets))}</span>${x.lados != null ? `<br><span class="small mono">${h(txtLados(x.lados))}</span>` : ''}</span>
          ${x.top ? `<b class="num mono">${h(fmtKg(x.top))}</b>` : ''}</li>`).join('')}</ul>` : '<div class="empty">Aún no hay registros en la app.</div>'}
      ${uni ? '<p class="small muted">En los ejercicios a un lado, las reps se anotan izquierdo/derecho y el récord cuenta el lado más flojo.</p>' : ''}
      ${excel ? `<h3 style="margin-top:18px;font-size:16px">Del Excel</h3><ul class="list">${excel}</ul>` : ''}
      <button class="btn ghost block" style="margin-top:14px" onclick="App.cerrarHoja()">Cerrar</button></div>`);
  }

  // Para exportar a Excel
  App.rutinaActual = rutina;
  App.guardarRutina = guardarRutina;
  App.rutinaEstado = () => !Store.get('rutina', null) ? 'la del plan de tres meses'
    : rutinaBase() < VERSION_PLAN() ? 'editada por ti, basada en la del Excel' : 'la del plan de tres meses, con tus cambios';
  App.semanaCiclo = f => semanaDe(f);
  App.entrenoFilas = () => {
    const r = rutina(), idx = {};
    r.forEach(d => d.ejercicios.forEach(e => { idx[e.id] = { dia: d.dia, nombre: e.nombre }; }));
    const all = registros(), filas = [['Fecha', 'Semana ciclo', 'Día rutina', 'Ejercicio', 'Hecho', 'Serie', 'Peso ' + App.unidadCarga(), 'Reps (izq. si es a un lado)', 'Reps der.', 'Nota']];
    Object.keys(all).sort().forEach(f => Object.entries(all[f]).forEach(([id, reg]) => {
      const info = idx[id] || { dia: '', nombre: id };
      const sets = (reg.sets || []).filter(conDatos);
      if (!sets.length) filas.push([f, reg.semana || '', info.dia, info.nombre, reg.hecho ? 'sí' : 'no', '', '', '', '', reg.nota || '']);
      sets.forEach((s, k) => filas.push([f, reg.semana || '', info.dia, info.nombre, reg.hecho ? 'sí' : 'no', k + 1, parseFloat(s.kg) || s.kg, parseFloat(s.reps) || s.reps, parseFloat(s.der) || s.der || '', k === 0 ? reg.nota || '' : '']));
    }));
    return filas;
  };
})();
