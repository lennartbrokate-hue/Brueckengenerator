// params.js – Standardwerte, Grenzen und Texte des Brückengenerators.
// Alle Maße in Millimetern am Modell. X = Brückenachse (links → rechts), Y = Talrichtung
// (vorne → hinten), Z = Höhe über dem Druckbett.

export const VERSION = '1.1';

/** Auflager auf den Hochflächen je Seite (fest) */
export const BEARING = 10;
/** Drehung von Tal und Brücke im Block, wenn eingeschaltet */
export const ROT_DEG = 30;
const MARGIN = 1.5;

/** Brückentypen: massiv = ein Teil, liegend gedruckt; bausatz = zwei Ansichten + Fahrbahn + Querriegel. */
export const TYPES = {
  balken: { label: 'Balkenbrücke', short: 'Balken', mode: 'massiv', info: 'Durchlaufträger auf Pfeilern – je nach Talbreite ein oder mehrere Felder.' },
  viadukt: { label: 'Steinbogen-Viadukt', short: 'Viadukt', mode: 'massiv', info: 'Rundbögen auf Pfeilern, bei tiefen Tälern in bis zu drei Etagen.' },
  bogen: { label: 'Bogenbrücke', short: 'Bogen', mode: 'massiv', info: 'Ein großer Bogen von Hang zu Hang, die Fahrbahn liegt oben auf Ständern.' },
  fachwerk: { label: 'Fachwerkbrücke', short: 'Fachwerk', mode: 'bausatz', info: 'Zwei Fachwerkträger mit der Fahrbahn unten, oben durch Querriegel verbunden.' },
  stabbogen: { label: 'Stabbogenbrücke', short: 'Stabbogen', mode: 'bausatz', info: 'Bogen über der Fahrbahn, die an senkrechten Hängern hängt.' },
  haenge: { label: 'Hängebrücke', short: 'Hänge', mode: 'bausatz', info: 'Tragseil zwischen zwei Pylonen an den Talkanten, Fahrbahn an Hängern.' },
  schraegseil: { label: 'Schrägseilbrücke', short: 'Schrägseil', mode: 'bausatz', info: 'Schräge Seile direkt von den Pylonen zur Fahrbahn.' },
};

export const FORMS = {
  v: 'V-Tal',
  u: 'U-Tal',
  sohle: 'Sohlental',
  schlucht: 'Schlucht',
};

export const PRESETS = {
  natur: { label: 'Natur', colors: [['#8E9089', 'Grau'], ['#0086D6', 'Cyan'], ['#FFFFFF', 'Weiß']] },
  klassisch: { label: 'Klassisch', colors: [['#FFFFFF', 'Weiß'], ['#0086D6', 'Cyan'], ['#C12E1F', 'Rot']] },
  wald: { label: 'Wald', colors: [['#3F8E43', 'Grün'], ['#0086D6', 'Cyan'], ['#8E9089', 'Grau']] },
  nacht: { label: 'Nacht', colors: [['#000000', 'Schwarz'], ['#0086D6', 'Cyan'], ['#E4BD68', 'Gold']] },
};

export const DEFAULTS = {
  name: 'Brücke',
  valley: {
    length: 200, // Modell links–rechts (Brückenachse)
    depth: 70, // Modell vorne–hinten
    height: 70, // Höhe der Hochflächen
    topWidth: 130, // Talbreite an der Kante (≈ Spannweite)
    valleyDepth: 52, // Taltiefe unter den Hochflächen
    form: 'v',
    floorWidth: 24, // nur Sohlental
    asym: 0, // −1 … 1: Talgrund nach links/rechts verschoben
    meander: 0.4, // Windung des Tals (0 … 1)
    rough: 0.5, // Felsstruktur (0 … 1)
    seed: 7,
    river: true,
    riverWidth: 7,
    rotate: false, // Tal und Brücke gemeinsam um 30° drehen
  },
  bridge: {
    type: 'bogen',
    width: 22, // Brückenbreite (Y)
    balken: { maxField: 40, pier: 4.5, haunch: true },
    viadukt: { maxArch: 30, tiers: 'auto' },
    bogen: { rise: 5, spacing: 9 }, // Pfeil 1 : rise
    fachwerk: { pattern: 'warren', depth: 9 }, // Höhe 1 : depth
    stabbogen: { rise: 6, spacing: 8 },
    haenge: { sag: 10, side: 0.15, spacing: 7 },
    schraegseil: { layout: 'halbfaecher', pylon: 0.22, side: 0.18, spacing: 9 },
  },
  print: {
    plate: 2.4, // Dicke der Ansichten (Bausatz)
    deck: 2.0, // Dicke der Fahrbahnplatte (Bausatz)
    member: 1.2, // Mindeststärke von Seilen, Hängern, Streben
    fit: 0.2, // Spiel je Seite der Steckverbindungen
    seat: 0.3, // Spiel je Seite zwischen Brücke und Tal
    detail: 'auto', // Raster des Tals: auto, hoch (0,5 mm), mittel (0,7 mm)
  },
  under: { line1: '', line2: '', maker: '3D-Druckservice Rostock', charge: '' },
  scale: 2000, // nur für die Angabe der echten Spannweite
  filaments: [
    { color: '#8E9089', label: 'Grau', kind: 'PLA' },
    { color: '#0086D6', label: 'Cyan', kind: 'PLA' },
    { color: '#FFFFFF', label: 'Weiß', kind: 'PLA' },
  ],
  slots: { valley: 1, water: 2, bridge: 3 },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, def) => (Number.isFinite(+v) ? +v : def);
const r02 = (v) => Math.round(v / 0.2) * 0.2;

function merge(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def;
  if (def && typeof def === 'object') {
    const out = {};
    for (const k of Object.keys(def)) out[k] = merge(def[k], val ? val[k] : undefined);
    return out;
  }
  return val === undefined || val === null ? def : val;
}

/** Eingaben vervollständigen und auf sinnvolle, druckbare Bereiche begrenzen. */
export function normalize(pIn) {
  const p = merge(DEFAULTS, pIn || {});
  const v = p.valley;
  v.length = clamp(Math.round(num(v.length, 200)), 100, 240);
  v.depth = clamp(Math.round(num(v.depth, 70)), 30, 160);
  v.height = r02(clamp(num(v.height, 70), 25, 160));
  v.rotate = !!v.rotate;
  v.topWidth = clamp(num(v.topWidth, 130), 30, v.length - 24);
  v.valleyDepth = clamp(num(v.valleyDepth, 52), 8, v.height - 6);
  if (!FORMS[v.form]) v.form = 'v';
  v.floorWidth = clamp(num(v.floorWidth, 24), 4, v.topWidth - 12);
  v.asym = clamp(num(v.asym, 0), -1, 1);
  v.meander = clamp(num(v.meander, 0.4), 0, 1);
  v.rough = clamp(num(v.rough, 0.5), 0, 1);
  v.seed = Math.round(num(v.seed, 7)) >>> 0;
  v.river = !!v.river;
  v.riverWidth = clamp(num(v.riverWidth, 7), 3, 20);

  const b = p.bridge;
  if (!TYPES[b.type]) b.type = 'bogen';
  b.width = r02(clamp(num(b.width, 22), 12, Math.min(60, v.depth - 8)));
  delete b.bearing; // seit 1.1 fest (BEARING)
  b.balken.maxField = clamp(num(b.balken.maxField, 40), 15, 200);
  b.balken.pier = clamp(num(b.balken.pier, 4.5), 2.4, 12);
  b.balken.haunch = !!b.balken.haunch;
  b.viadukt.maxArch = clamp(num(b.viadukt.maxArch, 30), 10, 80);
  if (!['auto', '1', '2', '3'].includes(String(b.viadukt.tiers))) b.viadukt.tiers = 'auto';
  b.viadukt.tiers = String(b.viadukt.tiers);
  b.bogen.rise = clamp(num(b.bogen.rise, 5), 2.5, 9);
  b.bogen.spacing = clamp(num(b.bogen.spacing, 9), 5, 25);
  if (!['warren', 'pratt', 'howe'].includes(b.fachwerk.pattern)) b.fachwerk.pattern = 'warren';
  b.fachwerk.depth = clamp(num(b.fachwerk.depth, 9), 5, 16);
  b.stabbogen.rise = clamp(num(b.stabbogen.rise, 6), 3.5, 10);
  b.stabbogen.spacing = clamp(num(b.stabbogen.spacing, 8), 4, 20);
  b.haenge.sag = clamp(num(b.haenge.sag, 10), 6, 14);
  b.haenge.side = clamp(num(b.haenge.side, 0.15), 0.05, 0.5);
  b.haenge.spacing = clamp(num(b.haenge.spacing, 7), 4, 20);
  if (!['harfe', 'faecher', 'halbfaecher'].includes(b.schraegseil.layout)) b.schraegseil.layout = 'halbfaecher';
  b.schraegseil.pylon = clamp(num(b.schraegseil.pylon, 0.22), 0.12, 0.4);
  b.schraegseil.side = clamp(num(b.schraegseil.side, 0.18), 0.05, 0.5);
  b.schraegseil.spacing = clamp(num(b.schraegseil.spacing, 9), 4, 25);

  const q = p.print;
  q.plate = r02(clamp(num(q.plate, 2.4), 1.6, 4));
  q.deck = r02(clamp(num(q.deck, 2.0), 1.6, 3.2));
  q.member = clamp(num(q.member, 1.2), 0.8, 3);
  q.fit = clamp(num(q.fit, 0.2), 0.05, 0.5);
  q.seat = clamp(num(q.seat, 0.3), 0.1, 0.8);
  if (!['auto', 'hoch', 'mittel'].includes(q.detail)) q.detail = 'auto';
  // Talbreite so begrenzen, dass die Brücke samt Auflagern im Block bleibt (auch gedreht)
  v.topWidth = Math.max(30, Math.min(v.topWidth, limits(p).maxTop));
  v.floorWidth = clamp(v.floorWidth, 4, Math.max(4, v.topWidth - 12));

  p.scale = clamp(Math.round(num(p.scale, 2000)), 50, 50000);
  p.name = String(p.name || 'Brücke').slice(0, 60);
  for (const k of ['line1', 'line2', 'maker', 'charge']) p.under[k] = String(p.under[k] || '').slice(0, 60);
  if (!Array.isArray(p.filaments) || !p.filaments.length) p.filaments = DEFAULTS.filaments.map((f) => ({ ...f }));
  p.filaments = p.filaments.slice(0, 4).map((f) => ({ color: /^#[0-9a-f]{6}$/i.test(f.color) ? f.color.toUpperCase() : '#CCCCCC', label: String(f.label || ''), kind: f.kind || 'PLA' }));
  for (const k of ['valley', 'water', 'bridge']) p.slots[k] = clamp(Math.round(num(p.slots[k], DEFAULTS.slots[k])), 1, p.filaments.length);
  return p;
}

/** Chargencode wie im Wissensspeicher (Datum-Drucker), falls keiner eingegeben ist. */
export function defaultCharge(d = new Date()) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-P1S`;
}

export const fmt = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

/** Echte Spannweite im gewählten Maßstab und eine kurze Einordnung (Faustwerte aus der Recherche). */
export function realSpan(spanMM, scale, type, fieldMM = spanMM) {
  const m = (spanMM * scale) / 1000;
  const field = (fieldMM * scale) / 1000;
  const notes = {
    balken: field > 60 ? 'Einzelne Felder über etwa 50 m sind für Balken unüblich – mehr Pfeiler wirken echter.' : 'Typische Feldweite für Balkenbrücken.',
    viadukt: 'Steinbögen haben meist 10–40 m Spannweite je Bogen.',
    bogen: m > 600 ? 'Größer als die größten Bogenbrücken der Welt.' : 'Bogenbrücken reichen bis etwa 500–600 m.',
    fachwerk: m > 300 ? 'Für eine einzelne Fachwerkspannweite sehr groß.' : 'Typische Größe für Fachwerkbrücken.',
    stabbogen: m > 300 ? 'Für einen Stabbogen sehr groß.' : 'Typische Größe für Stabbogenbrücken.',
    haenge: m < 300 ? 'Echte Hängebrücken lohnen sich meist erst bei großen Spannweiten.' : 'Typische Größe für Hängebrücken.',
    schraegseil: m < 150 ? 'Schrägseilbrücken sind meist ab etwa 200 m wirtschaftlich.' : m > 1100 ? 'Größer als die größten Schrägseilbrücken.' : 'Typische Größe für Schrägseilbrücken.',
  };
  return { meters: m, note: notes[type] || '' };
}

/** Dateiname ohne Umlaute und Sonderzeichen. */
export function safeName(s) {
  s = String(s || '');
  const gross = s.toUpperCase() === s;
  s = s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, gross ? 'SS' : 'ss')
    .replace(/Ä/g, gross ? 'AE' : 'Ae').replace(/Ö/g, gross ? 'OE' : 'Oe').replace(/Ü/g, gross ? 'UE' : 'Ue');
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'Bruecke';
}

/**
 * Grenzen für die Lage der Brücke im Block. Die Brückenachse läuft durch die Blockmitte,
 * bei eingeschalteter Drehung um ROT_DEG gegen die Blockkanten gedreht. hMax = halbe
 * Länge, die die Brücke (mit Breite und Spiel) höchstens haben darf, ohne über den Rand
 * zu ragen; maxTop = größte Talbreite an der Kante, bei der die Auflager noch passen;
 * needDepth/needLength = Blockmaße, die eine Talbreite topWidth braucht.
 */
export function limits(p, topWidth = p.valley.topWidth) {
  const v = p.valley;
  const th = v.rotate ? (ROT_DEG * Math.PI) / 180 : 0;
  const c = Math.cos(th), s = Math.sin(th);
  const w = p.bridge.width / 2 + p.print.seat;
  const hx = (v.length / 2 - MARGIN - w * s) / c;
  const hy = s > 1e-9 ? (v.depth / 2 - MARGIN - w * c) / s : Infinity;
  const hMax = Math.max(10, Math.min(hx, hy));
  // Platz hinter der Talkante je Seite: Auflager; bei Hänge- und Schrägseilbrücke Pylon,
  // kürzestes Seitenfeld (6 mm) und Ankerblock
  const extra = { haenge: 19, schraegseil: 17 }[p.bridge.type] || BEARING + 2;
  const maxTop = Math.min(v.length - 24, 2 * (hMax - extra));
  const h = topWidth / 2 + extra;
  const needDepth = s > 1e-9 ? Math.ceil(2 * (h * s + w * c + MARGIN)) : Math.ceil(2 * (w + MARGIN)) + 8;
  const needLength = Math.ceil(2 * (h * c + w * s + MARGIN));
  return { th, deg: v.rotate ? ROT_DEG : 0, hMax, maxTop, needDepth, needLength };
}
