/* Sección PLANES: el plan base nunca cambia. Cada día guardas tus ajustes:
   alimentos quitados, gramos cambiados y alimentos agregados. */
(function () {
  const { $, h, hoy, fmt, parse, fechaLarga, totalDia, macros } = App;
  const COMIDAS = ['desayuno', 'almuerzo', 'merienda', 'cena'];
  const NOMBRES = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', merienda: 'Merienda', cena: 'Cena' };
  const DIAS7 = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const idxDe = f => (parse(f).getDay() + 6) % 7;
  let vista = 'auto', dia = null, fechaVista = null;
  let tq = '', tcat = 'todos';

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const registros = () => Store.get('planDia', {});
  const reg = f => registros()[f] || null;
  function guardar(f, r) { const all = registros(); if (r) all[f] = r; else delete all[f]; Store.set('planDia', all); }

  // Ítem del plan → formato por 100 g (para poder cambiar gramos)
  const a100 = (it, comida, gr) => ({
    comida, nombre: it.nombre, gr: gr ?? it.gr,
    kcal100: it.kcal / it.gr * 100, p100: it.p / it.gr * 100, c100: it.c / it.gr * 100, g100: it.g / it.gr * 100,
  });
  const itemsDe = (plan, d) => COMIDAS.flatMap(c => window.DATA.planes[plan].dias[d].items.filter(i => i.comida === c).map((it, k) => ({ it, c, key: `${c}:${k}` })));

  // Lo que realmente cuenta ese día (lo usa también Comida)
  App.planEfectivo = f => {
    const r = reg(f); if (!r) return null;
    const base = itemsDe(r.plan, r.dia);
    const items = base.filter(b => !r.quitados.includes(b.key)).map(b => a100(b.it, b.c, r.gramos[b.key])).concat(r.extras);
    const cambios = r.quitados.length + Object.keys(r.gramos).length + r.extras.length;
    return { titulo: `${window.DATA.planes[r.plan].nombre} · ${DIAS7[r.dia]}`, items, tot: totalDia(items), cambios, r };
  };

  App.registrar('planes', main => {
    const f = fechaVista = App.planFecha || fechaVista || hoy();
    if (App.planFecha) { vista = 'auto'; dia = null; }
    App.planFecha = null;
    const r = reg(f);
    if (dia == null || (r && vista === 'auto')) dia = r ? r.dia : idxDe(f);
    if (r && vista === 'auto') vista = r.plan;
    if (vista === 'auto') vista = 'deficit';

    const tabs = `<div class="seg" style="margin-bottom:10px">${[['deficit', 'Déficit'], ['mantenimiento', 'Mantenimiento'], ['tabla', 'Tabla 100 g']].map(([k, l]) => `<button data-v="${k}" class="${k === vista ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    if (vista === 'tabla') { main.innerHTML = tabs + tabla(); enlazarTabs(main); enlazarTabla(main); return; }

    const pl = window.DATA.planes[vista], d = pl.dias[dia];
    const siguiendo = r && r.plan === vista && r.dia === dia;
    const base = itemsDe(vista, dia);
    const a = App.ajustes(), rg = a.rangos;

    // Totales
    const totBase = { kcal: d.tot_kcal, p: d.tot_p, c: d.tot_c, g: d.tot_g };
    let resumen;
    if (siguiendo) {
      const ef = App.planEfectivo(f);
      const fuera = totalDia(Store.get('comida', {})[f] || []);
      const quit = totalDia(base.filter(b => r.quitados.includes(b.key)).map(b => a100(b.it, b.c)));
      const ajusteG = base.filter(b => r.gramos[b.key] != null && !r.quitados.includes(b.key))
        .reduce((s, b) => s + macros(a100(b.it, b.c, r.gramos[b.key])).kcal - b.it.kcal, 0);
      const agr = totalDia(r.extras);
      const tot = { kcal: ef.tot.kcal + fuera.kcal, p: ef.tot.p + fuera.p, c: ef.tot.c + fuera.c, g: ef.tot.g + fuera.g };
      const dif = tot.kcal - a.objetivo;
      const dentro = tot.kcal >= rg.kcal[0] && tot.kcal <= rg.kcal[1];
      resumen = `
        <ul class="list cuenta num">
          <li><span class="grow">Plan base</span><b>${fmt(totBase.kcal)}</b></li>
          ${quit.kcal ? `<li class="menos"><span class="grow">Quitado (${r.quitados.length})</span><b>−${fmt(quit.kcal)}</b></li>` : ''}
          ${Math.round(ajusteG) ? `<li class="${ajusteG > 0 ? 'mas' : 'menos'}"><span class="grow">Gramos cambiados</span><b>${ajusteG > 0 ? '+' : '−'}${fmt(Math.abs(ajusteG))}</b></li>` : ''}
          ${agr.kcal ? `<li class="mas"><span class="grow">Agregado (${r.extras.length})</span><b>+${fmt(agr.kcal)}</b></li>` : ''}
          ${fuera.kcal ? `<li class="mas"><span class="grow">Extras en Comida</span><b>+${fmt(fuera.kcal)}</b></li>` : ''}
          <li class="total"><span class="grow">Total del día</span><b>${fmt(tot.kcal)} kcal</b></li>
        </ul>
        <div class="veredicto ${dentro ? 'ok' : dif > 0 ? 'bad' : 'under'}">
          ${dif > 0 ? `Te pasas <b>${fmt(dif)} kcal</b> de tu objetivo (${fmt(a.objetivo)})` : `Te faltan <b>${fmt(-dif)} kcal</b> para tu objetivo (${fmt(a.objetivo)})`}
          <div class="small">${dentro ? 'Dentro de tu rango ' : 'Fuera de tu rango '}${fmt(rg.kcal[0])}–${fmt(rg.kcal[1])}${tot.kcal > rg.kcal[1] ? '. Mañana vuelves al plan.' : ''}</div>
        </div>
        ${mini(tot, rg)}`;
    } else {
      const falta = a.objetivo - totBase.kcal;
      resumen = `${mini(totBase, rg)}
        ${falta > 0 ? `<div class="warn-box">Este menú base suma <b>${fmt(totBase.kcal)} kcal</b>; tu objetivo es <b>${fmt(a.objetivo)}</b> (faltan ~${fmt(falta)}). Síguelo y agrega o ajusta porciones para llegar.</div>` : ''}
        <button class="btn block" id="seguir" style="margin-top:12px">${r ? 'Cambiar a este plan para ' : 'Seguir este plan '}${f === hoy() ? 'hoy' : 'el ' + fechaLarga(f)}</button>
        ${r ? `<p class="small muted" style="margin:8px 0 0">Ese día ya sigues ${h(App.planEfectivo(f).titulo)}; al cambiar se pierden sus ajustes.</p>` : ''}`;
    }

    main.innerHTML = `${tabs}
      <div class="row between" style="margin-bottom:8px"><input type="date" id="pf" value="${f}" max="${hoy()}" aria-label="Fecha"></div>
      <div class="cats" style="margin-bottom:8px">${DIAS7.map((n, i) => `<button class="chip ${i === dia ? 'on' : ''}" data-d="${i}">${n.slice(0, 3)}${r && r.plan === vista && r.dia === i ? ' ✓' : ''}</button>`).join('')}</div>
      <div class="card"><h2>${siguiendo ? 'Hoy sigues' : 'Plan'} ${h(pl.nombre)} · ${d.dia}</h2>${resumen}</div>
      ${COMIDAS.map(c => tarjeta(c, base.filter(b => b.c === c), siguiendo ? r : null)).join('')}
      ${siguiendo ? '<button class="btn ghost block small" id="dejar">Dejar de seguir este plan ese día</button>' : ''}
      <p class="small muted" style="text-align:center">El plan base no se modifica. Tus cambios se guardan solo para ese día.</p>`;

    enlazarTabs(main);
    $('#pf', main).onchange = e => { fechaVista = e.target.value || hoy(); const rr = reg(fechaVista); dia = rr ? rr.dia : idxDe(fechaVista); if (rr) vista = rr.plan; App.ir('planes'); };
    main.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { dia = +b.dataset.d; App.ir('planes'); });
    const sg = $('#seguir', main);
    if (sg) sg.onclick = () => { guardar(f, { plan: vista, dia, quitados: [], gramos: {}, extras: [] }); App.toast('Plan activado. Ajusta lo que comas.'); App.ir('planes'); };
    const dj = $('#dejar', main);
    if (dj) dj.onclick = () => { const prev = reg(f); guardar(f, null); App.ir('planes'); App.toast('Plan desactivado', { texto: 'Deshacer', fn: () => { guardar(f, prev); App.ir('planes'); } }); };
    if (!siguiendo) return;

    const editar = fn => { const rr = reg(f); fn(rr); guardar(f, rr); App.ir('planes'); };
    main.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => editar(rr => {
      const k = b.dataset.quitar; rr.quitados = rr.quitados.includes(k) ? rr.quitados.filter(x => x !== k) : rr.quitados.concat(k);
    }));
    main.querySelectorAll('[data-gr]').forEach(b => b.onclick = () => {
      const k = b.dataset.gr, bi = base.find(x => x.key === k);
      cambiarGramos(bi, reg(f).gramos[k], gr => editar(rr => { if (gr == null || gr === bi.it.gr) delete rr.gramos[k]; else rr.gramos[k] = gr; }));
    });
    main.querySelectorAll('[data-extra]').forEach(b => b.onclick = () => {
      const id = b.dataset.extra; let quitado;
      editar(rr => { quitado = rr.extras.find(x => x.id === id); rr.extras = rr.extras.filter(x => x.id !== id); });
      App.toast(`${quitado.nombre} quitado`, { texto: 'Deshacer', fn: () => editar(rr => rr.extras.push(quitado)) });
    });
    main.querySelectorAll('[data-agregar]').forEach(b => b.onclick = () =>
      App.elegirAlimento(b.dataset.agregar, item => { const rr = reg(f); rr.extras.push({ ...item, id: uid(), estado: item.estado }); guardar(f, rr); }));
  });

  function enlazarTabs(main) { main.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { vista = b.dataset.v; App.ir('planes'); }); }

  function mini(t, rg) {
    const st = (v, [mn, mx]) => v > mx ? 'bad' : v >= mn ? 'ok' : 'under';
    return `<div class="preview" style="margin:12px 0 4px">${[['kcal', 'kcal'], ['p', 'prot'], ['c', 'carbos'], ['g', 'grasa']].map(([k, l]) =>
      `<div class="mini ${st(t[k], rg[k])}"><b class="num">${fmt(t[k])}</b><span>${l}</span></div>`).join('')}</div>`;
  }

  function tarjeta(c, base, r) {
    if (!base.length && !(r && r.extras.some(x => x.comida === c))) return '';
    const extras = r ? r.extras.filter(x => x.comida === c) : [];
    const filas = base.map(({ it, key }) => {
      const quitado = r && r.quitados.includes(key);
      const gr = r && r.gramos[key] != null ? r.gramos[key] : it.gr;
      const kc = it.kcal / it.gr * gr, cambio = gr !== it.gr;
      return `<li class="${quitado ? 'quitado' : ''}"><div class="info"><div class="name">${h(it.nombre)}</div>
        <div class="macros num">${cambio ? `<s>${fmt(it.gr)}</s> → <b>${fmt(gr)} g</b>` : fmt(gr) + ' g'} · ${fmt(kc)} kcal${cambio && !quitado ? ` <span class="${kc > it.kcal ? 'txt-mas' : 'txt-menos'}">(${kc > it.kcal ? '+' : '−'}${fmt(Math.abs(kc - it.kcal))})</span>` : ''}${quitado ? ` <span class="txt-menos">(−${fmt(kc)})</span>` : ''} · P ${fmt(it.p / it.gr * gr, 1)}${it.nota ? ' · ' + h(it.nota) : ''}</div></div>
        ${r ? `${quitado ? '' : `<button class="btn ghost small" data-gr="${key}" aria-label="Cambiar gramos">g</button>`}
          <button class="btn ${quitado ? '' : 'ghost'} small" data-quitar="${key}" aria-label="${quitado ? 'Volver a poner' : 'Quitar'}">${quitado ? '↺' : '✕'}</button>` : ''}</li>`;
    }).join('') + extras.map(x => {
      const v = macros(x);
      return `<li class="extra"><div class="info"><div class="name">＋ ${h(x.nombre)}${x.estado ? ` <span class="small muted">${h(x.estado)}</span>` : ''}</div>
        <div class="macros num">${fmt(x.gr)} g · <span class="txt-mas">+${fmt(v.kcal)} kcal</span> · P ${fmt(v.p, 1)} · C ${fmt(v.c, 1)} · G ${fmt(v.g, 1)}</div></div>
        <button class="btn ghost small" data-extra="${x.id}" aria-label="Quitar agregado">✕</button></li>`;
    }).join('');
    const kc = base.reduce((s, b) => s + b.it.kcal, 0);
    return `<section class="card meal"><div class="meal-head"><h3>${NOMBRES[c]}</h3><span class="kc num">${fmt(kc)} kcal base</span></div>
      <ul>${filas}</ul>${r ? `<button class="add" data-agregar="${c}">＋ Agregar alimento</button>` : ''}</section>`;
  }

  function cambiarGramos(bi, actual, listo) {
    const it = bi.it;
    const sh = App.hoja(`<h3>${h(it.nombre)}</h3>
      <p class="small muted" style="margin:-6px 0 10px">Plan: ${fmt(it.gr)} g = ${fmt(it.kcal)} kcal · por 100 g: ${fmt(it.kcal / it.gr * 100)} kcal</p>
      <input class="big-input num" id="g" type="number" inputmode="decimal" value="${actual ?? it.gr}">
      <div class="quick">${[0.5, 0.75, 1.25, 1.5].map(k => `<button class="chip" data-k="${k}">${Math.round(it.gr * k)} g</button>`).join('')}</div>
      <div class="preview" id="pv"></div>
      <button class="btn block" id="ok">Guardar porción</button>
      <button class="btn ghost block small" id="rest" style="margin-top:8px">Volver a los ${fmt(it.gr)} g del plan</button>`);
    const g = $('#g', sh);
    const upd = () => {
      const v = parseFloat(g.value.replace(',', '.')) || 0, k = v / it.gr, d = it.kcal * k - it.kcal;
      $('#pv', sh).innerHTML = `<div><b class="num">${fmt(it.kcal * k)}</b><span>kcal</span></div><div><b class="num ${d > 0 ? 'txt-mas' : 'txt-menos'}">${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))}</b><span>vs plan</span></div><div><b class="num">${fmt(it.p * k, 1)}</b><span>prot</span></div><div><b class="num">${fmt(it.c * k, 1)}</b><span>carbos</span></div>`;
    };
    g.oninput = upd; upd();
    sh.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { g.value = Math.round(it.gr * +b.dataset.k); upd(); });
    $('#ok', sh).onclick = () => { const v = parseFloat(g.value.replace(',', '.')); if (!(v > 0)) return App.toast('Indica los gramos'); App.cerrarHoja(); listo(v); };
    $('#rest', sh).onclick = () => { App.cerrarHoja(); listo(null); };
  }

  /* ---------- Tabla de alimentos por 100 g ---------- */
  function tabla() {
    const todos = window.DATA.alimentos.concat(Store.get('alimentosPropios', []));
    const cats = ['todos', ...new Set(todos.map(x => x.cat))];
    let lista = tcat === 'todos' ? todos : todos.filter(x => x.cat === tcat);
    if (tq) lista = lista.filter(x => norm(x.nombre + ' ' + (x.estado || '')).includes(norm(tq)));
    return `<input type="search" id="tq" placeholder="Buscar alimento…" value="${h(tq)}">
      <div class="cats">${cats.map(c => `<button class="chip ${c === tcat ? 'on' : ''}" data-tc="${h(c)}">${c === 'todos' ? 'Todos' : h(c)}</button>`).join('')}</div>
      <div class="card" style="padding:6px 12px"><table class="t100 num"><thead><tr><th>Alimento · 100 g</th><th>kcal</th><th>P</th><th>C</th><th>G</th></tr></thead>
      <tbody>${lista.map(x => `<tr data-t="${x.id}"><td><b>${h(x.nombre)}</b>${x.estado ? `<br><span class="small muted">${h(x.estado)}</span>` : ''}</td><td>${fmt(x.kcal)}</td><td>${fmt(x.p, 1)}</td><td>${fmt(x.c, 1)}</td><td>${fmt(x.g, 1)}</td></tr>`).join('')}</tbody></table>
      ${lista.length ? '' : '<div class="empty">Sin resultados.</div>'}</div>
      <p class="small muted" style="text-align:center">Toca un alimento para calcular gramos y agregarlo a hoy.</p>`;
  }
  function enlazarTabla(main) {
    $('#tq', main).oninput = e => { tq = e.target.value; const pos = e.target.selectionStart; App.ir('planes'); const n = $('#tq'); n.focus(); n.setSelectionRange(pos, pos); };
    main.querySelectorAll('[data-tc]').forEach(b => b.onclick = () => { tcat = b.dataset.tc; App.ir('planes'); });
    main.querySelectorAll('[data-t]').forEach(tr => tr.onclick = () => {
      const x = window.DATA.alimentos.concat(Store.get('alimentosPropios', [])).find(a => a.id === tr.dataset.t);
      calculadora(x);
    });
  }
  function calculadora(x) {
    const r = reg(hoy());
    const sh = App.hoja(`<h3>${h(x.nombre)} <span class="small muted">${h(x.estado || '')}</span></h3>
      <p class="small muted" style="margin:-6px 0 10px">Por 100 g: ${fmt(x.kcal)} kcal · P ${fmt(x.p, 1)} · C ${fmt(x.c, 1)} · G ${fmt(x.g, 1)}</p>
      <input class="big-input num" id="g" type="number" inputmode="decimal" value="100">
      <div class="quick">${[50, 100, 150, 200].map(v => `<button class="chip" data-g="${v}">${v} g</button>`).join('')}</div>
      <div class="preview" id="pv"></div>
      <p class="small muted" style="margin:0 0 8px">Agregar a hoy ${r ? '(como extra de tu plan)' : '(en Comida)'}:</p>
      <div class="grid2">${COMIDAS.map(c => `<button class="btn small" data-c="${c}">${NOMBRES[c]}</button>`).join('')}</div>`);
    const g = $('#g', sh);
    const upd = () => { const v = parseFloat(g.value.replace(',', '.')) || 0, k = v / 100;
      $('#pv', sh).innerHTML = `<div><b class="num">${fmt(x.kcal * k)}</b><span>kcal</span></div><div><b class="num">${fmt(x.p * k, 1)}</b><span>prot</span></div><div><b class="num">${fmt(x.c * k, 1)}</b><span>carbos</span></div><div><b class="num">${fmt(x.g * k, 1)}</b><span>grasa</span></div>`; };
    g.oninput = upd; upd();
    sh.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { g.value = b.dataset.g; upd(); });
    sh.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const v = parseFloat(g.value.replace(',', '.')); if (!(v > 0)) return App.toast('Indica los gramos');
      const item = { id: uid(), comida: b.dataset.c, foodId: x.id, nombre: x.nombre, estado: x.estado, gr: v, kcal100: x.kcal, p100: x.p, c100: x.c, g100: x.g };
      const rr = reg(hoy());
      if (rr) { rr.extras.push(item); guardar(hoy(), rr); }
      else { const all = Store.get('comida', {}); all[hoy()] = (all[hoy()] || []).concat(item); Store.set('comida', all); }
      App.cerrarHoja(); App.toast(`${x.nombre} · ${fmt(v)} g agregado a ${NOMBRES[b.dataset.c].toLowerCase()}`);
    });
  }

  App.planesFilas = () => {
    const filas = [['Fecha', 'Plan', 'Comida', 'Alimento', 'Tipo', 'Gramos', 'Kcal']];
    Object.keys(registros()).sort().forEach(f => {
      const r = reg(f), ef = App.planEfectivo(f);
      itemsDe(r.plan, r.dia).forEach(b => {
        const q = r.quitados.includes(b.key), gr = r.gramos[b.key];
        if (q) filas.push([f, ef.titulo, b.c, b.it.nombre, 'quitado', b.it.gr, -b.it.kcal]);
        else if (gr != null) filas.push([f, ef.titulo, b.c, b.it.nombre, `gramos ${b.it.gr}→${gr}`, gr, Math.round(b.it.kcal / b.it.gr * gr - b.it.kcal)]);
      });
      r.extras.forEach(x => filas.push([f, ef.titulo, x.comida, x.nombre, 'agregado', x.gr, Math.round(macros(x).kcal)]));
      filas.push([f, ef.titulo, '', 'TOTAL PLAN CON AJUSTES', '', '', Math.round(ef.tot.kcal)]);
    });
    return filas;
  };
})();
