/* Sección MEWING: postura de la lengua, recordatorios del día, práctica guiada y tus videos */
(function () {
  const { $, h, hoy, parse, sumarDias, lunesDe } = App;
  const MOMENTOS = [['manana', 'Mañana'], ['tarde', 'Tarde'], ['noche', 'Noche']];
  // Video que ya estaba en tu rutina de yoga facial (viernes: cuello, papada y mewing)
  const VIDEOS_BASE = [{ titulo: 'Lengua en el paladar mirando hacia arriba (de tu yoga del viernes)', url: 'https://www.tiktok.com/@faceyogaexpert/video/6971743523359984901' }];
  let timer = { id: null, restante: 0, total: 120 };
  let wake = null;

  const log = () => Store.get('mewing', {});
  const deFecha = f => log()[f] || { momentos: [], practica: 0 };
  function guardar(f, v) { const all = log(); all[f] = v; Store.set('mewing', all); }
  const hecho = f => { const r = log()[f]; return !!r && (r.momentos.length > 0 || r.practica > 0); };
  function semana() { const ini = lunesDe(hoy()); let n = 0; for (let i = 0; i < 7; i++) if (hecho(sumarDias(ini, i))) n++; return n; }
  function racha() {
    let f = hecho(hoy()) ? hoy() : sumarDias(hoy(), -1), n = 0;
    while (hecho(f) && n < 400) { n++; f = sumarDias(f, -1); }
    return n;
  }
  const links = () => Store.get('mewingLinks', []);

  App.registrar('mewing', main => {
    const reg = deFecha(hoy());
    const activo = !!timer.id;
    main.innerHTML = `
      <div class="card"><div class="stat-grid">
        <div class="stat"><div class="label">Racha</div><div class="value num">${racha()}<small> días</small></div></div>
        <div class="stat"><div class="label">Esta semana</div><div class="value num">${semana()}<small>/7</small></div></div>
      </div></div>

      <div class="card"><h2>Revisé mi lengua</h2>
        <p class="small muted" style="margin-top:-4px">Tres veces al día, un momento: ¿la lengua está arriba y la mandíbula suelta?</p>
        <div class="row">${MOMENTOS.map(([k, l]) => `<button class="chip grow ${reg.momentos.includes(k) ? 'on' : ''}" data-m="${k}">${reg.momentos.includes(k) ? '✓ ' : ''}${l}</button>`).join('')}</div>
      </div>

      <div class="card"><h2>Práctica guiada</h2>
        <p class="small muted" style="margin-top:-4px">Dos minutos sentado o en la Forma 24 de Taichi, respirando por la nariz.</p>
        <div class="timer-big num" id="mw-t">${mmss(activo ? timer.restante : timer.total)}</div>
        <div class="row">
          <div class="seg grow" id="mw-min">${[1, 2, 3].map(m => `<button data-min="${m}" class="${timer.total === m * 60 ? 'on' : ''}">${m} min</button>`).join('')}</div>
          <button class="btn acento small" id="mw-go">${activo ? 'Pausar' : 'Empezar'}</button>
        </div>
        ${reg.practica ? `<p class="small muted" style="margin:10px 0 0">Hoy: ${reg.practica} min de práctica.</p>` : ''}
      </div>

      <div class="card"><h2>Cómo hacerlo</h2>
        <ol class="puntos">
          <li><b>Lengua:</b> toda apoyada en el paladar, también la parte de atrás. La punta queda detrás de los dientes de arriba, sin empujarlos.</li>
          <li><b>Labios:</b> cerrados y relajados.</li>
          <li><b>Dientes:</b> apenas juntos o un poco separados, sin apretar.</li>
          <li><b>Respiración:</b> por la nariz, lenta.</li>
          <li><b>Postura:</b> cuello largo y barbilla neutra, como en tu postura de pared del sábado.</li>
        </ol>
      </div>

      <div class="card aviso"><b>Antes de empezar</b>
        <p class="small" style="margin:6px 0 0">La evidencia del mewing en adultos es débil: tómalo como un hábito de postura, no como una promesa de cambiar la mandíbula. La presión es suave; no aprietes con fuerza. Si te duele la mandíbula, la cabeza o el oído, para y coméntalo con un profesional.</p>
      </div>

      <div class="card"><h2>Videos</h2>
        <ul class="list">
          ${VIDEOS_BASE.concat(links()).map((v, i) => `<li><a class="grow" href="${h(v.url)}" target="_blank" rel="noopener" style="color:var(--text)">${h(v.titulo || v.url)}</a>${i >= VIDEOS_BASE.length ? `<button class="del" data-quitar="${i - VIDEOS_BASE.length}" aria-label="Quitar">×</button>` : ''}</li>`).join('')}
        </ul>
        <form id="mw-add" style="margin-top:10px">
          <label class="field"><span>Agrega los videos del chico del mewing (pega el enlace)</span><input type="text" name="url" inputmode="url" placeholder="https://www.tiktok.com/…"></label>
          <label class="field"><span>Nombre (opcional)</span><input type="text" name="titulo" placeholder="Ej.: mewing paso a paso"></label>
          <button class="btn ghost block">Guardar video</button>
        </form>
        <p class="small muted" style="margin:10px 0 0">Los videos necesitan internet. Los ejercicios de cuello y papada siguen en Yoga, el viernes.</p>
      </div>`;

    main.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const r = deFecha(hoy()), k = b.dataset.m;
      r.momentos = r.momentos.includes(k) ? r.momentos.filter(x => x !== k) : r.momentos.concat(k);
      guardar(hoy(), r); App.ir('mewing');
    });
    main.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { if (timer.id) return; timer.total = +b.dataset.min * 60; App.ir('mewing'); });
    $('#mw-go', main).onclick = alternar;
    main.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => {
      const l = links(), i = +b.dataset.quitar, q = l.splice(i, 1)[0]; Store.set('mewingLinks', l); App.ir('mewing');
      App.toast('Video quitado', { texto: 'Deshacer', fn: () => { const x = links(); x.splice(i, 0, q); Store.set('mewingLinks', x); App.ir('mewing'); } });
    });
    $('#mw-add', main).onsubmit = e => {
      e.preventDefault();
      const el = e.target.elements, url = el.url.value.trim(), titulo = el.titulo.value.trim();
      if (!/^https:\/\/\S+$/i.test(url)) { App.toast('Pega un enlace que empiece con https://'); return; }
      Store.set('mewingLinks', links().concat({ url, titulo })); App.toast('Video guardado'); App.ir('mewing');
    };
  });

  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function alternar() {
    if (timer.id) { clearInterval(timer.id); timer.id = null; soltar(); App.ir('mewing'); return; }
    if (!timer.restante || timer.restante <= 0 || timer.restante > timer.total) timer.restante = timer.total;
    mantener();
    timer.id = setInterval(() => {
      timer.restante--;
      const el = document.getElementById('mw-t'); if (el) el.textContent = mmss(Math.max(0, timer.restante));
      if (timer.restante <= 0) {
        clearInterval(timer.id); timer.id = null; soltar();
        try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) {}
        const r = deFecha(hoy()); r.practica = (r.practica || 0) + Math.round(timer.total / 60); guardar(hoy(), r);
        timer.restante = 0;
        App.toast('Práctica de mewing hecha');
        if (Store.get('ultimaSeccion') === 'mewing') App.ir('mewing');
      }
    }, 1000);
    App.ir('mewing');
  }
  async function mantener() { try { wake = await navigator.wakeLock.request('screen'); } catch (e) {} }
  function soltar() { try { wake && wake.release(); } catch (e) {} wake = null; }

  App.mewingFilas = () => {
    const all = log(), filas = [['Fecha', 'Revisiones del día', 'Momentos', 'Práctica (min)']];
    Object.keys(all).sort().forEach(f => filas.push([f, all[f].momentos.length, all[f].momentos.join(', '), all[f].practica || 0]));
    return filas;
  };
})();
