// Question-style search over data/dcc_regs.json (DCC Regulations page,
// dcc_regs.html). No server and no AI: it turns a question into words
// (dropping filler like "how do I"), adds close synonyms (deadline ~ within /
// days / hours), reads Spanish questions through a small glossary, and ranks
// every paragraph group of every section with BM25 plus boosts for title hits,
// phrase hits and the kind of question (how long / how much / can I).
// Works in the browser (window.DccSearch) and in Node (scripts/test_dcc_search.js).
(function (root) {
  'use strict';

  const strip = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const STOP_EN = new Set(('a an the and or of to in on at for from by with without as is are was were be been being am do does did done doing have has had having i we you he she it they them my our your their its this that these those there here what which who whom whose when where why how can could should would will shall may might must if then than so such not no yes any all each every some more most other into about over under between per also only just very too out up down off again further once get got need needs needed want like tell me us please know').split(' '));
  const STOP_ES = new Set(('el la los las un una unos unas y o de del al en con sin por para como es son era fue ser estar esta este estos estas esa ese eso esto que cual cuales quien quienes cuando donde cuanto cuanta cuantos cuantas porque se si no mi mis su sus nos yo tu te lo le les me puede pueden puedo podemos debe deben debo hay ha han hacer hace tiene tienen tengo tener cada todo todos toda todas mas menos muy tambien solo sobre entre desde hasta ya les ante bajo segun tras ni pero aunque donde quiero necesito saber dime favor').split(' '));

  // Light stemmer: enough to match license/licenses/licensee/licensed, test/testing/tested.
  function stem(w) {
    if (w.length < 4 || /\d/.test(w)) return w;
    const rules = [[/ies$/, 'y'], [/(ss|us)$/, '$1'], [/sses$/, 'ss'], [/([^aeiou])es$/, '$1'], [/s$/, ''],
      [/(ing|ed)$/, ''], [/ation$/, ''], [/ion$/, ''], [/ment$/, ''], [/ly$/, ''], [/er$/, ''], [/ee$/, ''], [/e$/, '']];
    let out = w;
    for (const [re, rep] of rules) {
      if (re.test(out)) { const n = out.replace(re, rep); if (n.length >= 3) { out = n; if (!/^(ies|sses)/.test(re.source)) break; } }
    }
    return out;
  }

  // Synonym groups (English). A query word pulls in its group at half weight.
  const GROUPS = [
    'deadline within hours days time limit period timeframe late no later than',
    'fee cost price payment pay charge fees',
    'license licensee licensed permit authorization',
    'destroy destruction dispose disposal waste discard',
    'transport transfer shipment shipping delivery deliver manifest driver vehicle transportation',
    'label labeling labelling packaging package container warning',
    'test testing laboratory lab certificate analysis sample coa batch',
    'sell sale sold retail retailer dispensary customer purchase',
    'record records retain retention keep documentation maintain log',
    'security camera surveillance alarm video guard lock',
    'track trace metrc tag tags identification',
    'employee worker staff personnel badge training',
    'minor minors age underage under 21 years old',
    'inventory count audit reconcile reconciliation',
    'pesticide contaminant microbial metals mycotoxin residual solvents',
    'thc potency cannabinoid cannabinoids milligram mg concentration',
    'recall reject rejection return quarantine failed',
    'cultivation cultivate grow plant plants canopy harvest',
    'manufacture manufacturing extraction extract solvent processing infused product',
    'edible edibles serving dose dosage',
    'preroll pre-roll joint infused',
    'renew renewal expire expiration expired',
    'violation penalty fine discipline suspend suspension revoke revocation citation enforcement',
    'advertise advertising advertisement marketing promotion sign billboard',
    'premises building facility location site area',
    'owner ownership ownership change transfer sale business',
    'delivery deliver driver vehicle',
    'report reporting notify notification notice',
    'insurance bond',
    'hours operating open close closing',
    'free sample samples giveaway',
    'storage store stored storing',
    'wholesale distributor distribution'
  ].map((g) => g.split(' ').map(strip));

  // Spanish word (no accents) -> English words it points at.
  const ES_EN = {
    cannabis: 'cannabis', marihuana: 'cannabis', mariguana: 'cannabis', hierba: 'cannabis', flor: 'flower', flores: 'flower',
    licencia: 'license', licencias: 'license', licenciatario: 'licensee', permiso: 'license',
    plazo: 'within days hours deadline', plazos: 'within days hours deadline', tiempo: 'within days hours', dias: 'days', dia: 'days', horas: 'hours', hora: 'hours',
    semanas: 'weeks', meses: 'months', anos: 'years', ano: 'years', fecha: 'date',
    cuanto: 'how', cuantos: 'how many', cuantas: 'how many',
    rastreo: 'track trace', trazabilidad: 'track trace', metrc: 'metrc', etiqueta: 'tag label', etiquetas: 'tag label', etiquetado: 'labeling label',
    paquete: 'package', paquetes: 'package', empaque: 'packaging package', empaquetado: 'packaging', embalaje: 'packaging',
    inventario: 'inventory', conteo: 'count inventory', auditoria: 'audit', registro: 'record', registros: 'records', registrar: 'record', conservar: 'retain', guardar: 'retain keep',
    destruir: 'destroy', destruccion: 'destruction', desechar: 'dispose', desecho: 'waste', desechos: 'waste', residuos: 'waste', basura: 'waste', eliminar: 'destroy dispose',
    transporte: 'transport', transportar: 'transport', transferencia: 'transfer', transferir: 'transfer', envio: 'shipment', envios: 'shipment', entrega: 'delivery', entregar: 'deliver', manifiesto: 'manifest',
    conductor: 'driver', chofer: 'driver', vehiculo: 'vehicle', camion: 'vehicle truck', camioneta: 'vehicle',
    venta: 'sale', vender: 'sell', vendedor: 'seller', minorista: 'retailer', tienda: 'retailer store', dispensario: 'dispensary', cliente: 'customer', clientes: 'customer', comprar: 'purchase',
    distribuidor: 'distributor', distribucion: 'distribution', fabricante: 'manufacturer', fabricacion: 'manufacturing', manufactura: 'manufacturing', extraccion: 'extraction', solvente: 'solvent', solventes: 'solvent',
    cultivo: 'cultivation', cultivador: 'cultivator', cultivar: 'cultivate', planta: 'plant', plantas: 'plant', cosecha: 'harvest', cosechar: 'harvest', secado: 'drying', secar: 'dry',
    laboratorio: 'laboratory', prueba: 'test', pruebas: 'test', analisis: 'analysis', muestra: 'sample', muestras: 'sample', muestreo: 'sampling', certificado: 'certificate', lote: 'batch', lotes: 'batch',
    pesticida: 'pesticide', pesticidas: 'pesticide', contaminante: 'contaminant', contaminantes: 'contaminant', metales: 'metals',
    videovigilancia: 'video surveillance', vigilar: 'surveillance', seguridad: 'security', camara: 'camera', camaras: 'camera', vigilancia: 'surveillance', alarma: 'alarm', video: 'video', guardia: 'guard', cerradura: 'lock',
    empleado: 'employee', empleados: 'employee', trabajador: 'employee', trabajadores: 'employee', personal: 'staff', gafete: 'badge', credencial: 'badge', capacitacion: 'training',
    menor: 'minor', menores: 'minor', edad: 'age', anos: 'years',
    multa: 'fine penalty', multas: 'fine penalty', sancion: 'penalty', sanciones: 'penalty', suspension: 'suspension', suspender: 'suspend', revocar: 'revoke', revocacion: 'revocation', violacion: 'violation', infraccion: 'violation', disciplina: 'discipline',
    publicidad: 'advertising', anuncio: 'advertisement', anuncios: 'advertisement', letrero: 'sign', letreros: 'sign', mercadotecnia: 'marketing',
    renovar: 'renew', renovacion: 'renewal', vencer: 'expire', vencimiento: 'expiration', vencido: 'expired',
    solicitud: 'application', solicitar: 'apply', aplicar: 'apply', tarifa: 'fee', tarifas: 'fee', cuota: 'fee', costo: 'cost fee', precio: 'price',
    instalacion: 'premises facility', instalaciones: 'premises facility', local: 'premises', establecimiento: 'premises', edificio: 'building',
    dueno: 'owner', propietario: 'owner', propiedad: 'ownership', socio: 'owner', cambio: 'change',
    seguro: 'insurance', fianza: 'bond', horario: 'hours operating', horarios: 'hours operating',
    retiro: 'recall', retirar: 'recall', rechazar: 'reject', rechazo: 'rejection', devolver: 'return', devolucion: 'return', cuarentena: 'quarantine', reprobado: 'failed', reprobar: 'fail',
    potencia: 'potency', concentracion: 'concentration', miligramos: 'milligram', cannabinoides: 'cannabinoid', thc: 'thc', cbd: 'cbd',
    comestible: 'edible', comestibles: 'edible', porcion: 'serving', dosis: 'dose', preenrollado: 'preroll', porro: 'preroll', cigarro: 'preroll',
    gratis: 'free', regalo: 'free', obsequio: 'free', muestras: 'sample',
    almacenar: 'store storage', almacenamiento: 'storage', almacen: 'storage',
    notificar: 'notify', notificacion: 'notification', avisar: 'notify', reportar: 'report', reporte: 'report', informe: 'report',
    peso: 'weight', libra: 'pound', libras: 'pound', gramos: 'gram', gramo: 'gram', onza: 'ounce',
    permitido: 'allowed permitted', prohibido: 'prohibited', permitir: 'allow', prohibir: 'prohibit', requisito: 'requirement', requisitos: 'requirement', obligatorio: 'required shall',
    deber: 'shall must', debe: 'shall must', debo: 'shall must', puedo: 'may', puede: 'may',
    ajuste: 'adjustment', ajustes: 'adjustment', ajustar: 'adjust', perdida: 'loss', robo: 'theft', theft: 'theft', accidente: 'incident', incidente: 'incident',
    visitante: 'visitor', visitantes: 'visitor', bitacora: 'log', cuenta: 'account', factura: 'invoice', recibo: 'receipt',
    ropa: 'clothing', limpieza: 'sanitation', sanitario: 'sanitation', higiene: 'hygiene', plagas: 'pest', plaga: 'pest',
    aceptar: 'accept acceptance', aceptacion: 'acceptance accept', aceptado: 'accept', recibir: 'receive receiving', recepcion: 'receiving receive', recibido: 'receive',
    mantener: 'maintain', grabacion: 'recording video', grabar: 'record video', usar: 'use', uso: 'use', mostrar: 'display', exhibir: 'display', exhibicion: 'display', vitrina: 'display',
    donar: 'donate', donacion: 'donate', cerrar: 'close closing', abrir: 'open', cierre: 'closing', cambiar: 'change', modificar: 'modify modification', modificacion: 'modification',
    inspeccion: 'inspection', inspector: 'inspector inspection', inspeccionar: 'inspection', embargo: 'embargo', confiscar: 'embargo', apelar: 'appeal', apelacion: 'appeal', audiencia: 'hearing',
    envasado: 'packaging', recipiente: 'container', bolsa: 'bag package', frasco: 'container', advertencia: 'warning', simbolo: 'symbol', universal: 'universal'
  };
  const ES_HINT = /[¿¡ñáéíóú]|\b(que|cuanto|cuantos|como|puedo|debo|tiempo|tengo|para|los|las|del|una|con|por|cual|donde|cuando|licencia|dias|horas)\b/;

  function isSpanish(q) {
    const w = strip(q).split(/[^a-z0-9]+/).filter(Boolean);
    const es = w.filter((x) => STOP_ES.has(x) || ES_EN[x]).length;
    const en = w.filter((x) => STOP_EN.has(x)).length;
    return es > en && (es >= 2 || ES_HINT.test(String(q).toLowerCase()));
  }

  const synOf = {};
  GROUPS.forEach((g) => g.forEach((w) => { const k = stem(w); (synOf[k] = synOf[k] || new Set()); g.forEach((x) => { const sx = stem(x); if (sx !== k) synOf[k].add(sx); }); }));

  function tokens(s) {
    return strip(s).replace(/§/g, ' ').split(/[^a-z0-9.]+/).map((t) => t.replace(/^\.+|\.+$/g, '')).filter(Boolean);
  }
  // Words of a text, stemmed, stopwords kept (the index wants everything).
  const termsOf = (s) => tokens(s).map(stem);

  // ── Index ────────────────────────────────────────────────────────────────
  // Each section becomes chunks: a lowest-numbered paragraph ("(a) …") with the
  // paragraphs nested under it. A chunk carries its section title so title
  // words count.
  function build(data) {
    const docs = []; // {num, from, to, text, tf, len}
    const df = Object.create(null);
    for (const num of Object.keys(data.sections)) {
      const s = data.sections[num];
      const groups = [];
      s.p.forEach((row, i) => {
        if (row[0] === 0 || !groups.length) groups.push({ from: i, to: i }); else groups[groups.length - 1].to = i;
      });
      // A long run of one-line definitions ("(a) 'X' means …") would be one
      // chunk each, which is right; a short section stays whole.
      if (groups.length > 1 && s.p.reduce((n, r) => n + r[1].length, 0) < 700) groups.splice(0, groups.length, { from: 0, to: s.p.length - 1 });
      for (const g of groups) {
        const text = s.p.slice(g.from, g.to + 1).map((r) => r[1]).join(' ');
        const own = termsOf(text);
        const title = termsOf(s.t);
        const tf = Object.create(null);
        own.forEach((t) => { tf[t] = (tf[t] || 0) + 1; });
        title.forEach((t) => { tf[t] = (tf[t] || 0) + 2; });
        const d = { num, from: g.from, to: g.to, text, tf, len: own.length + title.length * 2 + 1, titleSet: new Set(title) };
        Object.keys(tf).forEach((t) => { df[t] = (df[t] || 0) + 1; });
        docs.push(d);
      }
    }
    const N = docs.length;
    const avg = docs.reduce((n, d) => n + d.len, 0) / N;
    return { data, docs, df, N, avg };
  }

  // ── Query ────────────────────────────────────────────────────────────────
  function intent(q) {
    const s = strip(q);
    return {
      when: /\b(how long|how many (days|hours|months|years)|how soon|by when|deadline|how late|when (do|must|should|can)|time limit|cuanto tiempo|cuantos dias|cuantas horas|plazo|cuando (debo|tengo|puedo))\b/.test(s),
      amount: /\b(how much|how many|maximum|minimum|limit|fee|cost|cuanto|cuantos|cuantas|maximo|minimo|limite|tarifa|costo)\b/.test(s),
      may: /\b(can|may|allowed|permitted|prohibit\w*|can't|cannot|legal|puedo|puede|permitido|prohibido|se puede)\b/.test(s),
      must: /\b(must|required|have to|need to|requirement|obligat\w+|debo|tengo que|requisito|necesito)\b/.test(s)
    };
  }

  // Query -> weighted terms [{t, w}], plus the phrase of kept words.
  function parse(q) {
    const es = isSpanish(q);
    const raw = tokens(q);
    const out = new Map();
    const add = (t, w) => { if (t && (out.get(t) || 0) < w) out.set(t, w); };
    const kept = [];
    raw.forEach((word) => {
      if (/^\d{5}(\.\d+)?$/.test(word)) { add(word, 3); return; }
      if (es && STOP_ES.has(word) && !ES_EN[word]) return;
      if (STOP_EN.has(word) && !(es && ES_EN[word])) return;
      if (es && ES_EN[word]) {
        ES_EN[word].split(' ').forEach((e) => { const st = stem(strip(e)); add(st, 1); (synOf[st] || []).forEach((x) => add(x, 0.4)); });
        kept.push(...ES_EN[word].split(' ').map((e) => stem(strip(e))));
        return;
      }
      const st = stem(word);
      add(st, 1); kept.push(st);
      (synOf[st] || []).forEach((x) => add(x, 0.4));
    });
    const shown = raw.filter((w) => !(STOP_EN.has(w) || (es && STOP_ES.has(w))) || (es && ES_EN[w]) && !STOP_ES.has(w));
    return { terms: [...out].map(([t, w]) => ({ t, w })), phrase: kept, es, shown };
  }

  const TIME = /\b(within|no later than|not later than|\d+\s*(hours?|days?|weeks?|months?|years?|business days?|calendar days?)|prior to|before|immediately)\b/i;
  const AMOUNT = /(\$\s?\d|\b\d[\d,.]*\s*(mg|milligrams?|grams?|pounds?|lbs?|ounces?|percent|%|feet|inches|per))/i;
  const MODAL = /\b(shall|must|may|prohibited|not allowed|required|shall not)\b/i;

  function search(index, q, opts) {
    opts = opts || {};
    const query = String(q || '').trim();
    if (!query) return { results: [], terms: [], es: false };
    // Section number: "15049", "§ 15049.1(b)", "section 15049"
    const m = strip(query).match(/^(?:sec(?:tion|cion)?\.?\s*|§\s*)?(\d{5}(?:\.\d+)?)\s*(?:\(([a-z0-9]+)\))?\s*$/);
    if (m && index.data.sections[m[1]]) return { results: [{ num: m[1], score: 1e9, chunks: [], direct: m[2] || '' }], terms: [], es: false, direct: true };

    const { terms, phrase, es, shown } = parse(query);
    const it = intent(query);
    const k1 = 1.4, b = 0.7;
    const bySec = new Map();
    const idf = (t) => { const n = index.df[t] || 0; return n ? Math.log(1 + (index.N - n + 0.5) / (n + 0.5)) : 0; };
    const qSet = terms.filter((x) => x.w >= 1).map((x) => x.t);

    for (const d of index.docs) {
      let score = 0, matched = 0, titleHits = 0;
      for (const { t, w } of terms) {
        const f = d.tf[t];
        if (!f) continue;
        score += w * idf(t) * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / index.avg));
        if (w >= 1) matched++;
        if (d.titleSet.has(t) && w >= 1) titleHits++;
      }
      if (!score) continue;
      // Reward chunks that hold most of the words asked about, not just one rare word.
      const cover = qSet.length ? matched / qSet.length : 1;
      score *= 0.4 + 1.2 * cover * cover;
      score += titleHits * 1.5;
      // Phrase: two consecutive question words appearing next to each other in the text.
      if (phrase.length > 1) {
        const text = ' ' + termsOf(d.text).join(' ') + ' ';
        for (let i = 0; i < phrase.length - 1; i++) if (text.includes(' ' + phrase[i] + ' ' + phrase[i + 1] + ' ')) score *= 1.25;
      }
      if (it.when && TIME.test(d.text)) score *= 1.3;
      if (it.amount && AMOUNT.test(d.text)) score *= 1.2;
      if ((it.may || it.must) && MODAL.test(d.text)) score *= 1.1;
      const e = bySec.get(d.num) || { num: d.num, chunks: [], best: 0, sum: 0 };
      e.chunks.push({ from: d.from, to: d.to, score });
      e.best = Math.max(e.best, score); e.sum += score;
      bySec.set(d.num, e);
    }
    const results = [...bySec.values()].map((e) => {
      e.chunks.sort((a, c) => c.score - a.score);
      e.chunks = e.chunks.slice(0, 3);
      const topTwo = e.chunks.slice(1, 3).reduce((n, c) => n + c.score, 0);
      e.score = e.best + 0.25 * topTwo;
      return e;
    }).sort((a, c) => c.score - a.score);
    // Drop the long tail: keep things within reach of the best hit.
    const top = results.length ? results[0].score : 0;
    return { results: results.filter((r) => r.score >= top * 0.18).slice(0, opts.limit || 60), terms: terms.map((x) => x.t), shown, es };
  }

  // Wrap words that match the query (stem-wise) in <mark>; escapes the rest.
  const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function highlight(text, terms) {
    const set = new Set(terms || []);
    return String(text).split(/([A-Za-z0-9À-ɏ.]+)/).map((part, i) => {
      if (i % 2 === 0) return escHtml(part);
      const w = strip(part).replace(/^\.+|\.+$/g, '');
      return set.has(stem(w)) && !STOP_EN.has(w) && w.length > 1 ? '<mark>' + escHtml(part) + '</mark>' : escHtml(part);
    }).join('');
  }

  const api = { build, search, highlight, parse, isSpanish, stem, strip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DccSearch = api;
})(typeof window !== 'undefined' ? window : globalThis);
