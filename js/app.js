/* Núcleo: utilidades, navegación, ajustes */
(function () {
  const $ = (sel, el = document) => el.querySelector(sel);
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Fechas (siempre hora local) ---------- */
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoy = () => iso(new Date());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const sumarDias = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const lunesDe = s => { const d = parse(s); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return iso(d); };
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fechaLarga = s => { const d = parse(s); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`; };
  const fechaCorta = s => { const d = parse(s); return `${d.getDate()} ${MESES[d.getMonth()]}`; };
  const fmt = (n, d = 0) => Number(n).toLocaleString('es-EC', { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ---------- Nutrición ---------- */
  // Fórmula del Excel: gramos × valor ÷ 100
  // Las comidas descritas sin gramos (tipo "texto") no suman kcal ni macros
  const macros = it => it.tipo === 'texto' ? { kcal: 0, p: 0, c: 0, g: 0 } : ({ kcal: it.gr * it.kcal100 / 100, p: it.gr * it.p100 / 100, c: it.gr * it.c100 / 100, g: it.gr * it.g100 / 100 });
  const totalDia = items => (items || []).reduce((t, it) => {
    const v = macros(it); t.kcal += v.kcal; t.p += v.p; t.c += v.c; t.g += v.g; return t;
  }, { kcal: 0, p: 0, c: 0, g: 0 });

  /* ---------- Unidades ---------- */
  const LB = 2.20462;
  const unidadPeso = () => Store.get('unidadPeso', 'kg');      // peso corporal
  const unidadCarga = () => Store.get('unidadCarga', 'lb');    // pesos del gimnasio
  const aPeso = kg => unidadPeso() === 'lb' ? kg * LB : kg;
  const desdePeso = v => unidadPeso() === 'lb' ? v / LB : v;

  /* ---------- Peso: promedios semanales ---------- */
  function semanas(peso) {
    const map = {};
    peso.forEach(p => { const k = lunesDe(p.fecha); (map[k] = map[k] || []).push(p.kg); });
    return Object.keys(map).sort().map(k => ({ inicio: k, prom: map[k].reduce((a, b) => a + b, 0) / map[k].length, n: map[k].length }));
  }

  /* ---------- Ajustes ---------- */
  function ajustes() {
    const base = JSON.parse(JSON.stringify(window.DATA.perfil));
    const guardado = Store.get('ajustes', {});
    return Object.assign(base, guardado, { rangos: Object.assign(base.rangos, guardado.rangos || {}), macros: Object.assign(base.macros, guardado.macros || {}) });
  }
  const COLOR_SEC = {}; // un solo color de cabecera: café suave
  function aplicarTema() {
    // Solo Claro u Oscuro: "Automático" se quitó porque con el modo nocturno de Brave quedaba siempre oscuro.
    // Quien lo tenía guardado pasa a Claro.
    let t = Store.get('tema', 'light');
    if (t !== 'light' && t !== 'dark') { t = 'light'; Store.set('tema', t); }
    const efectivo = t;
    document.documentElement.setAttribute('data-theme', efectivo);
    const dark = t === 'dark';
    // Claro: 'only light' evita que el modo nocturno del navegador (Brave, Chrome) oscurezca la app
    const cs = document.querySelector('meta[name=color-scheme]');
    if (cs) cs.content = efectivo === 'dark' ? 'dark' : 'only light';
    const meta = document.querySelector('meta[name=theme-color]');
    // En modo claro la barra del teléfono toma el color de la sección (misma paleta que la cabecera)
    if (meta) meta.content = dark ? '#22120d' : (COLOR_SEC[document.body && document.body.dataset.sec] || '#8f6e5e');
  }

  /* ---------- UI: toast y hoja inferior ---------- */
  let toastTimer;
  function toast(msg, accion, duracion) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<span>${h(msg)}</span>` + (accion ? `<button>${h(accion.texto)}</button>` : '');
    if (accion) t.querySelector('button').onclick = () => { accion.fn(); t.remove(); };
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), duracion || (accion ? 8000 : 2600));
  }
  function hoja(html, onMount) {
    cerrarHoja();
    const bd = document.createElement('div'); bd.className = 'sheet-backdrop';
    const sh = document.createElement('div'); sh.className = 'sheet'; sh.setAttribute('role', 'dialog');
    sh.innerHTML = `<div class="grip"></div>${html}`;
    bd.onclick = cerrarHoja;
    document.body.append(bd, sh);
    requestAnimationFrame(() => { bd.classList.add('open'); sh.classList.add('open'); });
    onMount && onMount(sh);
    return sh;
  }
  function cerrarHoja() {
    document.querySelectorAll('.sheet, .sheet-backdrop').forEach(el => {
      el.classList.remove('open'); setTimeout(() => el.remove(), 250);
    });
  }

  /* ---------- Íconos ---------- */
  const I = {
    peso: '<path d="M5 20h14l-2-12H7L5 20z"/><circle cx="12" cy="6" r="2.5"/><path d="M12 12l2-2"/>',
    comida: '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M7 7h4M17 3c-2 2-2 6 0 9v9"/>',
    planes: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 10h16M8 14h3M8 17h6"/>',
    entreno: '<path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12"/>',
    yoga: '<circle cx="12" cy="10" r="7"/><path d="M9 9h.01M15 9h.01M9.5 13.5c1.4 1.2 3.6 1.2 5 0M12 17v4"/>',
    mewing: '<path d="M6 9c0 5 2.7 9 6 9s6-4 6-9"/><path d="M6 9c2-3 10-3 12 0"/><path d="M9 11.5c1.8-1 4.2-1 6 0"/>',
    revision: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5l2 2 4-4"/>',
    ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  };
  const icono = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

  /* ---------- Navegación ---------- */
  const SECCIONES = [
    { id: 'peso', titulo: 'Peso' }, { id: 'comida', titulo: 'Comida' }, { id: 'planes', titulo: 'Planes' },
    { id: 'entreno', titulo: 'Entreno' }, { id: 'yoga', titulo: 'Yoga' }, { id: 'mewing', titulo: 'Mewing' }, { id: 'revision', titulo: 'Revisión' },
  ];
  const vistas = {};
  function registrar(id, fn) { vistas[id] = fn; }

  // Pestañas de abajo: 5 en lugar de 7. Comida junta Registro y Planes; Cara junta Yoga facial y Mewing.
  const PESTANAS = [
    { id: 'peso', titulo: 'Peso' }, { id: 'comida', titulo: 'Comida' }, { id: 'entreno', titulo: 'Entreno' },
    { id: 'cara', titulo: 'Cara' }, { id: 'revision', titulo: 'Revisión' },
  ];
  const GRUPOS = { comida: [['comida', 'Registro'], ['planes', 'Planes']], cara: [['yoga', 'Yoga facial'], ['mewing', 'Mewing']] };
  const GRUPO_DE = { comida: 'comida', planes: 'comida', yoga: 'cara', mewing: 'cara' };
  const subVista = g => Store.get('vista_' + g, GRUPOS[g][0][0]);

  function ir(id) {
    if (id === 'cara') id = subVista('cara');
    if (!SECCIONES.find(s => s.id === id) && id !== 'ajustes') id = 'peso';
    const pest = GRUPO_DE[id] || id;
    if (GRUPOS[pest]) Store.set('vista_' + pest, id);
    Store.set('ultimaSeccion', id);
    document.body.dataset.sec = id;
    aplicarTema();
    // Algunas vistas previas (iframes) no permiten cambiar la URL: se ignora sin romper la app
    try { if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id); } catch (e) {}
    document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.id === pest));
    const titulo = id === 'ajustes' ? 'Ajustes' : (PESTANAS.find(s => s.id === pest) || SECCIONES.find(s => s.id === id)).titulo;
    $('#titulo').textContent = titulo;
    pintarSubtitulo();
    const main = $('#main');
    main.innerHTML = '';
    let destino = main;
    if (GRUPOS[pest]) {
      // Selector arriba para cambiar entre las dos partes de la pestaña
      main.innerHTML = `<div class="seg subvista" id="subvista">${GRUPOS[pest].map(([v, l]) => `<button data-v="${v}" class="${v === id ? 'on' : ''}">${l}</button>`).join('')}</div><div id="subcont"></div>`;
      main.querySelectorAll('#subvista [data-v]').forEach(b => b.onclick = () => ir(b.dataset.v));
      destino = $('#subcont', main);
    }
    (vistas[id] || proximamente)(destino);
    scrollTo(0, 0);
  }
  function proximamente(main) {
    const id = Store.get('ultimaSeccion');
    const txt = { planes: 'Planes Déficit y Mantenimiento, con copia de comidas al registro.', entreno: 'Tu rutina semanal, check de ejercicios y pesos usados.', yoga: 'Sesión del día, temporizador, videos y racha.' }[id] || '';
    main.innerHTML = `<div class="card soon"><div class="em">🛠️</div><h3>Siguiente fase</h3><p class="muted">${h(txt)}</p><p class="small muted">Los datos ya están cargados desde tus Excel.</p></div>`;
  }

  async function buscarActualizacion() {
    const reg = App.swReg;
    if (!reg) return toast('Abre la app desde internet para buscar actualizaciones');
    toast('Buscando…');
    try { await reg.update(); } catch (e) { return toast('Sin conexión. Inténtalo con internet.'); }
    setTimeout(() => {
      const sw = reg.waiting || reg.installing;
      if (sw) { App.recargarYa = true; toast('Instalando la versión nueva…'); const go = () => sw.postMessage('activar'); if (sw.state === 'installed') go(); else sw.addEventListener('statechange', () => { if (sw.state === 'installed') go(); }); }
      else toast('Ya tienes la última versión');
    }, 1500);
  }

  /* ---------- Engranaje: menú de opciones rápido ---------- */
  function opciones() {
    const tema = Store.get('tema', 'light');
    hoja(`<h3 style="margin:4px 0 2px">Opciones</h3>
      <p class="small muted" style="margin:0 0 14px">Versión instalada: <b>v${window.APP_VERSION || ''}</b></p>
      <button class="btn block" id="o-update">Buscar actualización</button>
      <div style="height:10px"></div>
      <div class="small muted" style="margin:0 0 6px">Tema</div>
      <div class="seg" id="o-tema">${['light', 'dark'].map(t => `<button data-t="${t}" class="${t === tema ? 'on' : ''}">${{ light: 'Claro', dark: 'Oscuro' }[t]}</button>`).join('')}</div>
      <div style="height:14px"></div>
      <button class="btn ghost block" id="o-coment">Comentarios para Claude</button>
      <div style="height:8px"></div>
      <button class="btn ghost block" id="o-todos">Todos los ajustes</button>
      <div style="height:8px"></div>
      <a class="btn ghost block" href="actualizar.html" style="display:grid;place-items:center;text-decoration:none">Forzar la versión nueva</a>
      <p class="small muted" style="margin:8px 2px 0">Si la app no se actualiza sola: borra la copia vieja y la vuelve a abrir. Tus registros no se tocan.</p>`, sh => {
      sh.querySelector('#o-update').onclick = buscarActualizacion;
      sh.querySelector('#o-todos').onclick = () => { cerrarHoja(); ir('ajustes'); };
      sh.querySelector('#o-coment').onclick = comentarios;
      sh.querySelectorAll('#o-tema button').forEach(b => b.onclick = () => {
        Store.set('tema', b.dataset.t); aplicarTema();
        sh.querySelectorAll('#o-tema button').forEach(x => x.classList.toggle('on', x === b));
      });
    });
  }

  /* ---------- Comentarios: armar el mensaje y pegarlo en el chat con Claude ---------- */
  function comentarios() {
    const sec = Store.get('ultimaSeccion', 'peso');
    const nombreSec = (SECCIONES.find(x => x.id === sec) || { titulo: sec }).titulo;
    const sh = hoja(`<h3 style="margin:4px 0 2px">Comentarios para Claude</h3>
      <p class="small muted" style="margin:0 0 10px">Escribe qué te gusta, qué falla o qué quieres cambiar. Luego cópialo o compártelo y pégalo en tu chat con Claude.</p>
      <textarea id="c-txt" rows="6" style="width:100%" placeholder="Ej.: en Entreno el botón de series se ve pequeño; quiero más ejercicios de hombro…">${h(Store.get('comentarioBorrador', ''))}</textarea>
      <p class="small muted" style="margin:8px 2px 12px">Se agrega solo: Evolución v${window.APP_VERSION || ''}, sección ${h(nombreSec)}.</p>
      <div class="row"><button class="btn grow" id="c-copiar">Copiar</button><button class="btn ghost grow" id="c-compartir">Compartir</button></div>`);
    const ta = sh.querySelector('#c-txt');
    ta.oninput = () => Store.set('comentarioBorrador', ta.value);
    const texto = () => `Comentario sobre Evolución v${window.APP_VERSION || ''} (sección ${nombreSec}, ${fechaLarga(hoy())}):\n${ta.value.trim()}`;
    sh.querySelector('#c-copiar').onclick = async () => {
      if (!ta.value.trim()) return toast('Escribe tu comentario primero');
      try { await navigator.clipboard.writeText(texto()); toast('Copiado. Pégalo en tu chat con Claude'); Store.set('comentarioBorrador', ''); }
      catch (e) { ta.select(); toast('Mantén presionado el texto y elige Copiar'); }
    };
    sh.querySelector('#c-compartir').onclick = async () => {
      if (!ta.value.trim()) return toast('Escribe tu comentario primero');
      if (!navigator.share) return toast('Tu navegador no permite compartir; usa Copiar');
      try { await navigator.share({ text: texto() }); Store.set('comentarioBorrador', ''); } catch (e) { /* lo cerraste */ }
    };
  }

  /* ---------- Vista de ajustes ---------- */
  registrar('ajustes', main => {
    const a = ajustes();
    const tema = Store.get('tema', 'light');
    const ult = Store.get('ultimoRespaldo', null);
    main.innerHTML = `
      <div class="card"><h2>Apariencia</h2>
        <div class="seg" id="tema">${['light', 'dark'].map(t => `<button data-t="${t}" class="${t === tema ? 'on' : ''}">${{ light: 'Claro', dark: 'Oscuro' }[t]}</button>`).join('')}</div>
      </div>
      <div class="card"><h2>Unidades</h2>
        <div class="row between" style="margin-bottom:10px"><span>Peso corporal</span>
          <div class="seg" style="width:150px" id="u-peso">${['kg', 'lb'].map(u => `<button data-u="${u}" class="${u === unidadPeso() ? 'on' : ''}">${u}</button>`).join('')}</div></div>
        <div class="row between"><span>Pesos del gimnasio</span>
          <div class="seg" style="width:150px" id="u-carga">${['lb', 'kg'].map(u => `<button data-u="${u}" class="${u === unidadCarga() ? 'on' : ''}">${u}</button>`).join('')}</div></div>
        <p class="small muted" style="margin:10px 0 0">Al cambiar la unidad del gimnasio, tus registros se convierten.</p>
      </div>
      <form class="card" id="f-perfil"><h2>Mi plan</h2>
        <div class="grid2">
          <label class="field"><span>Peso para cálculos (kg)</span><input name="peso" type="number" step="0.1" inputmode="decimal" value="${a.peso}"></label>
          <label class="field"><span>Altura (cm)</span><input name="altura" type="number" inputmode="numeric" value="${a.altura}"></label>
          <label class="field"><span>Edad</span><input name="edad" type="number" inputmode="numeric" value="${a.edad}"></label>
          <label class="field"><span>Días de entreno</span><input name="diasEntreno" type="number" inputmode="numeric" value="${a.diasEntreno}"></label>
          <label class="field"><span>TMB (kcal)</span><input name="tmb" type="number" inputmode="numeric" value="${a.tmb}"></label>
          <label class="field"><span>TDEE (kcal)</span><input name="tdee" type="number" inputmode="numeric" value="${a.tdee}"></label>
          <label class="field"><span>Déficit (kcal)</span><input name="deficit" type="number" inputmode="numeric" value="${a.deficit}"></label>
          <label class="field"><span>Objetivo (kcal/día)</span><input name="objetivo" type="number" inputmode="numeric" value="${a.objetivo}"></label>
        </div>
        <button type="button" class="btn ghost block small" id="recalc">Recalcular TMB/TDEE con estos datos</button>
        <h2 style="margin-top:18px">Macros objetivo (g)</h2>
        <div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
          <label class="field"><span>Proteína</span><input name="m_p" type="number" inputmode="numeric" value="${a.macros.p}"></label>
          <label class="field"><span>Carbos</span><input name="m_c" type="number" inputmode="numeric" value="${a.macros.c}"></label>
          <label class="field"><span>Grasa</span><input name="m_g" type="number" inputmode="numeric" value="${a.macros.g}"></label>
        </div>
        <h2 style="margin-top:8px">Rangos (mín – máx)</h2>
        ${[['kcal', 'Kcal'], ['p', 'Proteína g'], ['c', 'Carbos g'], ['g', 'Grasa g']].map(([k, l]) => `
          <div class="row"><span class="grow small">${l}</span>
            <input name="r_${k}_0" type="number" inputmode="numeric" value="${a.rangos[k][0]}" style="width:100px">
            <span>–</span><input name="r_${k}_1" type="number" inputmode="numeric" value="${a.rangos[k][1]}" style="width:100px"></div>`).join('<div style="height:8px"></div>')}
        <div style="height:14px"></div>
        <button class="btn block">Guardar</button>
        <button type="button" class="btn ghost block small" id="reset" style="margin-top:8px">Volver a los valores del Excel</button>
      </form>
      <div class="card"><h2>Tus datos</h2>
        <p class="small muted">Todo se guarda solo en este teléfono. ${ult ? 'Último respaldo: ' + fechaLarga(ult) + '.' : 'Aún no has hecho respaldo.'}</p>
        <button class="btn block" id="b-xlsx">Exportar a Excel</button><div style="height:8px"></div>
        <button class="btn ghost block" id="b-json">Descargar respaldo completo</button><div style="height:8px"></div>
        <label class="btn ghost block" style="display:grid;place-items:center">Importar respaldo o CSV de peso<input type="file" id="b-imp" accept=".json,.csv,text/csv,application/json" hidden></label>
      </div>
      <div class="card"><h2>Plan de tres meses</h2>
        <label class="field"><span>Lunes en que empiezan tus 12 semanas</span><input type="date" id="plan-inicio" value="${planInicio()}"></label>
        <p class="small muted" style="margin:0">Arriba de cada sección verás en qué semana y fase vas.</p>
      </div>
      <div class="card"><h2>Actualización</h2>
        <p class="small muted" style="margin:0 0 10px">Versión instalada: <b>v${window.APP_VERSION || ''}</b>${App.rutinaEstado ? '<br>Rutina de entreno: <b>' + App.rutinaEstado() + '</b>' : ''}</p>
        <button class="btn ghost block" id="b-update">Buscar actualización</button></div>
      <p class="small muted" style="text-align:center">Evolución · v${window.APP_VERSION || ''}</p>`;

    $('#plan-inicio', main).onchange = e => { if (e.target.value) { Store.set('planInicio', lunesDe(e.target.value)); pintarSubtitulo(); toast('Inicio del plan: ' + fechaLarga(lunesDe(e.target.value))); } };
    main.querySelectorAll('#tema button').forEach(b => b.onclick = () => { Store.set('tema', b.dataset.t); aplicarTema(); ir('ajustes'); });
    main.querySelectorAll('#u-peso button').forEach(b => b.onclick = () => { Store.set('unidadPeso', b.dataset.u); ir('ajustes'); });
    main.querySelectorAll('#u-carga button').forEach(b => b.onclick = () => {
      const de = unidadCarga(), a = b.dataset.u;
      if (de === a) return;
      const k = a === 'lb' ? LB : 1 / LB, all = Store.get('entreno', {});
      Object.values(all).forEach(dia => Object.values(dia).forEach(reg => reg.sets.forEach(s => {
        const v = parseFloat(String(s.kg).replace(',', '.'));
        if (v) s.kg = String(Math.round(v * k * 2) / 2);
      })));
      Store.set('entreno', all); Store.set('unidadCarga', a); ir('ajustes'); toast(`Pesos del gimnasio en ${a}`);
    });
    const f = $('#f-perfil', main);
    $('#recalc', main).onclick = () => {
      const peso = +f.peso.value, alt = +f.altura.value, edad = +f.edad.value, dias = +f.diasEntreno.value;
      const tmb = Math.round(10 * peso + 6.25 * alt - 5 * edad + 5); // Mifflin-St Jeor, hombre
      const factor = dias >= 6 ? 1.725 : dias >= 3 ? 1.55 : dias >= 1 ? 1.375 : 1.2;
      const tdee = Math.round(tmb * factor);
      f.tmb.value = tmb; f.tdee.value = tdee; f.objetivo.value = tdee + (+f.deficit.value);
      toast(`TMB ${fmt(tmb)} · TDEE ${fmt(tdee)} (×${factor})`);
    };
    f.onsubmit = e => {
      e.preventDefault();
      const n = k => +f[k].value;
      Store.set('ajustes', {
        peso: n('peso'), altura: n('altura'), edad: n('edad'), diasEntreno: n('diasEntreno'),
        tmb: n('tmb'), tdee: n('tdee'), deficit: n('deficit'), objetivo: n('objetivo'),
        macros: { p: n('m_p'), c: n('m_c'), g: n('m_g') },
        rangos: Object.fromEntries(['kcal', 'p', 'c', 'g'].map(k => [k, [n(`r_${k}_0`), n(`r_${k}_1`)]])),
      });
      toast('Ajustes guardados');
    };
    $('#reset', main).onclick = () => { Store.set('ajustes', {}); ir('ajustes'); toast('Valores del Excel restaurados'); };
    $('#b-update', main).onclick = buscarActualizacion;
    $('#b-xlsx', main).onclick = () => Store.exportarExcel();
    $('#b-json', main).onclick = () => { Store.exportarRespaldo(); ir('ajustes'); };
    $('#b-imp', main).onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      const txt = await file.text();
      try {
        if (file.name.toLowerCase().endsWith('.json')) { Store.restaurar(JSON.parse(txt)); toast('Respaldo restaurado'); }
        else { const n = Store.importarPesoCSV(txt); toast(`${n} registros de peso importados`); }
      } catch (err) { toast(err.message || 'No se pudo leer el archivo'); }
    };
  });

  /* ---------- Plan de 12 semanas (como el plan de tres meses) ---------- */
  const planInicio = () => Store.get('planInicio', '2027-01-04');
  function planSemana(f = hoy()) {
    const d = Math.floor((parse(f) - parse(planInicio())) / (7 * 864e5));
    if (d < 0) return { antes: true, dias: Math.round((parse(planInicio()) - parse(f)) / 864e5) };
    if (d > 11) return { despues: true };
    const n = d + 1;
    const fase = n <= 4 ? 'Readaptación' : n <= 8 ? (n === 8 ? 'Hipertrofia · descarga' : 'Hipertrofia') : 'Fuerza e hipertrofia';
    return { n, fase };
  }
  function pintarSubtitulo() {
    const el = $('#subtitulo'); if (!el) return;
    const p = planSemana();
    const extra = p.n ? ` · <b>Semana ${p.n} de 12</b> · ${p.fase}` : p.antes ? ` · tu plan empieza el ${fechaCorta(planInicio())}` : '';
    el.innerHTML = fechaLarga(hoy()) + extra;
  }

  /* ---------- Arranque ---------- */
  function iniciar() {
    aplicarTema();
    matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', aplicarTema);
    Store.pedirPersistencia();
    const nav = $('#tabbar');
    nav.innerHTML = PESTANAS.map(s => `<button data-id="${s.id}" aria-label="${s.titulo}">${icono(s.id === 'cara' ? 'yoga' : s.id)}<span>${s.titulo}</span></button>`).join('');
    nav.onclick = e => { const b = e.target.closest('button'); if (b) ir(GRUPOS[b.dataset.id] ? subVista(b.dataset.id) : b.dataset.id); };
    $('#btn-ajustes').innerHTML = icono('ajustes');
    $('#btn-ajustes').onclick = opciones;
    ir(location.hash.slice(1) || Store.get('ultimaSeccion', 'peso'));
    recordarRespaldo();
  }
  function recordarRespaldo() {
    const ult = Store.get('ultimoRespaldo', null);
    const hayDatos = Store.get('peso', []).length > 0;
    if (hayDatos && (!ult || (parse(hoy()) - parse(ult)) / 864e5 >= 14)) {
      setTimeout(() => toast('Hace tiempo que no respaldas tus datos', { texto: 'Respaldar', fn: () => Store.exportarRespaldo() }), 1500);
    }
  }

  window.App = { LB, unidadPeso, unidadCarga, aPeso, desdePeso, $, h, iso, hoy, parse, sumarDias, lunesDe, fechaLarga, fechaCorta, fmt, macros, totalDia, semanas, ajustes, toast, hoja, cerrarHoja, registrar, ir, iniciar, planInicio, planSemana, icono };
})();
