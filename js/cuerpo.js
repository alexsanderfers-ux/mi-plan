/* Dentro de ENTRENO: Simetría (variantes de pectoral y registro de piernas) y Recuperación (tapete, arena, sandalias) */
(function () {
  const { $, h, hoy, parse, sumarDias, lunesDe, fechaLarga, fechaCorta } = App;

  /* ---------- Pestañas internas de Entreno ---------- */
  const VISTAS = [['rutina', 'Rutina'], ['simetria', 'Simetría'], ['recuperacion', 'Recuperación']];
  App.vistaEntreno = () => Store.get('entrenoVista', 'rutina');
  App.segEntreno = () => `<div class="seg" id="ent-vista" style="margin-bottom:12px">${VISTAS.map(([k, l]) => `<button data-v="${k}" class="${k === App.vistaEntreno() ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  App.bindSegEntreno = main => main.querySelectorAll('#ent-vista [data-v]').forEach(b => b.onclick = () => { Store.set('entrenoVista', b.dataset.v); App.ir('entreno'); });
  App.cuerpo = (main, vista) => (vista === 'simetria' ? simetria : recuperacion)(main);

  /* =================== SIMETRÍA =================== */
  const REGLA = 'Empieza siempre por el lado izquierdo, iguala las repeticiones con el derecho y, si hace falta, una serie extra solo con el izquierdo.';
  const VARIANTES = [
    { nombre: 'Press con mancuerna a un brazo', zona: 'Pectoral (medio)', series: '3×8-12 c/lado', clave: 'Empieza por el izquierdo' },
    { nombre: 'Press inclinado con mancuerna a un brazo', zona: 'Pectoral superior', series: '3×8-12 c/lado', clave: 'Empieza por el izquierdo' },
    { nombre: 'Press declinado con mancuernas', zona: 'Pectoral inferior', series: '3×8-12', clave: 'Bajada lenta, codos a 45°' },
    { nombre: 'Fondos inclinados al frente', zona: 'Pectoral inferior', series: '3×8-12', clave: 'Torso adelante, sin bajar de más' },
    { nombre: 'Cruce de poleas de arriba hacia abajo a un brazo', zona: 'Pectoral inferior', series: '3×10-12 c/lado', clave: 'Empieza por el izquierdo' },
  ];
  const PISTAS = [
    ['Extensión de rodilla a una pierna', 'Frente del muslo (cuádriceps)'],
    ['Curl femoral a una pierna', 'Atrás del muslo (isquiotibiales)'],
    ['Hip thrust o puente a una pierna', 'Glúteo'],
    ['Prensa unilateral o step up', 'Cuádriceps y glúteo juntos'],
    ['Elevación de talones a una pierna', 'Pantorrilla'],
  ];
  const ZONAS = ['No sé aún', 'Frente del muslo', 'Atrás del muslo', 'Interior del muslo', 'Glúteo', 'Cadera', 'Pantorrilla'];
  const COMO = ['A la vista o al medir', 'En la fuerza (reps o peso)', 'En cómo siento el músculo'];
  const notas = () => Store.get('simetria', []);

  function simetria(main) {
    const r = App.rutinaActual();
    const lista = notas().slice().reverse();
    main.innerHTML = App.segEntreno() + `
      <div class="card"><h2>Regla de simetría</h2>
        <p style="margin:0">${REGLA}</p>
        <p class="small muted" style="margin:8px 0 0">Vale para todo ejercicio con mancuerna o polea a una mano. Lado a trabajar: <b>pecho, espalda y hombro izquierdos</b>.</p>
      </div>

      <h3 class="sec-sub">Variantes para pectoral</h3>
      <div class="card" style="padding:4px 16px">
        <ul class="list">${VARIANTES.map((v, i) => `<li><span class="grow"><b>${h(v.nombre)}</b><br><span class="small muted">${h(v.zona)} · ${h(v.series)}</span></span>
          <button class="btn ghost small" data-var="${i}">Agregar</button></li>`).join('')}</ul>
      </div>
      <p class="small muted" style="margin:-6px 4px 14px">"Agregar" la suma al día de la rutina que elijas, con la regla de simetría como clave técnica.</p>

      <h3 class="sec-sub">Piernas: ¿qué notas?</h3>
      <div class="card">
        <p class="small muted" style="margin-top:0">Para encontrar el músculo, haz estos ejercicios a una pierna con el mismo peso y compara repeticiones. Donde más difieran el izquierdo y el derecho, ahí está la pista.</p>
        <table class="doc-t" style="margin-bottom:14px"><tr><th>Ejercicio a una pierna</th><th>Músculo que más trabaja</th></tr>
          ${PISTAS.map(([e, m]) => `<tr><td>${h(e)}</td><td>${h(m)}</td></tr>`).join('')}</table>
        <form id="f-pierna">
          <div class="grid2">
            <label class="field"><span>Zona</span><select name="zona">${ZONAS.map(z => `<option>${h(z)}</option>`).join('')}</select></label>
            <label class="field"><span>Lado más débil o pequeño</span><select name="lado"><option>No sé</option><option>Izquierdo</option><option>Derecho</option></select></label>
          </div>
          <label class="field"><span>Cómo lo notas</span><select name="como">${COMO.map(c => `<option>${h(c)}</option>`).join('')}</select></label>
          <label class="field"><span>Ejercicio donde lo notaste (opcional)</span><input type="text" name="ejercicio" placeholder="Ej.: prensa unilateral, 12 vs 9 reps"></label>
          <div class="grid2">
            <label class="field"><span>Muslo izquierdo (cm)</span><input type="number" step="0.1" inputmode="decimal" name="izq"></label>
            <label class="field"><span>Muslo derecho (cm)</span><input type="number" step="0.1" inputmode="decimal" name="der"></label>
          </div>
          <label class="field"><span>Nota</span><textarea name="nota" placeholder="Qué sentiste, en qué parte del muslo, a qué hora…"></textarea></label>
          <button class="btn block">Guardar lo que noté</button>
        </form>
        <p class="small muted" style="margin:10px 0 0">Mide los dos muslos a la misma altura, por ejemplo a 15 cm sobre la rodilla. Si aparece dolor, hormigueo o la diferencia crece, una consulta con un fisioterapeuta ayuda.</p>
      </div>
      ${lista.length ? `<div class="card"><h2>Lo que has notado</h2><ul class="list">${lista.map((n, k) => `<li><span class="grow"><b>${fechaCorta(n.fecha)}</b> · ${h(n.zona)} · lado ${h(n.lado.toLowerCase())}<br><span class="small muted">${h([n.como, n.ejercicio, n.izq && n.der ? `muslo izq ${n.izq} cm, der ${n.der} cm` : '', n.nota].filter(Boolean).join(' · '))}</span></span>
        <button class="del" data-borrar="${lista.length - 1 - k}" aria-label="Borrar">×</button></li>`).join('')}</ul></div>` : ''}`;

    App.bindSegEntreno(main);
    main.querySelectorAll('[data-var]').forEach(b => b.onclick = () => elegirDia(VARIANTES[+b.dataset.var], r));
    $('#f-pierna', main).onsubmit = e => {
      e.preventDefault();
      const f = e.target.elements;
      const n = { fecha: hoy(), zona: f.zona.value, lado: f.lado.value, como: f.como.value, ejercicio: f.ejercicio.value.trim(), izq: f.izq.value, der: f.der.value, nota: f.nota.value.trim() };
      Store.set('simetria', notas().concat(n)); App.toast('Guardado'); App.ir('entreno');
    };
    main.querySelectorAll('[data-borrar]').forEach(b => b.onclick = () => {
      const l = notas(), i = +b.dataset.borrar, q = l.splice(i, 1)[0]; Store.set('simetria', l); App.ir('entreno');
      App.toast('Nota borrada', { texto: 'Deshacer', fn: () => { const x = notas(); x.splice(i, 0, q); Store.set('simetria', x); App.ir('entreno'); } });
    });
  }

  function elegirDia(v, r) {
    App.hoja(`<h3>${h(v.nombre)}</h3><p class="small muted" style="margin-top:-6px">¿A qué día de tu rutina lo agrego?</p>
      <ul class="food-list">${r.map((d, i) => `<li><button data-dia="${i}"><span><span class="fname">${h(d.dia)}</span><br><span class="fsub">${h(d.grupo)}</span></span></button></li>`).join('')}</ul>
      <button class="btn ghost block" style="margin-top:8px" onclick="App.cerrarHoja()">Cancelar</button>`, sh => {
      sh.querySelectorAll('[data-dia]').forEach(b => b.onclick = () => {
        const rr = App.rutinaActual(), i = +b.dataset.dia;
        rr[i].ejercicios.push({ id: 'e' + Date.now().toString(36), nombre: v.nombre, series: v.series, clave: v.clave, historial: [] });
        Store.set('rutina', rr); Store.set('rutinaVersion', window.DATA.rutinaVersion || 1);
        App.cerrarHoja(); App.toast(`${v.nombre} agregado al ${rr[i].dia.toLowerCase()}`);
      });
    });
  }

  /* =================== RECUPERACIÓN =================== */
  const COSAS = [
    { id: 'tapete', titulo: 'Tapete de piedritas para la espalda', min: 8, cuando: 'Plan: mes 1',
      puntos: [['Medida', '190 x 70 cm, espuma EVA de 8 a 10 mm, lona resistente y base antideslizante.'],
        ['Piedritas', 'en bolsillos cosidos, solo en franjas de espalda y glúteos, con tela lisa entre franjas para enrollarlo. Pocas canicas, porque pesan; las bolas de madera pesan menos.'],
        ['Cómo', 'acostado boca arriba de 5 a 10 minutos, respirando lento.'],
        ['Cuidado', 'nada de piedras bajo la columna, las costillas o las caderas.']] },
    { id: 'arena', titulo: 'Piscina de arena', min: 8, cuando: 'Plan: mes 2 o 3',
      puntos: [['Medida', '100 x 60 cm como mínimo, con 15 a 20 cm de arena de río limpia, apenas húmeda.'],
        ['Cómo', 'descalzo, para tu Taichi o solo caminando en el sitio.'],
        ['Empieza', 'con 5 a 10 minutos y sube poco a poco.'],
        ['Barato', 'una tina con arena sirve para empezar.']] },
    { id: 'sandalias', titulo: 'Sandalias de presión, ligeras', min: 15, cuando: 'Alternativa a la arena',
      puntos: [['Qué buscar', 'suela con relieves o puntos de masaje, livianas y de tu talla exacta.'],
        ['Cómo', 'en casa, de 10 a 15 minutos al principio, y sube de a poco.'],
        ['Cuidado', 'si te molestan o te dejan marcas que duelen, quítatelas y vuelve a menos tiempo.']] },
  ];
  let t = { id: null, cosa: null, restante: 0 };
  let wake = null;
  const log = () => Store.get('bienestar', {});
  const minHoy = (id, f = hoy()) => ((log()[f] || {})[id]) || 0;
  function sumar(id, m, f = hoy()) { const all = log(); all[f] = all[f] || {}; all[f][id] = (all[f][id] || 0) + m; Store.set('bienestar', all); }
  function minSemana(id) { const ini = lunesDe(hoy()); let n = 0; for (let i = 0; i < 7; i++) n += minHoy(id, sumarDias(ini, i)); return n; }
  const tengo = () => Store.get('bienestarTengo', {});
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  function recuperacion(main) {
    const tg = tengo();
    main.innerHTML = App.segEntreno() + COSAS.map(c => {
      const activo = t.cosa === c.id;
      return `<section class="card">
        <div class="row between" style="align-items:flex-start"><h2 style="margin:0">${h(c.titulo)}</h2><span class="fase" style="flex:none">${h(c.cuando)}</span></div>
        <ul class="puntos" style="margin:10px 0">${c.puntos.map(([b, x]) => `<li><b>${h(b)}:</b> ${h(x)}</li>`).join('')}</ul>
        <div class="seg" style="margin-bottom:10px">
          <button data-tengo="${c.id}:0" class="${tg[c.id] ? '' : 'on'}">Aún no lo tengo</button>
          <button data-tengo="${c.id}:1" class="${tg[c.id] ? 'on' : ''}">Ya lo tengo</button>
        </div>
        ${tg[c.id] ? `<div class="row">
          <button class="btn ${activo ? 'acento' : 'ghost'} small grow" data-t="${c.id}"><span id="t-${c.id}" class="num">${activo ? (t.id ? '❚❚ ' : '▶ ') + mmss(t.restante) : '▶ ' + mmss(c.min * 60)}</span></button>
          <button class="btn ghost small" data-mas="${c.id}">＋5 min</button>
        </div>
        <p class="small muted" style="margin:8px 0 0">Hoy: ${minHoy(c.id)} min · esta semana: ${minSemana(c.id)} min</p>` : ''}
      </section>`;
    }).join('') + '<p class="small muted" style="margin:0 4px 14px">Sin culpa: si un día no toca, mañana vuelves al plan.</p>';

    App.bindSegEntreno(main);
    main.querySelectorAll('[data-tengo]').forEach(b => b.onclick = () => { const [id, v] = b.dataset.tengo.split(':'); const x = tengo(); x[id] = v === '1'; Store.set('bienestarTengo', x); App.ir('entreno'); });
    main.querySelectorAll('[data-mas]').forEach(b => b.onclick = () => { sumar(b.dataset.mas, 5); App.toast('+5 min anotados'); App.ir('entreno'); });
    main.querySelectorAll('[data-t]').forEach(b => b.onclick = () => alternar(b.dataset.t));
  }

  function alternar(id) {
    const c = COSAS.find(x => x.id === id);
    if (t.cosa === id) {
      if (t.id) { clearInterval(t.id); t.id = null; soltar(); pintar(); return; }
      return arrancar();
    }
    if (t.id) clearInterval(t.id);
    t = { id: null, cosa: id, restante: c.min * 60 };
    arrancar();
  }
  function arrancar() {
    mantener();
    t.id = setInterval(() => {
      t.restante--; pintar();
      if (t.restante <= 0) {
        clearInterval(t.id); soltar();
        const c = COSAS.find(x => x.id === t.cosa);
        sumar(c.id, c.min);
        try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) {}
        t = { id: null, cosa: null, restante: 0 };
        App.toast(`${c.titulo}: ${c.min} min anotados`);
        if (Store.get('ultimaSeccion') === 'entreno' && App.vistaEntreno() === 'recuperacion') App.ir('entreno');
      }
    }, 1000);
    pintar();
  }
  function pintar() { const el = document.getElementById('t-' + t.cosa); if (el) el.textContent = (t.id ? '❚❚ ' : '▶ ') + mmss(Math.max(0, t.restante)); }
  async function mantener() { try { wake = await navigator.wakeLock.request('screen'); } catch (e) {} }
  function soltar() { try { wake && wake.release(); } catch (e) {} wake = null; }

  /* ---------- Exportar a Excel ---------- */
  App.bienestarFilas = () => {
    const all = log(), filas = [['Fecha', 'Tapete (min)', 'Arena (min)', 'Sandalias (min)']];
    Object.keys(all).sort().forEach(f => filas.push([f, all[f].tapete || 0, all[f].arena || 0, all[f].sandalias || 0]));
    return filas;
  };
  App.simetriaFilas = () => [['Fecha', 'Zona', 'Lado', 'Cómo lo noto', 'Ejercicio', 'Muslo izq cm', 'Muslo der cm', 'Nota'],
    ...notas().map(n => [n.fecha, n.zona, n.lado, n.como, n.ejercicio, parseFloat(n.izq) || '', parseFloat(n.der) || '', n.nota])];
})();
