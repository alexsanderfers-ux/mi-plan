/* Sección PESO */
(function () {
  const { $, h, hoy, fechaLarga, fechaCorta, fmt, semanas, parse, lunesDe, sumarDias } = App;
  let rango = 90;

  App.registrar('peso', main => {
    // Se guarda siempre en kg; se muestra en la unidad elegida en Ajustes
    const peso = Store.get('peso', []).map(p => ({ ...p, kg: App.aPeso(p.kg) }));
    const U = App.unidadPeso();
    const sem = semanas(peso);
    const actual = sem.find(s => s.inicio === lunesDe(hoy()));
    const ultimaSem = sem[sem.length - 1];
    const ref = actual || ultimaSem;
    const prev = ref ? sem[sem.indexOf(ref) - 1] : null;
    const diff = ref && prev ? ref.prom - prev.prom : null;
    const ultimo = peso[peso.length - 1];
    const deHoy = peso.find(p => p.fecha === hoy());

    main.innerHTML = `
      <div class="card">
        <div class="stat-grid">
          <div class="stat hero">
            <div class="label">${actual ? 'Promedio de esta semana' : ref ? 'Promedio semana del ' + fechaCorta(ref.inicio) : 'Promedio semanal'}</div>
            <div class="value num">${ref ? fmt(ref.prom, 2) : '—'} <small>${U}</small></div>
            <div class="small">${diff == null ? '<span class="muted">Necesitas dos semanas de registros para comparar.</span>'
              : `<span class="delta ${diff <= 0 ? 'down' : 'up'} num">${diff > 0 ? '+' : diff < 0 ? '−' : ''}${fmt(Math.abs(diff), 2)} ${U}</span> <span class="muted">vs semana anterior</span>`}</div>
          </div>
          <div class="stat"><div class="label">Último registro</div><div class="value num">${ultimo ? fmt(ultimo.kg, 1) : '—'} <small>${U}</small></div><div class="small muted">${ultimo ? fechaCorta(ultimo.fecha) : ''}</div></div>
          <div class="stat"><div class="label">Registros semana</div><div class="value num">${ref ? ref.n : 0}<small> / 7</small></div><div class="small muted">más días = promedio más fiable</div></div>
        </div>
        ${diff != null && diff > 0 ? '<p class="small muted" style="margin:10px 2px 0">El peso diario sube y baja por agua, sal y digestión. Mira la tendencia de varias semanas, no un solo dato.</p>' : ''}
      </div>

      <form class="card" id="f-peso"><h2>${deHoy ? 'Actualizar registro' : 'Registrar peso'}</h2>
        <input class="big-input num" name="kg" type="number" step="0.1" inputmode="decimal" placeholder="${ultimo ? fmt(ultimo.kg, 1) : (U === 'lb' ? '177' : '80,3')}" value="${deHoy ? Math.round(deHoy.kg * 10) / 10 : ''}" required aria-label="Peso en ${U}">
        <div class="row" style="margin-top:10px">
          <input name="fecha" type="date" value="${hoy()}" max="${hoy()}" class="grow" aria-label="Fecha">
          <button class="btn">Guardar</button>
        </div>
        <p class="small muted" style="margin:8px 2px 0">Pésate en ayunas, después del baño, misma báscula.</p>
      </form>

      <div class="card"><div class="row between" style="margin-bottom:8px"><h2 style="margin:0">Evolución</h2>
        <div class="seg" id="rango" style="width:190px">${[[30, '30 d'], [90, '90 d'], [0, 'Todo']].map(([v, l]) => `<button data-v="${v}" class="${v === rango ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <div id="grafico"></div>
        <div class="row small muted" style="gap:16px;margin-top:6px"><span>● diario</span><span style="color:var(--accent);font-weight:700">━ promedio semanal</span></div>
      </div>

      <div class="card"><h2>Promedios semanales</h2>${tablaSemanas(sem)}</div>
      <div class="card"><h2>Últimos registros</h2>${listaRegistros(peso)}</div>`;

    $('#f-peso', main).onsubmit = e => {
      e.preventDefault();
      const kg = App.desdePeso(parseFloat(e.target.kg.value.replace(',', '.')));
      const fecha = e.target.fecha.value || hoy();
      if (!(kg > 20 && kg < 400)) return App.toast('Revisa el valor');
      const arr = Store.get('peso', []);
      const i = arr.findIndex(p => p.fecha === fecha);
      if (i >= 0) arr[i].kg = kg; else arr.push({ fecha, kg });
      arr.sort((a, b) => a.fecha.localeCompare(b.fecha));
      Store.set('peso', arr);
      App.toast('Peso guardado');
      App.ir('peso');
    };
    main.querySelectorAll('#rango button').forEach(b => b.onclick = () => { rango = +b.dataset.v; App.ir('peso'); });
    main.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const fecha = b.dataset.del;
      const arr = Store.get('peso', []);
      const borrado = arr.find(p => p.fecha === fecha);
      Store.set('peso', arr.filter(p => p.fecha !== fecha));
      App.ir('peso');
      App.toast('Registro borrado', { texto: 'Deshacer', fn: () => { const a = Store.get('peso', []); a.push(borrado); a.sort((x, y) => x.fecha.localeCompare(y.fecha)); Store.set('peso', a); App.ir('peso'); } });
    });
    $('#grafico', main).innerHTML = grafico(peso, sem);
  });

  function tablaSemanas(sem) {
    if (!sem.length) return '<div class="empty">Aún no hay registros.</div>';
    const filas = sem.slice(-8).reverse().map(s => {
      const i = sem.indexOf(s), p = sem[i - 1];
      const d = p ? s.prom - p.prom : null;
      return `<li><span class="grow">Semana del ${fechaCorta(s.inicio)} <span class="small muted">(${s.n} reg.)</span></span>
        <b class="num">${fmt(s.prom, 2)}</b>
        <span class="delta num small ${d == null ? '' : d <= 0 ? 'down' : 'up'}" style="width:62px;text-align:right">${d == null ? '' : (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d), 2)}</span></li>`;
    }).join('');
    return `<ul class="list">${filas}</ul>`;
  }

  function listaRegistros(peso) {
    if (!peso.length) return '<div class="empty">Tu primer registro aparecerá aquí.</div>';
    return `<ul class="list">${peso.slice(-14).reverse().map(p =>
      `<li><span class="grow">${fechaLarga(p.fecha)}</span><b class="num">${fmt(p.kg, 1)} ${App.unidadPeso()}</b><button class="del" data-del="${p.fecha}" aria-label="Borrar">×</button></li>`).join('')}</ul>`;
  }

  function grafico(peso, sem) {
    const desde = rango ? sumarDias(hoy(), -rango) : '0000';
    const pts = peso.filter(p => p.fecha >= desde);
    if (pts.length < 2) return '<div class="empty">Con 2 o más registros verás aquí tu evolución.</div>';
    const W = 340, H = 220, L = 34, R = 8, T = 10, B = 24;
    const t0 = parse(pts[0].fecha).getTime(), t1 = Math.max(parse(pts[pts.length - 1].fecha).getTime(), t0 + 864e5);
    const semPts = sem.map(s => ({ t: parse(s.inicio).getTime() + 3 * 864e5, kg: s.prom })).filter(s => s.t >= t0 - 3 * 864e5);
    const vals = pts.map(p => p.kg).concat(semPts.map(s => s.kg));
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = Math.max(0.3, (hi - lo) * 0.15); lo -= pad; hi += pad;
    const x = t => L + (Math.min(Math.max(t, t0), t1) - t0) / (t1 - t0) * (W - L - R);
    const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const step = (hi - lo) / 4;
    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const v = lo + step * i;
      grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 4}" y="${y(v) + 4}" text-anchor="end">${fmt(v, 1)}</text>`;
    }
    const lbl = [pts[0], pts[Math.floor(pts.length / 2)], pts[pts.length - 1]]
      .map((p, i) => `<text x="${x(parse(p.fecha).getTime())}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][i]}">${fechaCorta(p.fecha)}</text>`).join('');
    const dots = pts.map(p => `<circle cx="${x(parse(p.fecha).getTime())}" cy="${y(p.kg)}" r="2.8" fill="var(--muted)" opacity=".55"/>`).join('');
    const linea = semPts.length > 1
      ? `<polyline fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${semPts.map(s => `${x(s.t)},${y(s.kg)}`).join(' ')}"/>` +
        semPts.map(s => `<circle cx="${x(s.t)}" cy="${y(s.kg)}" r="4" fill="var(--accent)"/>`).join('')
      : '';
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de peso">${grid}${dots}${linea}${lbl}</svg>`;
  }
})();
