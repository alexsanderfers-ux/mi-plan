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
  // Agrega un ejercicio del plan a tu rutina editada, después de otro (o antes del cardio si ese ya no está)
  const insertarEj = (r, dia, nuevoId, trasId) => {
    const nuevo = delPlan(nuevoId);
    if (!nuevo) return r;
    return r.map(d => {
      if (d.dia !== dia || d.ejercicios.some(e => e.id === nuevoId)) return d;
      const ej = [...d.ejercicios];
      let i = ej.findIndex(e => e.id === trasId);
      if (i < 0) { const c = ej.findIndex(e => /cardio/i.test(e.nombre)); i = c >= 0 ? c - 1 : ej.length - 1; }
      ej.splice(i + 1, 0, nuevo);
      return { ...d, ejercicios: ej };
    });
  };
  const MIGRACIONES = {
    4: r => cambiarEj(r, 'v3-vie-curl', 'v2-mie-curl-predicador-maquina-metodo-3-7'), // viernes: curl con método 3/7
    // v0.9: cintura escapular (deltoide lateral, dorsal, trapecio inferior) y tríceps sobre la cabeza
    5: r => [
      ['Lunes', 'v5-lun-lateral-polea-un-brazo', 'v3-lun-cruce-poleas-un-brazo'],
      ['Martes', 'v5-mar-pullover-maquina', 'v2-mie-jalon-al-pecho-agarre-neutro'],
      ['Jueves', 'v5-jue-y-inclinado', 'v3-jue-elevacion-lateral'],
      ['Jueves', 'v5-jue-triceps-sobre-cabeza-rodillas', 'v3-jue-triceps-polea'],
      ['Viernes', 'v5-vie-jalon-un-brazo', 'v3-vie-remo'],
    ].reduce((x, [dia, id, tras]) => insertarEj(x, dia, id, tras), r),
    // v0.10: frecuencia 2 con jueves y domingo de descanso. Los ejercicios conservan su id, así que tus registros y la progresión siguen.
    6: r => moverAFrecuencia2(r),
    // v0.11: pierna más completa, con enfoque en cuádriceps y pantorrillas los dos días
    7: r => [
      ['Miércoles', 'v7-mie-prensa-pies-bajos', 'v2-vie-power-squat'],
      ['Miércoles', 'v7-mie-talones-de-pie', 'v6-mie-curl-femoral-una-pierna'],
      ['Sábado', 'v7-sab-bulgara', 'v3-sab-goblet-talones-elevados'],
      ['Sábado', 'v7-sab-extension-rodilla', 'v7-sab-bulgara'],
      ['Sábado', 'v7-sab-talones-sentado', 'v3-sab-elevacion-rodilla-polea'],
    ].reduce((x, [dia, id, tras]) => insertarEj(x, dia, id, tras), r).map(d => d.grupo !== 'Pierna y glúteo' ? d
      : { ...d, grupo: d.dia === 'Miércoles' ? 'Pierna: cuádriceps y glúteo' : d.dia === 'Sábado' ? 'Pierna: cuádriceps, isquios y glúteo' : d.grupo }),
    // v0.12: sesiones de 1 h 5 min o menos: sin cardio, remo en máquina martes y viernes, ejercicios alternados lunes y viernes, crunch en polea y abdomen bajo miércoles y sábado
    8: r => {
      r = r.map(d => ({ ...d, ejercicios: d.ejercicios.filter(e => !/cardio/i.test(e.nombre)) }));
      const tieneRemo = r.some(d => d.dia === 'Martes' && d.ejercicios.some(e => e.id === 'v8-mar-remo-maquina'));
      if (!tieneRemo) {
        const remo = delPlan('v8-mar-remo-maquina');
        r = r.map(d => {
          if (d.dia !== 'Martes') return d;
          const i = d.ejercicios.findIndex(e => e.id === 'v5-vie-jalon-un-brazo');
          return i >= 0 ? { ...d, ejercicios: d.ejercicios.map((e, k) => k === i ? remo : e) } : d;
        });
        r = insertarEj(r, 'Martes', 'v8-mar-remo-maquina', 'v5-mar-pullover-maquina');
      }
      // Abdomen para principiantes: crunch en polea al final de los dos días de pierna
      r = insertarEj(r, 'Miércoles', 'v8-mie-crunch-polea', 'v7-mie-talones-de-pie');
      r = insertarEj(r, 'Sábado', 'v8-sab-crunch-polea', 'v7-sab-talones-sentado');
      r = insertarEj(r, 'Miércoles', 'v8-mie-abdomen-bajo', 'v8-mie-crunch-polea');
      r = insertarEj(r, 'Sábado', 'v8-sab-abdomen-bajo', 'v8-sab-crunch-polea');
      return ['v3-vie-remo', 'v3-jue-elevacion-lateral', 'v5-jue-y-inclinado', 'v5-lun-lateral-polea-un-brazo', 'v5-jue-triceps-sobre-cabeza-rodillas']
        .reduce((x, id) => cambiarEj(x, id, id), r);
    },
    // v0.13: remo lineal inclinado el martes (el remo en máquina queda el viernes), pájaros sentado inclinado tríceps a un brazo en polea alta el viernes, curl inclinado el lunes y press pesado y peso muerto a 6-8
    9: r => {
      const hay = r.some(d => d.ejercicios.some(e => e.id === 'v9-mar-remo-lineal-inclinado'));
      if (!hay) {
        const nuevo = delPlan('v9-mar-remo-lineal-inclinado');
        const conMaquina = r.some(d => d.dia === 'Martes' && d.ejercicios.some(e => e.id === 'v8-mar-remo-maquina'));
        r = conMaquina ? r.map(d => d.dia !== 'Martes' ? d : { ...d, ejercicios: d.ejercicios.map(e => e.id === 'v8-mar-remo-maquina' ? nuevo : e) })
          : insertarEj(r, 'Martes', 'v9-mar-remo-lineal-inclinado', 'v5-mar-pullover-maquina');
      }
      // Viernes: extensión de tríceps a un brazo en polea alta en lugar de la extensión en polea, alternada con los pájaros
      if (!r.some(d => d.ejercicios.some(e => e.id === 'v9-vie-triceps-un-brazo-polea-alta'))) {
        r = r.some(d => d.ejercicios.some(e => e.id === 'v3-jue-triceps-polea'))
          ? cambiarEj(r, 'v3-jue-triceps-polea', 'v9-vie-triceps-un-brazo-polea-alta')
          : insertarEj(r, 'Viernes', 'v9-vie-triceps-un-brazo-polea-alta', 'v3-pajaros-una-mano-vie');
      }
      // Lunes: curl inclinado con mancuernas en lugar del press declinado (más bíceps)
      if (!r.some(d => d.ejercicios.some(e => e.id === 'v9-lun-curl-inclinado'))) {
        r = r.map(d => d.dia !== 'Lunes' ? d : { ...d, ejercicios: d.ejercicios.filter(e => e.id !== 'v3-lun-press-declinado-mancuernas'),
          grupo: d.grupo === 'Empuje: pecho, hombro, tríceps' ? 'Empuje: pecho, hombro, tríceps y bíceps' : d.grupo });
        r = insertarEj(r, 'Lunes', 'v9-lun-curl-inclinado', 'v5-jue-triceps-sobre-cabeza-rodillas');
      }
      // Fuerza: press pesado del viernes y peso muerto del sábado a 6-8 reps
      return ['v3-vie-remo', 'v3-pajaros-una-mano', 'v3-pajaros-una-mano-vie', 'v3-jue-press-mancuernas-pesado', 'v3-sab-peso-muerto'].reduce((x, id) => cambiarEj(x, id, id), r);
    },
    // v0.16: básicos pesados a 4-6 reps (press plano, remo lineal inclinado, Power Squat, press pesado, peso muerto) y face pull + curl araña alternados
    10: r => ['v2-sab-press-plano-con-mancuernas', 'v9-mar-remo-lineal-inclinado', 'v2-vie-power-squat', 'v3-jue-press-mancuernas-pesado', 'v3-sab-peso-muerto', 'v3-mar-face-pull', 'v3-mar-curl-arana-polea']
      .reduce((x, id) => cambiarEj(x, id, id), r)
      // el pesado va primero el martes, con energía fresca
      .map(d => { if (d.dia !== 'Martes') return d; const ej = [...d.ejercicios], i = ej.findIndex(e => e.id === 'v9-mar-remo-lineal-inclinado'); if (i > 0) ej.unshift(ej.splice(i, 1)[0]); return { ...d, ejercicios: ej }; }),
  };
  // Pasa tu rutina editada a frecuencia 2 sin perder tus cambios: el jueves descansa y su trabajo va al viernes (torso)
  function moverAFrecuencia2(r) {
    const esCardio = e => /cardio/i.test(e.nombre);
    const antesDelCardio = (dia, e, trasId) => {
      if (!dia || dia.ejercicios.some(x => x.id === e.id)) return;
      let i = dia.ejercicios.findIndex(x => x.id === trasId);
      if (i < 0) { const c = dia.ejercicios.findIndex(esCardio); i = c >= 0 ? c - 1 : dia.ejercicios.length - 1; }
      dia.ejercicios.splice(i + 1, 0, e);
    };
    r = r.map(x => ({ ...x, ejercicios: [...x.ejercicios] }));
    const [L, M, X, J, V] = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'].map(n => r.find(x => x.dia === n));
    if (!J || !V || !J.ejercicios.length) return r;
    const sacar = (dia, id) => { const i = dia.ejercicios.findIndex(e => e.id === id); return i >= 0 ? dia.ejercicios.splice(i, 1)[0] : null; };
    // Tríceps sobre la cabeza pasa al lunes; jalón a un brazo pasa al martes
    const tsc = sacar(J, 'v5-jue-triceps-sobre-cabeza-rodillas'); if (tsc) antesDelCardio(L, tsc, 'v5-lun-lateral-polea-un-brazo');
    const jub = sacar(V, 'v5-vie-jalon-un-brazo'); if (jub) antesDelCardio(M, jub, 'v5-mar-pullover-maquina');
    const fem = delPlan('v6-mie-curl-femoral-una-pierna');
    if (fem && X && !X.ejercicios.some(e => norm(e.nombre) === norm(fem.nombre))) antesDelCardio(X, fem, 'v2-vie-extension-cuadriceps');
    // Viernes torso: el orden del plan primero; lo que agregaste tú, después; un solo cardio al final
    const juntos = J.ejercicios.concat(V.ejercicios);
    const cardio = V.ejercicios.find(esCardio) || J.ejercicios.find(esCardio);
    const orden = (window.DATA.rutina.find(x => x.dia === 'Viernes') || { ejercicios: [] }).ejercicios.map(e => e.id);
    const delOrden = orden.map(id => juntos.find(e => e.id === id)).filter(e => e && !esCardio(e));
    const tuyos = juntos.filter(e => !esCardio(e) && !orden.includes(e.id));
    V.ejercicios = delOrden.concat(tuyos, cardio ? [cardio] : []);
    V.grupo = 'Torso: pecho, espalda, hombro y brazos';
    J.ejercicios = []; J.grupo = 'Descanso';
    return r;
  }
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
  /* ---------- Semana de descarga ----------
     Desde que empieza tu plan, la semana 8 es más ligera y luego una de cada 7 (semanas 15, 22, 29…):
     6 semanas fuertes y 1 suave para recuperar articulaciones y seguir subiendo. */
  function numSemanaPlan(f) {
    const d = Math.floor((parse(f) - parse(App.planInicio())) / (7 * 864e5));
    return d < 0 ? 0 : d + 1;
  }
  function esDescargaPlan(f) { const n = numSemanaPlan(f); return n >= 8 && (n - 8) % 7 === 0; }
  const saltadas = () => Store.get('descargaSaltada', {});
  function esDescarga(f) { return esDescargaPlan(f) && !saltadas()[App.lunesDe(f)]; }
  App.esDescarga = esDescarga;
  function proximaDescarga(f) {
    let n = numSemanaPlan(f); if (!n) return null;
    let k = n <= 8 ? 8 : 8 + Math.ceil((n - 8) / 7) * 7;
    return App.sumarDias(App.planInicio(), (k - 1) * 7);
  }
  // Series del día: las del plan más las que agregues con "+ Serie"
  function seriesDia(e, reg, sem) {
    let p = parseSeries(e.series, sem);
    // Semana de descarga: una serie menos (3 → 2, 2 bloques 3/7 → 1)
    if (esDescarga(fecha) && p.n > 1) p = { ...p, n: p.n - 1, reps: p.reps.slice(0, p.n - 1) };
    const extra = Math.max(0, +(reg && reg.extra) || 0);
    if (!p.n || !extra) return p;
    const ult = p.reps[p.reps.length - 1];
    return { ...p, n: p.n + extra, reps: p.reps.concat(Array(extra).fill(ult)), base: p.n };
  }
  const nDe = (e, reg) => seriesDia(e, reg, semanaDe(fecha)).n;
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
  // Sesiones hechas antes de hoy: con reps anotadas o marcadas con el visto aunque no se escribiera nada
  function sesionesHechas(ids, antesDe) {
    const all = registros(), out = [];
    // Las sesiones de una semana de descarga no cuentan para subir la meta
    Object.keys(all).filter(f => f < antesDe && !esDescarga(f)).sort().forEach(f => ids.forEach(id => {
      const r = all[f][id];
      if (r && (r.hecho || (r.sets || []).some(s => repsDe(s)))) out.push({ fecha: f, id, sets: r.sets || [] });
    }));
    return out;
  }
  // Progresión de 8 a 12: cada sesión completada sube la meta 1 rep; al llegar arriba, sube el peso y vuelve abajo.
  // Si anotaste reps, cuenta lo que hiciste; si solo marcaste el visto, cuenta como meta cumplida.
  function sugerencia(e, rep) {
    const base = sugerenciaNormal(e, rep);
    if (!base || !esDescarga(fecha)) return base;
    const kgD = base.kg ? Math.max(paso(), Math.round(base.kg * 0.6 / paso()) * paso()) : '';
    const lo = (rango(rep) || [base.reps])[0];
    return { kg: kgD, reps: lo, txt: `Semana de descarga: ${kgD ? 'usa ' + fmtKg(kgD) + ' (cerca del 60%) y ' : ''}haz ${lo} reps cómodas, sin llegar al fallo. La próxima semana vuelves a tu peso.` };
  }
  function sugerenciaNormal(e, rep) {
    const rg = rango(rep);
    if (!rg) return null;
    const [lo, hi] = rg, hechas = sesionesHechas(idsDe(e), fecha);
    if (!hechas.length) return { kg: '', reps: lo, txt: `Primera vez: busca un peso con el que llegues a ${lo} reps a 1 o 2 del fallo.` };
    let meta = lo, kgMeta = 0, sube = false, conVisto = false;
    hechas.forEach(ses => {
      const sets = ses.sets.filter(s => repsDe(s));
      const top = Math.max(0, ...ses.sets.map(s => num(s.kg))) || kgMeta;
      conVisto = !sets.length;
      // Reps logradas esa sesión: las anotadas (la peor serie con el peso más alto) o la meta si solo marcaste el visto
      let logro = meta;
      if (sets.length) {
        const tk = Math.max(0, ...sets.map(s => num(s.kg))), arriba = sets.filter(s => num(s.kg) === tk);
        logro = Math.min(...arriba.map(repsDe));
      }
      if (logro >= hi && top) { kgMeta = +(top + paso()).toFixed(1); meta = lo; sube = true; }
      else if (logro >= hi) { kgMeta = 0; meta = hi; sube = false; }
      else { kgMeta = top; meta = Math.min(hi, Math.max(lo, logro + 1)); sube = false; }
    });
    const kg = kgMeta || '';
    if (sube) return { kg, reps: lo, sube: true, txt: `Llegaste a ${hi} en todas: sube a ${fmtKg(kg)} y vuelve a ${lo}.` };
    if (meta >= hi && !kg) return { kg: '', reps: hi, txt: `Llegaste a ${hi}: sube el peso y vuelve a ${lo}, o agrega lastre.` };
    const extra = conVisto ? ' La sesión pasada la marcaste hecha, así que subí 1.' : '';
    return { kg, reps: meta, txt: `${kg ? 'Mismo peso: b' : 'B'}usca ${meta} reps en cada serie.${extra}` };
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
             ${d.ejercicios.length && esDescargaPlan(fecha) ? (esDescarga(fecha)
               ? `<div class="kind-note" style="margin-top:12px"><b>Semana de descarga.</b> Hoy haces una serie menos con cerca del 60% del peso y sin llegar al fallo. Tu progresión no baja: la próxima semana vuelves a tu peso.
                  <div style="margin-top:8px"><button class="btn ghost small" id="saltar-descarga">Esta semana entreno normal</button></div></div>`
               : `<div class="small muted" style="margin-top:10px">Esta semana tocaba descarga y elegiste entrenar normal. <button class="btn ghost small" id="volver-descarga">Hacer la descarga</button></div>`) : ''}
             ${d.ejercicios.length && !esDescargaPlan(fecha) && proximaDescarga(fecha) ? `<div class="small muted" style="margin-top:8px">Próxima semana de descarga: desde el ${fechaCorta(proximaDescarga(fecha))}.</div>` : ''}
             ${d.ejercicios.length ? `<div class="bar" style="margin-top:10px"><div class="fill" style="width:${hechos / d.ejercicios.length * 100}%;background:var(--ok)"></div></div>
               <div class="resumen-dia" id="resumen-dia">${resumenDia(d)}</div>`
               : '<p class="small" style="margin:10px 0 0">Día de descanso. Caminar o estirar suma, pero no hace falta registrar nada.</p>'}`}
      </div>

      ${!editando && d.ejercicios.some(e => parseSeries(e.series, sem).n) ? '<div class="small muted" style="margin:0 4px 10px">Cada sesión empieza con las reps vacías: el número gris es tu meta y sube 1 cada vez que completas el ejercicio, hasta el tope de su rango (12, o 6 en los pesados). El peso se queda puesto de la vez pasada. Al llenar las reps de todas las series, el ejercicio se marca solo.</div>' : ''}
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
    const sd = $('#saltar-descarga', main); if (sd) sd.onclick = () => { const x = saltadas(); x[App.lunesDe(fecha)] = true; Store.set('descargaSaltada', x); App.ir('entreno'); App.toast('Esta semana entrenas normal'); };
    const vd = $('#volver-descarga', main); if (vd) vd.onclick = () => { const x = saltadas(); delete x[App.lunesDe(fecha)]; Store.set('descargaSaltada', x); App.ir('entreno'); };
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
      reg.hecho = !reg.hecho;
      // Al marcar hecho, guarda el peso que se ve en cada serie (las reps solo si las escribiste)
      if (reg.hecho) main.querySelectorAll(`[data-set^="${id}:"][data-set$=":kg"]`).forEach(x => {
        const k = +x.dataset.set.split(':')[1];
        while (reg.sets.length <= k) reg.sets.push({ kg: '', reps: '' });
        if (!reg.sets[k].kg && x.value.trim()) reg.sets[k].kg = x.value.trim();
      });
      setRegistro(fecha, id, reg); App.ir('entreno');
    });
    main.querySelectorAll('[data-set]').forEach(inp => inp.onchange = () => {
      const [id, k, campo] = inp.dataset.set.split(':');
      const ej = d.ejercicios.find(e => e.id === id), reg = registro(fecha, id), n = nDe(ej, reg);
      while (reg.sets.length < Math.max(n, +k + 1)) reg.sets.push({ kg: '', reps: '' });
      const antes = marcasRP(ej, reg.sets);
      reg.sets[+k][campo] = inp.value.trim();
      // Reps sin peso: toma el de la serie de arriba o, en la primera, el que muestra la casilla
      if (campo !== 'kg' && inp.value.trim() && !reg.sets[+k].kg) {
        const cas = main.querySelector(`[data-set="${id}:${k}:kg"]`);
        const kg = (cas && cas.value.trim()) || (+k > 0 ? reg.sets[+k - 1].kg : '');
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
      const id = inp.dataset.set.split(':')[0], ej = d.ejercicios.find(e => e.id === id), n = nDe(ej, registro(fecha, id));
      const val = (k, c) => { const x = main.querySelector(`[data-set="${id}:${k}:${c}"]`); return x ? x.value.trim() : ''; };
      const sets = Array.from({ length: n }, (_, k) => ({ reps: val(k, 'reps'), der: val(k, 'der') }));
      if (!registro(fecha, id).hecho && tablaLlena(ej, sets, n)) tAuto = setTimeout(() => { if (document.activeElement === inp) inp.blur(); }, 1200);
    }));
    main.querySelectorAll('[data-usar]').forEach(b => b.onclick = () => {
      const id = b.dataset.usar, ej = d.ejercicios.find(e => e.id === id), reg = registro(fecha, id), n = nDe(ej, reg), kg = b.dataset.kg;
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
      const pg = main.querySelector(`[data-prog="${ej.id}"]`); if (pg) { const t = progresoTxt(ej, reg.sets); pg.textContent = t.txt; pg.className = 'prog ' + t.cls; }
      const rs = main.querySelector('#resumen-dia'); if (rs) rs.innerHTML = resumenDia(d);
      if (nuevo >= 0) { const s = reg.sets[nuevo]; App.toast(`Récord personal: ${s.kg ? fmtKg(num(s.kg)) + ' × ' : ''}${repsDe(s)} reps`); }
    }
    main.querySelectorAll('[data-mas]').forEach(b => b.onclick = () => {
      const id = b.dataset.mas, reg = registro(fecha, id);
      reg.extra = (+reg.extra || 0) + 1; setRegistro(fecha, id, reg); App.ir('entreno');
      setTimeout(() => { const ej = d.ejercicios.find(e => e.id === id), k = nDe(ej, reg) - 1, x = main.querySelector(`[data-set="${id}:${k}:reps"]`); x && x.focus(); }, 50);
    });
    main.querySelectorAll('[data-menos]').forEach(b => b.onclick = () => {
      const id = b.dataset.menos, ej = d.ejercicios.find(e => e.id === id), reg = registro(fecha, id);
      if (!(+reg.extra > 0)) return;
      const previo = JSON.parse(JSON.stringify(reg)), k = nDe(ej, reg) - 1, quitada = reg.sets[k];
      reg.extra = +reg.extra - 1; reg.sets = reg.sets.slice(0, k); setRegistro(fecha, id, reg); App.ir('entreno');
      if (conDatos(quitada)) App.toast('Serie quitada', { texto: 'Deshacer', fn: () => { setRegistro(fecha, id, previo); App.ir('entreno'); } });
    });
    main.querySelectorAll('[data-nota]').forEach(inp => inp.onchange = () => {
      const id = inp.dataset.nota, reg = registro(fecha, id); reg.nota = inp.value.trim(); setRegistro(fecha, id, reg);
    });
    main.querySelectorAll('[data-hist]').forEach(b => b.onclick = () => historial(d.ejercicios.find(e => e.id === b.dataset.hist)));
  });

  // Volumen = peso × reps (en ejercicios a un lado se suman los dos lados)
  const volumen = sets => (sets || []).reduce((a, s) => a + num(s.kg) * (num(s.reps) + num(s.der)), 0);
  function resumenDia(d) {
    let series = 0, vol = 0, ejs = 0;
    d.ejercicios.forEach(e => {
      const sets = (registro(fecha, e.id).sets || []).filter(s => s.reps || s.der);
      if (sets.length) ejs++;
      series += sets.length; vol += volumen(sets);
    });
    if (!series) return `<span class="muted">${fecha === hoy() ? 'Hoy' : 'Este día'} aún no hay series anotadas.</span>`;
    return `<span><b class="mono">${series}</b> serie${series === 1 ? '' : 's'}</span><span><b class="mono">${ejs}</b> ejercicio${ejs === 1 ? '' : 's'}</span>`
      + (vol ? `<span>Volumen <b class="mono">${App.fmt(Math.round(vol), 0)}</b> ${App.unidadCarga()}</span>` : '');
  }
  // Cómo va hoy frente a la sesión anterior del mismo ejercicio
  function progresoTxt(e, sets) {
    const prev = sesiones(idsDe(e), fecha).pop(), hoySets = (sets || []).filter(s => repsDe(s));
    if (!prev || !hoySets.length) return { txt: '', cls: '' };
    const top = ss => Math.max(0, ...ss.map(s => num(s.kg))), pa = prev.sets.filter(s => repsDe(s));
    const kh = top(hoySets), kp = top(pa);
    if (kh && kp && kh !== kp) {
      const dlt = +(kh - kp).toFixed(1);
      return { txt: `${dlt > 0 ? '+' : ''}${fmtKg(dlt)} frente a la sesión anterior`, cls: dlt > 0 ? 'sube' : 'baja' };
    }
    const rh = hoySets.reduce((a, s) => a + repsDe(s), 0), rp = pa.slice(0, hoySets.length).reduce((a, s) => a + repsDe(s), 0);
    if (rh > rp) return { txt: `+${rh - rp} rep${rh - rp === 1 ? '' : 's'} frente a la sesión anterior`, cls: 'sube' };
    if (rh === rp) return { txt: 'Igual que la sesión anterior', cls: '' };
    return { txt: `${rh - rp} reps frente a la sesión anterior`, cls: 'baja' };
  }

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
    const { n, reps, porSemana, m37, base } = seriesDia(e, reg, sem);
    const prog = n ? progresoTxt(e, reg.sets) : { txt: '', cls: '' };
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
          // Sesión nueva: las reps empiezan vacías (con la meta en gris) y el peso se queda puesto
          const kgSigue = (sug && sug.sube && sug.kg) || ps.kg || (sug && sug.kg) || (k > 0 && prev && prev.sets[0] && prev.sets[0].kg) || '';
          return `<div class="tr">
            <span class="sn mono">${m37 ? 'B' : ''}${k + 1}</span>
            <span class="meta mono">${base && k >= base ? 'extra' : h(String(rep).replace(/\s*c\/lado/i, ''))}</span>
            <input type="number" inputmode="decimal" step="0.5" placeholder="—" value="${h(s.kg || kgSigue)}" data-set="${e.id}:${k}:kg" aria-label="Peso serie ${k + 1} en ${u}">
            <input type="number" inputmode="numeric" placeholder="${h(String((sug && sug.reps) || ps.reps || parseInt(rep) || ''))}" value="${h(s.reps || '')}" data-set="${e.id}:${k}:reps" aria-label="Reps serie ${k + 1}${uni ? ' lado izquierdo' : ''}">
            ${uni ? `<input type="number" inputmode="numeric" placeholder="${h(String((sug && sug.reps) || ps.der || parseInt(rep) || ''))}" value="${h(s.der || '')}" data-set="${e.id}:${k}:der" aria-label="Reps serie ${k + 1} lado derecho">` : ''}
            <span class="rp mono" data-rp="${e.id}:${k}" title="${m ? 'Récord personal' : ''}">${m ? 'RP' : ''}</span>
          </div>`;
        }).join('')}
        ${uni ? `<div class="lados mono" data-lados="${e.id}">${h(txtLados(difLados(reg.sets || [])))}</div>` : ''}
      </div>
      <div class="row ej-pie">
        <span class="prog ${prog.cls} grow" data-prog="${e.id}">${h(prog.txt)}</span>
        ${base ? `<button class="btn ghost small" data-menos="${e.id}" aria-label="Quitar la última serie extra">− Serie</button>` : ''}
        <button class="btn ghost small" data-mas="${e.id}" aria-label="Agregar una serie">＋ Serie</button>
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
    const graf = grafica(ses);
    const excel = (e.historial || []).map((x, i) => x == null || x === '' ? '' : `<li><span class="grow">Semana ${i + 1} (Excel)</span><b class="num mono">${h(x)} ${u}</b></li>`).join('');
    App.hoja(`<div class="bru"><h3>${h(e.nombre)}</h3>
      <p class="small muted mono" style="margin-top:-6px">${h(e.series || '')}</p>
      ${mej.top ? `<div class="marca"><div class="mono small">MEJOR MARCA</div>
        <div class="mono marca-v">${mej.top.kg ? h(fmtKg(mej.top.kg)) + ' × ' : ''}${mej.top.r} reps</div>
        <div class="small muted">${h(fechaLarga(mej.top.fecha))}${mej.kg && mej.kg !== mej.top.kg ? ` · peso más alto: ${h(fmtKg(mej.kg))}` : ''}</div></div>` : ''}
      ${graf}
      ${filas.length ? `<ul class="list">${filas.map(x => `<li><span class="grow">${fechaLarga(x.fecha)}${x.rp ? ' <span class="rp-tag mono">RP</span>' : ''}<br>
          <span class="small muted mono">${h(setsTxt(x.sets))}</span>${x.lados != null ? `<br><span class="small mono">${h(txtLados(x.lados))}</span>` : ''}</span>
          ${x.top ? `<b class="num mono">${h(fmtKg(x.top))}</b>` : ''}</li>`).join('')}</ul>` : '<div class="empty">Aún no hay registros en la app.</div>'}
      ${uni ? '<p class="small muted">En los ejercicios a un lado, las reps se anotan izquierdo/derecho y el récord cuenta el lado más flojo.</p>' : ''}
      ${excel ? `<h3 style="margin-top:18px;font-size:16px">Del Excel</h3><ul class="list">${excel}</ul>` : ''}
      <button class="btn ghost block" style="margin-top:14px" onclick="App.cerrarHoja()">Cerrar</button></div>`);
  }

  // Línea de progreso: peso más alto de cada sesión (o reps si es con tu peso)
  function grafica(ses) {
    const pts = ses.map(x => {
      const ss = x.sets.filter(s => repsDe(s));
      const kg = Math.max(0, ...ss.map(s => num(s.kg)));
      return { f: x.fecha, v: kg || Math.max(0, ...ss.map(repsDe)), kg: !!kg };
    }).filter(p => p.v);
    if (pts.length < 2) return '';
    const conKg = pts.some(p => p.kg), datos = conKg ? pts.filter(p => p.kg) : pts;
    if (datos.length < 2) return '';
    const W = 320, H = 120, P = 14, vs = datos.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), rg = hi - lo || 1;
    const x = i => P + i * (W - 2 * P) / (datos.length - 1), y = v => H - P - (v - lo) / rg * (H - 2 * P);
    const linea = datos.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const u = conKg ? App.unidadCarga() : 'reps', ini = datos[0], fin = datos[datos.length - 1], dlt = +(fin.v - ini.v).toFixed(1);
    return `<div class="graf"><div class="row between small"><span class="muted">Progreso (${conKg ? 'peso más alto' : 'reps'} por sesión)</span>
      <b class="mono ${dlt > 0 ? 'txt-sube' : ''}">${dlt > 0 ? '+' : ''}${App.fmt(dlt, dlt % 1 ? 1 : 0)} ${u}</b></div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Progreso de ${ini.v} a ${fin.v} ${u}">
        <polyline points="${linea}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
        ${datos.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>`).join('')}
      </svg>
      <div class="row between small muted mono"><span>${h(fechaCorta(ini.f))} · ${App.fmt(ini.v, ini.v % 1 ? 1 : 0)}</span><span>${h(fechaCorta(fin.f))} · ${App.fmt(fin.v, fin.v % 1 ? 1 : 0)}</span></div></div>`;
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
      const info = idx[id] || { dia: '', nombre: (window.DATA.rutinaRetirados || {})[id] || id };
      const sets = (reg.sets || []).filter(conDatos);
      if (!sets.length) filas.push([f, reg.semana || '', info.dia, info.nombre, reg.hecho ? 'sí' : 'no', '', '', '', '', reg.nota || '']);
      sets.forEach((s, k) => filas.push([f, reg.semana || '', info.dia, info.nombre, reg.hecho ? 'sí' : 'no', k + 1, parseFloat(s.kg) || s.kg, parseFloat(s.reps) || s.reps, parseFloat(s.der) || s.der || '', k === 0 ? reg.nota || '' : '']));
    }));
    return filas;
  };
})();
