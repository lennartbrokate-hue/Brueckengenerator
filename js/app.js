// app.js – Oberfläche: Eingaben, Berechnung im Worker, Vorschau und Downloads.
import { Preview } from './preview.js';
import { DEFAULTS, normalize, TYPES, FORMS, PRESETS, VERSION, fmt, safeName, limits, ROT_DEG, activeRoles } from './params.js';

const $ = (id) => document.getElementById(id);
const KINDS = { PLA: 'PLA Basic', 'PLA-Matte': 'PLA Matte', 'PETG-HF': 'PETG HF' };
const ROLES = [['valley', 'Valley'], ['meadow', 'Meadow'], ['water', 'Water'], ['road', 'Road'], ['bridge', 'Bridge']];
const KEY = 'brueckengenerator.params';
const RUN = 'brueckengenerator.running';
const LOWMEM = 'brueckengenerator.mittel'; // nach einem Speicherabbruch immer mit Detailgrad „mittel“ rechnen
const PAIRS = ['vTop', 'vDeep', 'vFloor', 'bWidth', 'bogenRise', 'fachwerkDepth', 'stabbogenRise', 'haengeSag'];
const S = { params: null, worker: null, built: null, view: 'model', timer: null, seq: 0, preview: null };

/** Handy oder schmales Fenster (wie im Topografie-Generator) */
const isPhone = () => window.matchMedia('(max-width: 760px)').matches || (window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820);
const lowMem = () => { try { return !!localStorage.getItem(LOWMEM); } catch (e) { return false; } };
const effectiveDetail = (d) => (d !== 'auto' ? d : isPhone() || lowMem() || (navigator.deviceMemory && navigator.deviceMemory <= 4) ? 'mittel' : 'hoch');

// ---------------------------------------------------------------------------
// Einstellungen ↔ Oberfläche
// ---------------------------------------------------------------------------
function load() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
  S.params = normalize(saved || DEFAULTS);
}

const setVal = (id, v) => { const el = $(id); if (el) el.value = v; };
const setPair = (id, v) => { setVal(id, v); setVal(id + 'R', v); };
function segSet(id, v) { for (const b of $(id).querySelectorAll('button')) b.classList.toggle('on', b.dataset.v === v); }
const segGet = (id) => { const b = $(id).querySelector('button.on'); return b ? b.dataset.v : null; };

function toUI() {
  const p = S.params, v = p.valley, b = p.bridge, e = p.env;
  setVal('vLength', v.length); setVal('vDepth', v.depth); setVal('vHeight', v.height);
  setPair('vTop', v.topWidth); setPair('vDeep', v.valleyDepth); setPair('vFloor', v.floorWidth); setPair('bWidth', b.width);
  segSet('vForm', v.form);
  $('vRotate').checked = v.rotate;
  setVal('vAsym', v.asym); setVal('vMeander', v.meander); setVal('vRough', v.rough); setVal('vSeed', v.seed);
  $('vRiver').checked = v.river; setVal('vRiverW', v.riverWidth);
  for (const btn of $('bType').querySelectorAll('button')) btn.classList.toggle('on', btn.dataset.v === b.type);
  setVal('balkenField', b.balken.maxField); setVal('balkenPier', b.balken.pier); $('balkenHaunch').checked = b.balken.haunch;
  setVal('viaduktArch', b.viadukt.maxArch); setVal('viaduktTiers', b.viadukt.tiers);
  setPair('bogenRise', b.bogen.rise); setVal('bogenSpacing', b.bogen.spacing); segSet('bogenSurface', b.bogen.surface);
  segSet('fachwerkPattern', b.fachwerk.pattern); setPair('fachwerkDepth', b.fachwerk.depth);
  setPair('stabbogenRise', b.stabbogen.rise); setVal('stabbogenSpacing', b.stabbogen.spacing);
  setPair('haengeSag', b.haenge.sag); setVal('haengeSide', b.haenge.side); setVal('haengeSpacing', b.haenge.spacing);
  segSet('schraegseilLayout', b.schraegseil.layout); setVal('schraegseilPylon', b.schraegseil.pylon); setVal('schraegseilSide', b.schraegseil.side); setVal('schraegseilSpacing', b.schraegseil.spacing);
  $('eRoad').checked = e.road; $('eMeadow').checked = e.meadow; setVal('eMeadowD', e.meadowDepth); $('eTrees').checked = e.trees; segSet('eTreeDens', e.treeDensity);
  setVal('uFront', p.under.front); setVal('uLine1', p.under.line1); setVal('uLine2', p.under.line2); setVal('uMaker', p.under.maker); setVal('uCharge', p.under.charge);
  for (const [role, id] of ROLES) {
    const f = p.colors[role];
    setVal('c' + id, f.color.toLowerCase()); setVal('l' + id, f.label); setVal('k' + id, f.kind || 'PLA');
  }
  refreshUI();
}

const n = (id) => +$(id).value;

function fromUI() {
  const colors = Object.fromEntries(ROLES.map(([role, id]) => [role, { color: $('c' + id).value.toUpperCase(), label: $('l' + id).value.trim(), kind: $('k' + id).value }]));
  const typeBtn = $('bType').querySelector('button.on');
  const type = typeBtn ? typeBtn.dataset.v : 'bogen';
  S.params = normalize({
    name: [$('uLine1').value.trim(), TYPES[type].label].filter(Boolean).join(' – '),
    valley: {
      length: n('vLength'), depth: n('vDepth'), height: n('vHeight'), topWidth: n('vTop'), valleyDepth: n('vDeep'),
      form: segGet('vForm'), floorWidth: n('vFloor'), asym: n('vAsym'), meander: n('vMeander'), rough: n('vRough'),
      seed: n('vSeed'), river: $('vRiver').checked, riverWidth: n('vRiverW'), rotate: $('vRotate').checked,
    },
    bridge: {
      type, width: n('bWidth'),
      balken: { maxField: n('balkenField'), pier: n('balkenPier'), haunch: $('balkenHaunch').checked },
      viadukt: { maxArch: n('viaduktArch'), tiers: $('viaduktTiers').value },
      bogen: { rise: n('bogenRise'), spacing: n('bogenSpacing'), surface: segGet('bogenSurface') },
      fachwerk: { pattern: segGet('fachwerkPattern'), depth: n('fachwerkDepth') },
      stabbogen: { rise: n('stabbogenRise'), spacing: n('stabbogenSpacing') },
      haenge: { sag: n('haengeSag'), side: n('haengeSide'), spacing: n('haengeSpacing') },
      schraegseil: { layout: segGet('schraegseilLayout'), pylon: n('schraegseilPylon'), side: n('schraegseilSide'), spacing: n('schraegseilSpacing') },
    },
    env: { road: $('eRoad').checked, meadow: $('eMeadow').checked, meadowDepth: n('eMeadowD'), trees: $('eTrees').checked, treeDensity: segGet('eTreeDens') },
    under: { front: $('uFront').value, line1: $('uLine1').value, line2: $('uLine2').value, maker: $('uMaker').value, charge: $('uCharge').value },
    colors,
  });
  // begrenzte Werte (z. B. Talbreite bei gedrehter Brücke) sofort in den Feldern zeigen
  const v = S.params.valley;
  if (Math.abs(n('vTop') - v.topWidth) > 0.01) setPair('vTop', v.topWidth);
  if (Math.abs(n('vFloor') - v.floorWidth) > 0.01) setPair('vFloor', v.floorWidth);
  if (Math.abs(n('bWidth') - S.params.bridge.width) > 0.01) setPair('bWidth', S.params.bridge.width);
}

/** Kurzfassung der Brückenmaße für Schritt 1 */
function geoText(m) {
  const i = m.info || {};
  const parts = [`<b>Spannweite ${fmt(m.span, 1)} mm</b>`, `Brücke ${fmt(m.bridgeLength, 1)} mm lang`];
  if (m.type === 'bogen' && i.rise) parts.push(`Bogen ${fmt(i.archSpan, 0)} mm weit, ${fmt(i.rise, 1)} mm hoch (1 : ${fmt(i.ratio, 1)})`);
  if (m.type === 'balken') parts.push(`${i.fields} ${i.fields === 1 ? 'Feld' : 'Felder'} à ${fmt(i.field, 0)} mm, Träger ${fmt(i.girder, 1)} mm`);
  if (m.type === 'viadukt') parts.push(`${i.arches} Bögen${i.tiers > 1 ? ` in ${i.tiers} Etagen` : ''}`);
  if (m.type === 'fachwerk') parts.push(`Träger ${fmt(i.trussDepth, 1)} mm hoch, ${i.panels} Felder`);
  if (m.type === 'stabbogen') parts.push(`Bogen ${fmt(i.rise, 1)} mm hoch, ${i.hangers} Hänger`);
  if (m.type === 'haenge') parts.push(`Pylone ${fmt(i.towerH, 1)} mm über der Fahrbahn, ${i.hangers} Hänger`);
  if (m.type === 'schraegseil') parts.push(`Pylone ${fmt(i.pylonH, 1)} mm über der Fahrbahn, ${i.stays} Seile`);
  parts.push(`Auflager je 10 mm`);
  return parts.join(' · ');
}

/** Kurzfassung der Umgebung für das Ergebnis */
function envText(m) {
  const e = m.env || {};
  const parts = [];
  if (m.surface) parts.push(m.surface === 'stein' ? 'Brücke aus Naturstein (Fugen)' : 'Brücke aus Beton (runde Kanten)');
  if (e.road) parts.push(e.roadOwn ? 'Straße in eigener Farbe' : 'Straße');
  else if (e.roadWanted) parts.push('keine Straße (die Brücke reicht bis an den Rand)');
  if (e.meadow) parts.push(`Wiese ab ${fmt(e.zB, 1)} mm Höhe`);
  if (e.trees) parts.push(`${e.trees} Nadelbäume`);
  if (e.front) parts.push(`Text vorn ${fmt(e.front, 1)} mm hoch`);
  return parts.join(', ') || '–';
}

/** Sichtbarkeit, Grenzen der Regler und Kurzfassungen der Schritte. */
function refreshUI() {
  const p = S.params, v = p.valley, b = p.bridge;
  const T = TYPES[b.type];
  for (const el of document.querySelectorAll('.opt')) el.hidden = el.dataset.type !== b.type;
  $('floorRow').hidden = v.form !== 'sohle';
  $('riverRow').hidden = !v.river;
  const e = p.env;
  $('meadowRow').hidden = !e.meadow;
  $('eTreeDens').hidden = !e.trees;
  $('eMeadowDV').textContent = `${Math.round(e.meadowDepth * 100)} %`;
  const act = new Set(activeRoles(p));
  for (const [role, id] of ROLES) $('tr' + id).hidden = !act.has(role);
  $('tdValley').textContent = e.meadow ? 'Tal (Fels)' : 'Tal';
  $('colorNote').textContent = p.colorNote || '';
  $('colorNote').hidden = !p.colorNote;
  $('typeInfo').textContent = `${T.info} ${T.mode === 'massiv' ? 'Druck: ein Teil, liegend.' : 'Druck: Bausatz aus flachen Teilen, verklebt ausliefern.'}`;
  const lim = limits(p);
  const maxTop = Math.floor(lim.maxTop);
  for (const [id, max] of [['vTop', maxTop], ['vDeep', v.height - 6], ['vFloor', v.topWidth - 12], ['bWidth', Math.min(60, v.depth - 8)]]) {
    $(id).max = max; $(id + 'R').max = max;
  }
  $('vAsymV').textContent = fmt(v.asym, 2);
  $('vMeanderV').textContent = fmt(v.meander, 2);
  $('vRoughV').textContent = fmt(v.rough, 2);
  const det = { balken: `Felder bis ${b.balken.maxField} mm`, viadukt: `Bögen bis ${b.viadukt.maxArch} mm`, bogen: `Pfeil 1 : ${fmt(b.bogen.rise, 1)} · ${b.bogen.surface === 'stein' ? 'Stein' : 'Beton'}`, fachwerk: `${b.fachwerk.pattern[0].toUpperCase() + b.fachwerk.pattern.slice(1)}, 1 : ${fmt(b.fachwerk.depth, 1)}`, stabbogen: `Pfeil 1 : ${fmt(b.stabbogen.rise, 1)}`, haenge: `Durchhang 1 : ${fmt(b.haenge.sag, 1)}`, schraegseil: { harfe: 'Harfe', halbfaecher: 'Halbfächer', faecher: 'Fächer' }[b.schraegseil.layout] };
  const sum = {
    1: `${T.short} · ${v.length} × ${v.depth} × ${fmt(v.height, 1)} mm${v.rotate ? ` · ${ROT_DEG}°` : ''}`,
    2: det[b.type],
    3: [FORMS[v.form] + (v.river ? ' mit Fluss' : ''), e.road ? 'Straße' : '', e.meadow ? 'Wiese' : '', e.trees ? 'Bäume' : ''].filter(Boolean).join(' · '),
    4: p.under.front || p.under.line1 || p.under.maker || '–',
    5: p.filaments.map((f) => f.label || f.color).join(' · '),
  };
  for (const [k, s] of Object.entries(sum)) document.querySelector(`[data-sum="${k}"]`).textContent = s;
}

/** Drehung ein: Tiefe bei Bedarf so weit erhöhen, dass die gedrehte Brücke samt Auflagern passt. */
function onRotate() {
  const note = $('rotNote');
  const want = +$('vTop').value; // gewünschte Talbreite, bevor sie begrenzt wird
  if (!$('vRotate').checked) { note.hidden = true; return; }
  fromUI();
  const msgs = [];
  const need = limits(S.params, want).needDepth;
  if (need > S.params.valley.depth) {
    const d = Math.min(160, need);
    setVal('vDepth', d);
    msgs.push(`Tiefe auf ${d} mm erhöht, damit die gedrehte Brücke samt Auflagern ins Modell passt.`);
  }
  setPair('vTop', want);
  fromUI();
  const maxTop = Math.floor(limits(S.params).maxTop);
  if (want > maxTop + 0.5) msgs.push(`Talbreite auf ${maxTop} mm begrenzt.`);
  msgs.push(`Gedreht passt bei ${S.params.valley.depth} mm Tiefe eine Talbreite bis ${maxTop} mm. Ein tieferes Modell braucht mehr Material.`);
  note.textContent = msgs.join(' ');
  note.hidden = false;
}

function changed() {
  fromUI();
  try { localStorage.setItem(KEY, JSON.stringify(S.params)); } catch (e) { /* egal */ }
  refreshUI();
  if (!$('vRotate').checked) $('rotNote').hidden = true;
  if ($('auto').checked) {
    clearTimeout(S.timer);
    S.timer = setTimeout(() => build(false), isPhone() ? 700 : 450);
  }
}

// ---------------------------------------------------------------------------
// Berechnung
// ---------------------------------------------------------------------------
function busy(text, frac) {
  $('busy').hidden = false;
  $('busyText').textContent = text;
  $('busyBar').style.width = `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`;
}

function runWorker(msg, transfer = [], onProgress = null) {
  return new Promise((resolve, reject) => {
    const w = S.worker;
    if (!w) { reject(new Error('Kein Modell gerechnet')); return; }
    const id = ++S.seq;
    const h = (ev) => {
      const m = ev.data;
      if (m.type === 'progress') { if (onProgress) onProgress(m); return; }
      if (m.id !== undefined && m.id !== id && m.type !== 'built') return;
      w.removeEventListener('message', h);
      if (m.type === 'error') reject(new Error(m.message));
      else resolve(m);
    };
    w.addEventListener('message', h);
    w.onerror = (e) => { w.removeEventListener('message', h); reject(new Error(e.message || 'Rechenprozess abgebrochen')); };
    w.postMessage({ ...msg, id }, transfer);
  });
}

const MEM_MSG = 'Für diese Einstellungen reichte der Arbeitsspeicher dieses Geräts nicht. Ab jetzt rechnet die Seite mit gröberem Raster (0,7 mm). Reicht das nicht, ein kleineres Modell wählen oder die Seite an einem PC öffnen.';
const markLowMem = () => { try { localStorage.setItem(LOWMEM, '1'); } catch (e) { /* egal */ } };
const isMemError = (m) => /memory|Speicher|allocation|out of bounds|RangeError/i.test(m || '');

async function build(fromButton = false) {
  clearTimeout(S.timer);
  fromUI();
  if (S.worker) S.worker.terminate();
  S.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  const mine = S.worker;
  $('err').hidden = true;
  $('btnCancel').hidden = false;
  busy('Rechne …', 0.02);
  const params = JSON.parse(JSON.stringify(S.params));
  params.print.detail = effectiveDetail(params.print.detail);
  try { localStorage.setItem(RUN, '1'); } catch (e) { /* egal */ }
  try {
    const res = await runWorker({ type: 'build', params }, [], (m) => busy(`${m.step} …`, m.frac));
    if (mine !== S.worker) return;
    S.built = res;
    showResult();
    if (isPhone()) {
      $('btnToOut').hidden = false;
      if (fromButton) $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } catch (e) {
    if (mine !== S.worker) return;
    $('err').textContent = isMemError(e.message) ? MEM_MSG : 'Fehler: ' + e.message;
    $('err').hidden = false;
    if (isMemError(e.message)) { S.worker.terminate(); S.worker = null; markLowMem(); }
  } finally {
    try { localStorage.removeItem(RUN); } catch (e) { /* egal */ }
    if (mine === S.worker || !S.worker) { $('busy').hidden = true; $('btnCancel').hidden = true; }
  }
}

function cancel() {
  if (S.worker) S.worker.terminate();
  S.worker = null;
  try { localStorage.removeItem(RUN); } catch (e) { /* egal */ }
  $('busy').hidden = true;
  $('btnCancel').hidden = true;
}

const colors = () => S.params.filaments.map((f) => f.color);
const hm = (s) => `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`;

function showView(keep) {
  if (!S.built) return;
  S.preview.show(S.view === 'plates' ? S.built.plates : S.built.model, colors(), S.view, keep, S.built.nPlates);
}

function showResult() {
  const r = S.built, m = r.meta, rep = r.report;
  showView(true);
  $('geoInfo').innerHTML = geoText(m);
  const parts = m.parts.map((x) => `${x.count}× ${x.name} (${x.size[0]} × ${x.size[1]} × ${x.size[2]} mm)`).join('<br>');
  const rows = [
    ['Brücke', `${m.typeLabel} – ${m.mode === 'massiv' ? 'ein Teil, liegend gedruckt' : 'Bausatz aus flachen Teilen'}${m.rotate ? `, ${m.rotate}° gedreht` : ''}`],
    ['Spannweite', `${fmt(m.span, 1)} mm, Brücke ${fmt(m.bridgeLength, 1)} mm lang`],
    ['Teile', parts],
    ['Druckplatten', `${r.nPlates} (Tal${r.nPlates > 2 ? `, Brücke auf ${r.nPlates - 1} Platten` : ', Brücke'})`],
    ['Umgebung', envText(m)],
    ['Farbwechsel', `${rep.swaps}${rep.swaps ? ' (je ca. 80 s, nur in wenigen Schichten)' : ''}`],
    ['Material', `ca. ${rep.material_g} g (Tal ${rep.valleyPlate.material_g} g, Brücke ${rep.bridgePlate.material_g} g)`],
    ['Druckzeit', `ca. ${hm(rep.time_s)} (Tal ${hm(rep.valleyPlate.time_s)}, Brücke ${hm(rep.bridgePlate.time_s)})`],
  ];
  $('stats').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const warns = [...r.warnings, ...rep.issues.map((x) => 'Prüfung: ' + x)];
  $('warns').innerHTML = warns.map((w) => `<li>${w.replace(/</g, '&lt;')}</li>`).join('');
  $('assembly').innerHTML = r.assembly.map((w) => `<li>${w.replace(/</g, '&lt;')}</li>`).join('');
  $('out').hidden = false;
  refreshUI();
}

function download(bytes, name, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function exportFile(kind) {
  if (!S.built || !S.worker) return;
  const base = `${safeName(S.params.under.line1 || 'Bruecke')}_${safeName(TYPES[S.params.bridge.type].label)}`;
  try {
    busy('Datei wird erstellt …', 0.5);
    if (kind === '3mf') {
      const was = S.view;
      if (was !== 'model') { S.view = 'model'; showView(false); }
      const thumbs = await S.preview.thumbnails();
      if (was !== 'model') { S.view = was; showView(false); }
      const m = await runWorker({ type: 'export3mf', thumbs });
      download(m.bytes, base + '.3mf', 'model/3mf');
    } else if (kind === 'stl') {
      const m = await runWorker({ type: 'exportStl' });
      download(m.bytes, base + '_STL.zip', 'application/zip');
    } else {
      const m = await runWorker({ type: 'report' });
      download(new TextEncoder().encode(m.text), base + '_Pruefbericht.txt', 'text/plain');
    }
  } catch (e) {
    $('err').textContent = 'Fehler beim Export: ' + e.message;
    $('err').hidden = false;
  } finally {
    $('busy').hidden = true;
  }
}

function toggleBig() {
  $('view').classList.toggle('big');
  setTimeout(() => S.preview.resize(), 60);
}

// ---------------------------------------------------------------------------
// Verdrahtung
// ---------------------------------------------------------------------------
function wire() {
  $('ver').textContent = 'Version ' + VERSION;
  $('bType').innerHTML = Object.entries(TYPES).map(([k, t]) => `<button data-v="${k}">${t.label}<small>${t.mode === 'massiv' ? 'ein Teil' : 'Bausatz'}</small></button>`).join('');
  $('presets').innerHTML = Object.entries(PRESETS).map(([k, pr]) => `<button data-p="${k}">${pr.label}</button>`).join('');
  for (const [, id] of ROLES) $('k' + id).innerHTML = Object.entries(KINDS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  // Regler und Zahlenfelder koppeln
  for (const id of PAIRS) {
    $(id + 'R').addEventListener('input', () => { $(id).value = $(id + 'R').value; changed(); });
    $(id).addEventListener('change', () => { $(id + 'R').value = $(id).value; changed(); });
  }
  for (const el of document.querySelectorAll('#side input, #side select')) {
    if (PAIRS.includes(el.id) || PAIRS.includes(el.id.replace(/R$/, '')) || ['auto', 'vRotate', 'fileLoad'].includes(el.id)) continue;
    el.addEventListener(el.type === 'range' || el.type === 'color' ? 'input' : 'change', changed);
  }
  $('vRotate').addEventListener('change', () => { onRotate(); changed(); });
  for (const id of ['vForm', 'fachwerkPattern', 'schraegseilLayout', 'bogenSurface', 'eTreeDens']) {
    $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; segSet(id, b.dataset.v); changed(); });
  }
  $('bType').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of $('bType').querySelectorAll('button')) x.classList.toggle('on', x === b);
    // Hänge- und Schrägseilbrücken brauchen hinter den Kanten mehr Platz – gedreht ggf. tiefer
    if ($('vRotate').checked) onRotate();
    changed();
  });
  $('presets').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    for (const [role, id] of ROLES) { const c = PRESETS[b.dataset.p].colors[role]; setVal('c' + id, c.color.toLowerCase()); setVal('l' + id, c.label); setVal('k' + id, c.kind); }
    changed();
  });
  $('btnDice').addEventListener('click', () => { $('vSeed').value = Math.floor(Math.random() * 99999); changed(); });
  $('btnBuild').addEventListener('click', () => build(true));
  $('btnCancel').addEventListener('click', cancel);
  $('btnToOut').addEventListener('click', () => $('out').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  $('btnBig').addEventListener('click', toggleBig);
  $('dl3mf').addEventListener('click', () => exportFile('3mf'));
  $('dlStl').addEventListener('click', () => exportFile('stl'));
  $('dlRep').addEventListener('click', () => exportFile('report'));
  for (const b of document.querySelectorAll('.tabs button[data-tab]')) {
    b.addEventListener('click', () => {
      S.view = b.dataset.tab;
      for (const x of document.querySelectorAll('.tabs button[data-tab]')) x.classList.toggle('on', x === b);
      showView(false);
    });
  }
  // Handy: immer nur ein Schritt offen, der geöffnete rückt unter die Ansicht
  for (const d of document.querySelectorAll('#side > details')) {
    d.addEventListener('toggle', () => {
      if (!d.open || !isPhone()) return;
      for (const o of document.querySelectorAll('#side > details')) if (o !== d && o.open) o.open = false;
      setTimeout(() => d.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    });
  }
  $('btnSave').addEventListener('click', () => {
    fromUI();
    const txt = JSON.stringify({ generator: 'Brückengenerator', version: VERSION, params: S.params }, null, 2);
    download(new TextEncoder().encode(txt), `Bruecke_${safeName(S.params.under.line1 || TYPES[S.params.bridge.type].label)}_Einstellungen.json`, 'application/json');
  });
  $('fileLoad').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      S.params = normalize(j.params || j);
      toUI();
      changed();
      build(false);
    } catch (err) {
      $('err').textContent = 'Datei nicht lesbar: ' + err.message;
      $('err').hidden = false;
    }
    e.target.value = '';
  });
}

load();
wire();
toUI();
if (S.params.valley.rotate) onRotate();
S.preview = new Preview($('three'));
window.__bg = S; // für Tests
// Hat der Browser die Seite während einer Berechnung beendet (zu wenig Speicher), Hinweis
// zeigen und nicht sofort wieder rechnen. Beim normalen Verlassen der Seite gilt das nicht.
window.addEventListener('pagehide', () => { try { localStorage.removeItem(RUN); } catch (e) { /* egal */ } });
let crashed = false;
try { crashed = !!localStorage.getItem(RUN); localStorage.removeItem(RUN); } catch (e) { /* egal */ }
if (crashed) {
  markLowMem();
  $('err').textContent = 'Die letzte Berechnung wurde vom Browser abgebrochen. ' + MEM_MSG;
  $('err').hidden = false;
} else build(false);
