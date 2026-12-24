/* Sección COMIDA */
(function () {
  const { $, h, hoy, fechaLarga, fmt, macros, totalDia, sumarDias } = App;
  const COMIDAS = [['desayuno', 'Desayuno'], ['almuerzo', 'Almuerzo'], ['merienda', 'Merienda'], ['cena', 'Cena']];
  // Cada tiempo de comida tiene su hora sugerida y su color de la paleta
  const TIEMPO = {
    desayuno: { hora: '7:00 a 9:00', color: '#eeb031', suave: '#fcf1d6' },
    almuerzo: { hora: '12:30 a 14:00', color: '#9e550d', suave: '#fcefe3' },
    merienda: { hora: '16:30 a 17:30', color: '#64766c', suave: '#eef2ef' },
    cena: { hora: '19:30 a 20:30', color: '#104756', suave: '#eaf1f3' },
  };
  const sugeridos = comida => ((window.DATA.sugerencias || {})[comida] || []).map(([id, gr]) => ({ f: window.DATA.alimentos.find(x => x.id === id), gr })).filter(x => x.f);
  let fecha = hoy();

  const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const alimentos = () => window.DATA.alimentos.concat(Store.get('alimentosPropios', []));
  const nombreCompleto = f => f.nombre + (f.estado ? ` (${f.estado})` : '');
  const getDia = f => (Store.get('comida', {})[f] || []);
  function setDia(f, items) { const all = Store.get('comida', {}); if (items.length) all[f] = items; else delete all[f]; Store.set('comida', all); }

  /* ---------- Estado de cada barra ---------- */
  function estado(valor, [min, max], esHoy) {
    if (valor > max) return { cls: 'bad', txt: `+${fmt(valor - max)} sobre rango` };
    if (valor >= min) return { cls: 'ok', txt: 'en rango' };
    return esHoy ? { cls: 'under', txt: `faltan ${fmt(min - valor)}` } : { cls: 'bad', txt: `${fmt(min - valor)} bajo rango` };
  }
  function barra(label, unidad, valor, rango, objetivo, esHoy) {
    const e = estado(valor, rango, esHoy);
    const tope = rango[1] * 1.2;
    const pct = v => Math.min(100, v / tope * 100);
    return `<div class="bar-row ${e.cls}">
      <div class="bar-head"><span>${label} <b class="num">${fmt(valor)}</b><span class="muted"> / ${fmt(objetivo)} ${unidad}</span></span><span class="tag ${e.cls}">${e.txt}</span></div>
      <div class="bar"><div class="fill" style="width:${pct(valor)}%"></div><div class="zone" style="left:${pct(rango[0])}%;width:${pct(rango[1]) - pct(rango[0])}%"></div></div>
      <div class="small muted" style="margin-top:3px">rango ${fmt(rango[0])}–${fmt(rango[1])} ${unidad}</div></div>`;
  }

  App.registrar('comida', main => {
    const a = App.ajustes();
    const items = getDia(fecha);
    const plan = App.planEfectivo ? App.planEfectivo(fecha) : null; // plan seguido ese día (con ajustes)
    const t = totalDia(items.concat(plan ? plan.items : []));
    const descritas = items.filter(i => i.tipo === 'texto').length;
    const esHoy = fecha === hoy();
    const r = a.rangos;
    let nota = '';
    if (t.kcal > r.kcal[1]) nota = 'Hoy te pasaste un poco. Mañana vuelves al plan.';
    else if (!esHoy && items.length && t.kcal >= r.kcal[0]) nota = 'Día dentro del plan. Bien hecho.';

    main.innerHTML = `
      <div class="datebar">
        <button class="icon-btn" id="d-prev" aria-label="Día anterior">‹</button>
        <div class="label">${esHoy ? 'Hoy · ' : ''}${fechaLarga(fecha)}</div>
        <button class="icon-btn" id="d-next" aria-label="Día siguiente" ${esHoy ? 'disabled style="opacity:.3"' : ''}>›</button>
      </div>
      <div class="card"><h2>Resumen del día</h2>
        ${barra('Kcal', 'kcal', t.kcal, r.kcal, a.objetivo, esHoy)}
        ${barra('Proteína', 'g', t.p, r.p, a.macros.p, esHoy)}
        ${barra('Carbos', 'g', t.c, r.c, a.macros.c, esHoy)}
        ${barra('Grasa', 'g', t.g, r.g, a.macros.g, esHoy)}
        ${nota ? `<div class="kind-note">${nota}</div>` : ''}
        ${descritas ? `<div class="small muted" style="margin-top:8px">${descritas} ${descritas === 1 ? 'comida descrita' : 'comidas descritas'} sin gramos: no suman en las barras.</div>` : ''}
      </div>
      ${plan ? `<section class="card plan-link"><div class="row between"><div><div class="small muted">Plan seguido</div>
          <div style="font-weight:750">${h(plan.titulo)}</div><div class="small muted num">${fmt(plan.tot.kcal)} kcal · P ${fmt(plan.tot.p)} g${plan.cambios ? ' · ' + plan.cambios + ' ajustes' : ''}</div></div>
          <button class="btn ghost small" id="ver-plan">Ver plan</button></div></section>
        ${items.length ? '<h2 class="sec-sub">Extras fuera del plan</h2>' : ''}` : ''}
      ${COMIDAS.map(([id, nombre]) => tarjetaComida(id, nombre, items.filter(i => i.comida === id))).join('')}
      ${!esHoy ? '<button class="btn ghost block" id="d-hoy">Ir a hoy</button>' : ''}`;

    const vp = $('#ver-plan', main); if (vp) vp.onclick = () => { App.planFecha = fecha; App.ir('planes'); };
    $('#d-prev', main).onclick = () => { fecha = sumarDias(fecha, -1); App.ir('comida'); };
    $('#d-next', main).onclick = () => { if (!esHoy) { fecha = sumarDias(fecha, 1); App.ir('comida'); } };
    const bh = $('#d-hoy', main); if (bh) bh.onclick = () => { fecha = hoy(); App.ir('comida'); };

    main.querySelectorAll('[data-add]').forEach(b => b.onclick = () => abrirBuscador(b.dataset.add));
    main.querySelectorAll('[data-desc]').forEach(b => b.onclick = () => describir(b.dataset.desc));
    main.querySelectorAll('[data-sug]').forEach(b => b.onclick = () => {
      const [comida, fid, g] = b.dataset.sug.split(':'), f = window.DATA.alimentos.find(x => x.id === fid), gr = +g, f0 = fecha;
      const item = { id: uid(), comida, foodId: f.id, nombre: f.nombre, estado: f.estado, gr, kcal100: f.kcal, p100: f.p, c100: f.c, g100: f.g };
      setDia(f0, getDia(f0).concat(item)); App.ir('comida');
      App.toast(`${f.nombre} · ${gr} g agregado`, { texto: 'Deshacer', fn: () => { setDia(f0, getDia(f0).filter(i => i.id !== item.id)); App.ir('comida'); } });
    });
    main.querySelectorAll('[data-desc-editar]').forEach(b => b.onclick = () => { const it = getDia(fecha).find(i => i.id === b.dataset.descEditar); if (it) describir(it.comida, it); });
    main.querySelectorAll('[data-repetir]').forEach(b => b.onclick = () => {
      const c = b.dataset.repetir;
      const ayer = getDia(sumarDias(fecha, -1)).filter(i => i.comida === c);
      setDia(fecha, getDia(fecha).concat(ayer.map(i => ({ ...i, id: uid() }))));
      App.toast(`${ayer.length} alimentos copiados de ayer`);
      App.ir('comida');
    });
    main.querySelectorAll('input.grams').forEach(inp => inp.onchange = () => {
      const gr = parseFloat(inp.value.replace(',', '.'));
      if (!(gr > 0)) return App.ir('comida');
      setDia(fecha, getDia(fecha).map(i => i.id === inp.dataset.id ? { ...i, gr } : i));
      App.ir('comida');
    });
    main.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => {
      const dia = getDia(fecha), idx = dia.findIndex(i => i.id === b.dataset.quitar), item = dia[idx], f = fecha;
      setDia(f, dia.filter(i => i.id !== item.id));
      App.ir('comida');
      App.toast(`${item.tipo === 'texto' ? 'Descripción' : item.nombre} quitado`, { texto: 'Deshacer', fn: () => { const d = getDia(f); d.splice(idx, 0, item); setDia(f, d); App.ir('comida'); } });
    });
  });

  function tarjetaComida(id, nombre, items) {
    const t = totalDia(items);
    const ayer = getDia(sumarDias(fecha, -1)).filter(i => i.comida === id);
    const tc = TIEMPO[id];
    const sug = sugeridos(id).filter(x => !items.some(i => i.foodId === x.f.id));
    return `<section class="card meal tiempo" style="--tc:${tc.color};--tc-suave:${tc.suave}">
      <div class="meal-head"><div><h3>${nombre}</h3><div class="hora">${tc.hora}</div></div><span class="kc num">${items.length ? fmt(t.kcal) + ' kcal · P ' + fmt(t.p) + ' g' : ''}</span></div>
      ${items.length ? `<ul>${items.map(i => {
        if (i.tipo === 'texto') return `<li><div class="info"><div class="name desc">${h(i.texto)}</div><div class="macros">Descrito, sin gramos</div></div>
          <button class="btn ghost small" data-desc-editar="${i.id}">Editar</button>
          <button class="del" data-quitar="${i.id}" aria-label="Quitar">×</button></li>`;
        const v = macros(i);
        return `<li><div class="info"><div class="name">${h(i.nombre)}${i.estado ? ` <span class="muted small">${h(i.estado)}</span>` : ''}</div>
          <div class="macros num">${fmt(v.kcal)} kcal · P ${fmt(v.p, 1)} · C ${fmt(v.c, 1)} · G ${fmt(v.g, 1)}</div></div>
          <input class="grams num" type="number" inputmode="decimal" value="${i.gr}" data-id="${i.id}" aria-label="Gramos"><span class="small muted">g</span>
          <button class="del" data-quitar="${i.id}" aria-label="Quitar">×</button></li>`;
      }).join('')}</ul>` : ''}
      ${!items.length && ayer.length ? `<button class="add" data-repetir="${id}" style="color:var(--muted);border-top:1px solid var(--line)">↻ Repetir ${nombre.toLowerCase()} de ayer (${ayer.length})</button>` : ''}
      ${sug.length ? `<div class="sugeridos"><div class="small muted">Sugeridos (dieta mediterránea): toca para agregar</div>
        <div class="chips">${sug.map(x => `<button class="chip sug-chip" data-sug="${id}:${x.f.id}:${x.gr}">${h(x.f.nombre)} · ${x.gr} g</button>`).join('')}</div></div>` : ''}
      <button class="add" data-add="${id}">＋ Agregar alimento</button>
      <button class="add" data-desc="${id}" style="border-top:1px solid var(--line)">✎ Describir lo que comí (sin gramos)</button>
    </section>`;
  }

  /* ---------- Describir la comida sin pesarla ---------- */
  function describir(comida, item) {
    const nombreComida = COMIDAS.find(c => c[0] === comida)[1];
    const sh = App.hoja(`
      <h3>${item ? 'Editar' : 'Describir'} ${nombreComida.toLowerCase()}</h3>
      <p class="small muted" style="margin:-6px 0 10px">Cuenta qué comiste y cómo se cocinó, como te salga. No suma kcal; queda anotado para tu revisión.</p>
      <textarea id="desc" rows="5" style="width:100%" placeholder="Ej.: arroz con menestra de lenteja y medio pollo asado; ensalada de tomate con limón. Todo hecho en casa, poco aceite.">${h(item ? item.texto : '')}</textarea>
      <button class="btn block" id="ok" style="margin-top:10px">Guardar</button>`);
    const ta = $('#desc', sh); setTimeout(() => ta.focus(), 50);
    $('#ok', sh).onclick = () => {
      const texto = ta.value.trim();
      if (!texto) return App.toast('Escribe qué comiste');
      const dia = getDia(fecha);
      if (item) setDia(fecha, dia.map(i => i.id === item.id ? { ...i, texto, nombre: texto } : i));
      else setDia(fecha, dia.concat({ id: uid(), comida, tipo: 'texto', texto, nombre: texto, gr: 0, kcal100: 0, p100: 0, c100: 0, g100: 0 }));
      App.cerrarHoja(); App.ir('comida'); App.toast(item ? 'Descripción actualizada' : 'Comida anotada');
    };
  }

  // Selector de alimentos reutilizable (Planes lo usa para agregar extras)
  App.elegirAlimento = (comida, destino) => abrirBuscador(comida, destino);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- Buscador de alimentos ---------- */
  function abrirBuscador(comida, destino) {
    const nombreComida = COMIDAS.find(c => c[0] === comida)[1];
    let cat = sugeridos(comida).length ? 'sugeridos' : 'todos', q = '';
    const sh = App.hoja(`
      <h3>Agregar a ${nombreComida}</h3>
      <input type="search" id="q" placeholder="Buscar alimento…" autocomplete="off" enterkeyhint="search">
      <div class="cats" id="cats"></div>
      <ul class="food-list" id="lista"></ul>
      <button class="btn ghost block" id="nuevo" style="margin-top:8px">＋ Crear alimento propio</button>`);

    const cats = () => {
      const base = [...new Set(alimentos().map(f => f.cat))];
      const rec = Store.get('recientes', []).length ? [['recientes', 'Recientes']] : [];
      return [['sugeridos', 'Sugeridos'], ['todos', 'Todos'], ...rec, ...base.map(c => [c, c])];
    };
    function pintar() {
      $('#cats', sh).innerHTML = cats().map(([v, l]) => `<button class="chip ${v === cat ? 'on' : ''}" data-cat="${h(v)}">${h(l)}</button>`).join('');
      sh.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; pintar(); });
      let lista = alimentos();
      if (cat === 'sugeridos' && !q) lista = sugeridos(comida).map(x => x.f);
      else if (cat === 'sugeridos') { /* al buscar, busca en todos */ }
      else if (cat === 'recientes') { const r = Store.get('recientes', []); lista = r.map(x => lista.find(f => f.id === x.id)).filter(Boolean); }
      else if (cat !== 'todos') lista = lista.filter(f => f.cat === cat);
      if (q) lista = lista.filter(f => norm(nombreCompleto(f) + ' ' + f.cat).includes(norm(q)));
      $('#lista', sh).innerHTML = lista.length ? lista.map(f => `<li><button data-f="${f.id}">
        <span><span class="fname">${h(f.nombre)}</span><br><span class="fsub">${h(f.estado || '')}${f.estado ? ' · ' : ''}${h(f.cat || '')}</span></span>
        <span class="fk num">${fmt(f.kcal)} kcal<br>P ${fmt(f.p, 1)} /100 g</span></button></li>`).join('')
        : `<li class="empty">Sin resultados${q ? ` para “${h(q)}”` : ''}.</li>`;
      sh.querySelectorAll('[data-f]').forEach(b => b.onclick = () => elegirGramos(comida, alimentos().find(f => f.id === b.dataset.f), destino));
    }
    $('#q', sh).oninput = e => { q = e.target.value; pintar(); };
    $('#nuevo', sh).onclick = () => crearAlimento(comida, q, destino);
    pintar();
  }

  function elegirGramos(comida, f, destino) {
    const rec = Store.get('recientes', []).find(r => r.id === f.id);
    const sh = App.hoja(`
      <h3>${h(f.nombre)} <span class="muted small">${h(f.estado || '')}</span></h3>
      <p class="small muted" style="margin:-6px 0 10px">Por 100 g: ${fmt(f.kcal)} kcal · P ${fmt(f.p, 1)} · C ${fmt(f.c, 1)} · G ${fmt(f.g, 1)}</p>
      <input class="big-input num" id="gr" type="number" inputmode="decimal" min="1" value="${rec ? rec.gr : 100}" aria-label="Gramos">
      <div class="quick">${[50, 100, 150, 200].map(g => `<button class="chip" data-g="${g}">${g} g</button>`).join('')}</div>
      <div class="preview" id="prev"></div>
      <button class="btn block" id="ok">Agregar</button>
      <button class="btn ghost block small" id="volver" style="margin-top:8px">‹ Volver a la lista</button>`);
    const gr = $('#gr', sh);
    const upd = () => {
      const g = parseFloat(gr.value.replace(',', '.')) || 0;
      const v = { kcal: g * f.kcal / 100, p: g * f.p / 100, c: g * f.c / 100, g: g * f.g / 100 };
      $('#prev', sh).innerHTML = `<div><b class="num">${fmt(v.kcal)}</b><span>kcal</span></div><div><b class="num">${fmt(v.p, 1)}</b><span>prot</span></div><div><b class="num">${fmt(v.c, 1)}</b><span>carbos</span></div><div><b class="num">${fmt(v.g, 1)}</b><span>grasa</span></div>`;
    };
    gr.oninput = upd; upd();
    sh.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { gr.value = b.dataset.g; upd(); });
    $('#volver', sh).onclick = () => abrirBuscador(comida, destino);
    $('#ok', sh).onclick = () => {
      const g = parseFloat(gr.value.replace(',', '.'));
      if (!(g > 0)) return App.toast('Indica los gramos');
      const item = { id: uid(), comida, foodId: f.id, nombre: f.nombre, estado: f.estado, gr: g, kcal100: f.kcal, p100: f.p, c100: f.c, g100: f.g };
      if (destino) destino(item); else setDia(fecha, getDia(fecha).concat(item));
      const recientes = Store.get('recientes', []).filter(r => r.id !== f.id);
      recientes.unshift({ id: f.id, gr: g });
      Store.set('recientes', recientes.slice(0, 15));
      App.cerrarHoja();
      App.ir(destino ? Store.get('ultimaSeccion') : 'comida');
      App.toast(`${f.nombre} · ${fmt(g)} g agregado`);
    };
  }

  function crearAlimento(comida, nombreInicial, destino) {
    const sh = App.hoja(`
      <h3>Nuevo alimento</h3>
      <p class="small muted" style="margin:-6px 0 12px">Valores por 100 g (mira la etiqueta nutricional).</p>
      <form id="fa">
        <label class="field"><span>Nombre</span><input name="nombre" type="text" required value="${h(nombreInicial || '')}"></label>
        <label class="field"><span>Estado (opcional)</span><input name="estado" type="text" placeholder="cocido, crudo…"></label>
        <div class="grid2">
          <label class="field"><span>Kcal</span><input name="kcal" type="number" step="0.1" inputmode="decimal" required></label>
          <label class="field"><span>Proteína g</span><input name="p" type="number" step="0.1" inputmode="decimal" required></label>
          <label class="field"><span>Carbos g</span><input name="c" type="number" step="0.1" inputmode="decimal" required></label>
          <label class="field"><span>Grasa g</span><input name="g" type="number" step="0.1" inputmode="decimal" required></label>
        </div>
        <label class="field"><span>Categoría</span><select name="cat">${[...new Set(window.DATA.alimentos.map(f => f.cat))].concat('⭐ Propio').map(c => `<option ${c === '⭐ Propio' ? 'selected' : ''}>${h(c)}</option>`).join('')}</select></label>
        <button class="btn block">Guardar y elegir gramos</button>
      </form>`);
    $('#fa', sh).onsubmit = e => {
      e.preventDefault();
      const fm = e.target, n = k => parseFloat(String(fm[k].value).replace(',', '.')) || 0;
      const f = { id: 'u' + uid(), nombre: fm.nombre.value.trim(), estado: fm.estado.value.trim() || null, kcal: n('kcal'), p: n('p'), c: n('c'), g: n('g'), cat: fm.cat.value, propio: true };
      const kcalMacros = f.p * 4 + f.c * 4 + f.g * 9;
      if (f.kcal && Math.abs(kcalMacros - f.kcal) / f.kcal > 0.25) App.toast(`Revisa: los macros suman ~${fmt(kcalMacros)} kcal`);
      Store.set('alimentosPropios', Store.get('alimentosPropios', []).concat(f));
      elegirGramos(comida, f, destino);
    };
  }
})();
