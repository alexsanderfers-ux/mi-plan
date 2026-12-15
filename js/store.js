/* Almacenamiento local (todo vive en el teléfono) + exportar/importar */
(function () {
  const PREFIX = 'miplan.';
  const mem = {}; // respaldo en memoria si localStorage no está disponible

  function get(key, def) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw == null ? def : JSON.parse(raw);
    } catch (e) {
      return key in mem ? mem[key] : def;
    }
  }
  function set(key, val) {
    mem[key] = val;
    try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); } catch (e) { /* sin almacenamiento */ }
  }

  // Pide al navegador que no borre los datos (importante en iPhone)
  function pedirPersistencia() {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  /* ---------- Respaldo completo (JSON) ---------- */
  const KEYS = ['peso', 'comida', 'alimentosPropios', 'ajustes', 'recientes', 'rutina', 'entreno', 'yoga', 'notas', 'tema', 'unidadPeso', 'unidadCarga', 'planDia', 'cicloInicio', 'checkins', 'rutinaVersion', 'mewing', 'mewingLinks', 'bienestar', 'bienestarTengo', 'simetria', 'planInicio', 'rutinaBase', 'rutinaMantener'];
  function respaldo() {
    const out = { app: 'mi-plan', version: 1, fecha: new Date().toISOString() };
    KEYS.forEach(k => { out[k] = get(k, null); });
    return out;
  }
  function restaurar(obj) {
    if (!obj || (obj.app !== 'mi-plan' && obj.app !== 'evolucion')) throw new Error('El archivo no es un respaldo de esta app');
    KEYS.forEach(k => { if (obj[k] != null) set(k, obj[k]); });
  }

  /* ---------- CSV de peso (importar historial) ---------- */
  function importarPesoCSV(texto) {
    const lineas = texto.replace(/\r/g, '').split('\n').filter(Boolean);
    const sep = (lineas[0].match(/;/g) || []).length >= (lineas[0].match(/,/g) || []).length ? ';' : ',';
    const peso = get('peso', []);
    let n = 0;
    lineas.forEach(l => {
      const [f, kg] = l.split(sep).map(s => s.trim().replace(/"/g, ''));
      const fecha = normFecha(f);
      const valor = parseFloat(String(kg || '').replace(',', '.'));
      if (fecha && valor > 20 && valor < 400) {
        const i = peso.findIndex(x => x.fecha === fecha);
        if (i >= 0) peso[i].kg = valor; else peso.push({ fecha, kg: valor });
        n++;
      }
    });
    peso.sort((a, b) => a.fecha.localeCompare(b.fecha));
    set('peso', peso);
    return n;
  }
  function normFecha(s) {
    if (!s) return null;
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/); // dd/mm/aaaa
    if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    return null;
  }

  /* ---------- Excel (.xlsx) sin librerías ---------- */
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) { // files: [{name, text}] → Blob (zip sin compresión)
    const enc = new TextEncoder(), chunks = [], central = [];
    let offset = 0;
    files.forEach(f => {
      const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, name.length, true);
      chunks.push(h.buffer, name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(c.buffer, name);
      offset += 30 + name.length + data.length;
    });
    const size = central.reduce((s, b) => s + (b.byteLength || b.length), 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, size, true); e.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, e.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function col(i) { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function sheetXml(rows) {
    const body = rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((v, ci) => {
      const ref = col(ci) + (ri + 1);
      if (v == null || v === '') return '';
      return typeof v === 'number'
        ? `<c r="${ref}"><v>${v}</v></c>`
        : `<c r="${ref}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`;
    }).join('') + '</row>').join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
  }
  function xlsx(sheets) { // sheets: [{name, rows}]
    const files = [
      { name: '[Content_Types].xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>` },
      ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, text: sheetXml(s.rows) })),
    ];
    return zip(files);
  }

  function exportarExcel() {
    const peso = get('peso', []);
    const comida = get('comida', {});
    const filasComida = [['Fecha', 'Comida', 'Alimento', 'Estado', 'Gramos', 'Kcal', 'Proteína g', 'Carbos g', 'Grasa g']];
    Object.keys(comida).sort().forEach(f => comida[f].forEach(it => {
      const v = App.macros(it);
      if (it.tipo === 'texto') filasComida.push([f, it.comida, it.texto, 'descrito, sin gramos', '', '', '', '', '']);
      else filasComida.push([f, it.comida, it.nombre, it.estado || '', it.gr, r1(v.kcal), r1(v.p), r1(v.c), r1(v.g)]);
    }));
    const filasDia = [['Fecha', 'Kcal', 'Proteína g', 'Carbos g', 'Grasa g']];
    const fechas = [...new Set(Object.keys(comida).concat(Object.keys(get('planDia', {}))))].sort();
    fechas.forEach(f => {
      const pl = App.planEfectivo ? App.planEfectivo(f) : null;
      const t = App.totalDia((comida[f] || []).concat(pl ? pl.items : []));
      if (t.kcal) filasDia.push([f, r1(t.kcal), r1(t.p), r1(t.c), r1(t.g)]);
    });
    const blob = xlsx([
      { name: 'Peso', rows: [['Fecha', 'Peso kg', 'Peso lb'], ...peso.map(p => [p.fecha, p.kg, r1(p.kg * App.LB)])] },
      { name: 'Peso semanal', rows: [['Semana (lunes)', 'Promedio kg', 'Registros'], ...App.semanas(peso).map(s => [s.inicio, r1(s.prom, 2), s.n])] },
      { name: 'Comida', rows: filasComida },
      { name: 'Totales diarios', rows: filasDia },
      { name: 'Planes (ajustes)', rows: App.planesFilas ? App.planesFilas() : [] },
      { name: 'Entreno', rows: App.entrenoFilas ? App.entrenoFilas() : [] },
      { name: 'Yoga', rows: App.yogaFilas ? App.yogaFilas() : [] },
      { name: 'Mewing', rows: App.mewingFilas ? App.mewingFilas() : [] },
      { name: 'Recuperación', rows: App.bienestarFilas ? App.bienestarFilas() : [] },
      { name: 'Simetría', rows: App.simetriaFilas ? App.simetriaFilas() : [] },
      { name: 'Revisión', rows: App.revisionFilas ? App.revisionFilas() : [] },
    ]);
    descargar(blob, `evolucion-${App.hoy()}.xlsx`);
  }
  const r1 = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

  function descargar(blob, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function exportarRespaldo() {
    descargar(new Blob([JSON.stringify(respaldo(), null, 1)], { type: 'application/json' }), `evolucion-respaldo-${App.hoy()}.json`);
    set('ultimoRespaldo', App.hoy());
  }

  window.Store = { get, set, pedirPersistencia, respaldo, restaurar, importarPesoCSV, exportarExcel, exportarRespaldo };
})();
