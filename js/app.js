// app.js – Oberfläche: Eingaben, Berechnung im Worker, Vorschau und Downloads.
import { Preview } from './preview.js';
import { DEFAULTS, normalize, TYPES, FORMS, PRESETS, VERSION, fmt, safeName, realSpan } from './params.js';

const $ = (id) => document.getElementById(id);
const KINDS = { PLA: 'PLA Basic', 'PLA-Matte': 'PLA Matte', 'PETG-HF': 'PETG HF' };
const ROLES = [['valley', 'Valley'], ['water', 'Water'], ['bridge', 'Bridge']];
const KEY = 'brueckengenerator.params';
const S = { params: null, worker: null, built: null, view: 'model', timer: null, seq: 0, preview: null };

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
  const p = S.params, v = p.valley, b = p.bridge, q = p.print;
  setVal('vLength', v.length); setVal('vDepth', v.depth); setVal('vHeight', v.height);
  setPair('vTop', v.topWidth); setPair('vDeep', v.valleyDepth); setPair('vFloor', v.floorWidth);
  segSet('vForm', v.form);
  setVal('vAsym', v.asym); setVal('vMeander', v.meander); setVal('vRough', v.rough); setVal('vSeed', v.seed);
  $('vRiver').checked = v.river; setVal('vRiverW', v.riverWidth);
  for (const btn of $('bType').querySelectorAll('button')) btn.classList.toggle('on', btn.dataset.v === b.type);
  setVal('bWidth', b.width); setVal('bBearing', b.bearing);
  setVal('balkenField', b.balken.maxField); setVal('balkenPier', b.balken.pier); $('balkenHaunch').checked = b.balken.haunch;
  setVal('viaduktArch', b.viadukt.maxArch); setVal('viaduktTiers', b.viadukt.tiers);
  setPair('bogenRise', b.bogen.rise); setVal('bogenSpacing', b.bogen.spacing);
  segSet('fachwerkPattern', b.fachwerk.pattern); setPair('fachwerkDepth', b.fachwerk.depth);
  setPair('stabbogenRise', b.stabbogen.rise); setVal('stabbogenSpacing', b.stabbogen.spacing);
  setPair('haengeSag', b.haenge.sag); setVal('haengeSide', b.haenge.side); setVal('haengeSpacing', b.haenge.spacing);
  segSet('schraegseilLayout', b.schraegseil.layout); setVal('schraegseilPylon', b.schraegseil.pylon); setVal('schraegseilSide', b.schraegseil.side); setVal('schraegseilSpacing', b.schraegseil.spacing);
  setVal('scale', p.scale);
  setVal('pPlate', q.plate); setVal('pDeck', q.deck); setVal('pMember', q.member); setVal('pFit', q.fit); setVal('pSeat', q.seat);
  setVal('uLine1', p.under.line1); setVal('uLine2', p.under.line2); setVal('uMaker', p.under.maker); setVal('uCharge', p.under.charge);
  for (const [role, id] of ROLES) {
    const f = p.filaments[p.slots[role] - 1];
    setVal('c' + id, f.color.toLowerCase()); setVal('l' + id, f.label); setVal('k' + id, f.kind || 'PLA');
  }
  refreshUI();
}

const n = (id) => +$(id).value;

function fromUI() {
  const roles = ROLES.map(([role, id]) => ({ role, color: $('c' + id).value.toUpperCase(), label: $('l' + id).value.trim(), kind: $('k' + id).value }));
  const filaments = [], slots = {};
  for (const r of roles) {
    let i = filaments.findIndex((f) => f.color === r.color && f.kind === r.kind);
    if (i < 0) { filaments.push({ color: r.color, label: r.label, kind: r.kind }); i = filaments.length - 1; }
    slots[r.role] = i + 1;
  }
  const typeBtn = $('bType').querySelector('button.on');
  S.params = normalize({
    name: [$('uLine1').value.trim(), TYPES[typeBtn ? typeBtn.dataset.v : 'bogen'].label].filter(Boolean).join(' – '),
    valley: {
      length: n('vLength'), depth: n('vDepth'), height: n('vHeight'), topWidth: n('vTop'), valleyDepth: n('vDeep'),
      form: segGet('vForm'), floorWidth: n('vFloor'), asym: n('vAsym'), meander: n('vMeander'), rough: n('vRough'),
      seed: n('vSeed'), river: $('vRiver').checked, riverWidth: n('vRiverW'),
    },
    bridge: {
      type: typeBtn ? typeBtn.dataset.v : 'bogen', width: n('bWidth'), bearing: n('bBearing'),
      balken: { maxField: n('balkenField'), pier: n('balkenPier'), haunch: $('balkenHaunch').checked },
      viadukt: { maxArch: n('viaduktArch'), tiers: $('viaduktTiers').value },
      bogen: { rise: n('bogenRise'), spacing: n('bogenSpacing') },
      fachwerk: { pattern: segGet('fachwerkPattern'), depth: n('fachwerkDepth') },
      stabbogen: { rise: n('stabbogenRise'), spacing: n('stabbogenSpacing') },
      haenge: { sag: n('haengeSag'), side: n('haengeSide'), spacing: n('haengeSpacing') },
      schraegseil: { layout: segGet('schraegseilLayout'), pylon: n('schraegseilPylon'), side: n('schraegseilSide'), spacing: n('schraegseilSpacing') },
    },
    print: { plate: n('pPlate'), deck: n('pDeck'), member: n('pMember'), fit: n('pFit'), seat: n('pSeat') },
    under: { line1: $('uLine1').value, line2: $('uLine2').value, maker: $('uMaker').value, charge: $('uCharge').value },
    scale: n('scale'), filaments, slots,
  });
}

/** Sichtbarkeit, Grenzen der Regler und Kurzfassungen der Schritte. */
function refreshUI() {
  const p = S.params, v = p.valley, b = p.bridge;
  const T = TYPES[b.type];
  for (const el of document.querySelectorAll('.opt')) el.hidden = el.dataset.type !== b.type;
  $('floorRow').hidden = v.form !== 'sohle';
  $('riverRow').hidden = !v.river;
  $('typeInfo').textContent = `${T.info} ${T.mode === 'massiv' ? 'Druck: ein Teil, liegend.' : 'Druck: Bausatz aus flachen Teilen, verklebt ausliefern.'}`;
  for (const [id, max] of [['vTop', v.length - 24], ['vDeep', v.height - 6], ['vFloor', v.topWidth - 12]]) {
    $(id).max = max; $(id + 'R').max = max;
  }
  $('vAsymV').textContent = fmt(v.asym, 2);
  $('vMeanderV').textContent = fmt(v.meander, 2);
  $('vRoughV').textContent = fmt(v.rough, 2);
  for (const id of ['pPlate', 'pDeck', 'pFit']) $(id).disabled = T.mode === 'massiv';
  const sum = {
    1: `${v.length} × ${v.depth} × ${fmt(v.height, 1)} mm · ${FORMS[v.form]}`,
    2: T.label,
    3: T.mode === 'massiv' ? `ein Teil · Spiel ${fmt(p.print.seat, 2)} mm` : `Bausatz · Spiel ${fmt(p.print.fit, 2)} mm`,
    4: p.under.line1 || p.under.maker || '–',
    5: ROLES.map(([r]) => p.filaments[p.slots[r] - 1].label || p.filaments[p.slots[r] - 1].color).join(' · '),
  };
  for (const [k, s] of Object.entries(sum)) document.querySelector(`[data-sum="${k}"]`).textContent = s;
  if (S.built && S.built.meta.type === b.type) {
    const m = S.built.meta;
    const r = realSpan(m.span, p.scale, b.type, m.info.field || m.span);
    $('realInfo').textContent = `Spannweite ${fmt(m.span, 1)} mm – im Maßstab 1:${fmt(p.scale)} etwa ${fmt(r.meters)} m. ${r.note}`;
  } else $('realInfo').textContent = '';
}

function changed() {
  fromUI();
  try { localStorage.setItem(KEY, JSON.stringify(S.params)); } catch (e) { /* egal */ }
  refreshUI();
  if ($('auto').checked) {
    clearTimeout(S.timer);
    S.timer = setTimeout(build, 450);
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
    w.postMessage({ ...msg, id }, transfer);
  });
}

async function build() {
  clearTimeout(S.timer);
  fromUI();
  if (S.worker) S.worker.terminate();
  S.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  const mine = S.worker;
  $('err').hidden = true;
  $('btnCancel').hidden = false;
  busy('Rechne …', 0.02);
  try {
    const res = await runWorker({ type: 'build', params: JSON.parse(JSON.stringify(S.params)) }, [], (m) => busy(`${m.step} …`, m.frac));
    if (mine !== S.worker) return;
    S.built = res;
    showResult();
  } catch (e) {
    if (mine !== S.worker) return;
    $('err').textContent = 'Fehler: ' + e.message;
    $('err').hidden = false;
  } finally {
    if (mine === S.worker) { $('busy').hidden = true; $('btnCancel').hidden = true; }
  }
}

function cancel() {
  if (S.worker) S.worker.terminate();
  S.worker = null;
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
  const parts = m.parts.map((x) => `${x.count}× ${x.name} (${x.size[0]} × ${x.size[1]} × ${x.size[2]} mm)`).join('<br>');
  const rows = [
    ['Brücke', `${m.typeLabel} – ${m.mode === 'massiv' ? 'ein Teil, liegend gedruckt' : 'Bausatz aus flachen Teilen'}`],
    ['Spannweite', `${fmt(m.span, 1)} mm, Brücke ${fmt(m.bridgeLength, 1)} mm lang`],
    ['Teile', parts],
    ['Druckplatten', `${r.nPlates} (Tal${r.nPlates > 2 ? `, Brücke auf ${r.nPlates - 1} Platten` : ', Brücke'})`],
    ['Farbwechsel', `${rep.swaps}${rep.swaps ? ' (nur in den Wasserschichten)' : ''}`],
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
  if (!S.built) return;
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

// ---------------------------------------------------------------------------
// Verdrahtung
// ---------------------------------------------------------------------------
function wire() {
  $('ver').textContent = 'Version ' + VERSION;
  $('bType').innerHTML = Object.entries(TYPES).map(([k, t]) => `<button data-v="${k}">${t.label}<small>${t.mode === 'massiv' ? 'ein Teil' : 'Bausatz'}</small></button>`).join('');
  $('presets').innerHTML = Object.entries(PRESETS).map(([k, pr]) => `<button data-p="${k}">${pr.label}</button>`).join('');
  for (const [, id] of ROLES) $('k' + id).innerHTML = Object.entries(KINDS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  // Regler und Zahlenfelder koppeln
  for (const id of ['vTop', 'vDeep', 'vFloor', 'bogenRise', 'fachwerkDepth', 'stabbogenRise', 'haengeSag']) {
    $(id + 'R').addEventListener('input', () => { $(id).value = $(id + 'R').value; changed(); });
    $(id).addEventListener('change', () => { $(id + 'R').value = $(id).value; changed(); });
  }
  for (const el of document.querySelectorAll('#side input, #side select')) {
    if (el.id.endsWith('R') && $(el.id.slice(0, -1))) continue;
    if (['vTop', 'vDeep', 'vFloor', 'bogenRise', 'fachwerkDepth', 'stabbogenRise', 'haengeSag', 'auto'].includes(el.id)) continue;
    el.addEventListener(el.type === 'range' || el.type === 'color' ? 'input' : 'change', changed);
  }
  for (const id of ['vForm', 'fachwerkPattern', 'schraegseilLayout']) {
    $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; segSet(id, b.dataset.v); changed(); });
  }
  $('bType').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of $('bType').querySelectorAll('button')) x.classList.toggle('on', x === b);
    changed();
  });
  $('presets').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    PRESETS[b.dataset.p].colors.forEach(([c, l], i) => { const id = ROLES[i][1]; setVal('c' + id, c.toLowerCase()); setVal('l' + id, l); });
    changed();
  });
  $('btnDice').addEventListener('click', () => { $('vSeed').value = Math.floor(Math.random() * 99999); changed(); });
  $('btnBuild').addEventListener('click', build);
  $('btnCancel').addEventListener('click', cancel);
  $('dl3mf').addEventListener('click', () => exportFile('3mf'));
  $('dlStl').addEventListener('click', () => exportFile('stl'));
  $('dlRep').addEventListener('click', () => exportFile('report'));
  for (const b of document.querySelectorAll('.tabs button')) {
    b.addEventListener('click', () => {
      S.view = b.dataset.tab;
      for (const x of document.querySelectorAll('.tabs button')) x.classList.toggle('on', x === b);
      showView(false);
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
      build();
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
S.preview = new Preview($('three'));
window.__bg = S; // für Tests
build();
