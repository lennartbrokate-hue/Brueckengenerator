// params.js – Standardwerte, Grenzen und Texte des Brückengenerators.
// Alle Maße in Millimetern am Modell. X = Brückenachse (links → rechts), Y = Talrichtung
// (vorne → hinten), Z = Höhe über dem Druckbett.

export const VERSION = '1.2';

/** Auflager auf den Hochflächen je Seite (fest) */
export const BEARING = 10;
/** Drehung von Tal und Brücke im Block, wenn eingeschaltet */
export const ROT_DEG = 30;
const MARGIN = 1.5;

/** Brückentypen: massiv = ein Teil, liegend gedruckt; bausatz = zwei Ansichten + Fahrbahn + Querriegel. */
export const TYPES = {
  balken: { label: 'Balkenbrücke', short: 'Balken', mode: 'massiv', info: 'Durchlaufträger aus Beton auf Pfeilern – je nach Talbreite ein oder mehrere Felder, Kanten gerundet.' },
  viadukt: { label: 'Steinbogen-Viadukt', short: 'Viadukt', mode: 'massiv', info: 'Rundbögen aus Naturstein auf Pfeilern, bei tiefen Tälern in bis zu drei Etagen – mit Keilsteinen, Quadern und Gesims.' },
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

/** Farbvorlagen je Rolle: Tal (Fels), Wiese und Bäume, Wasser, Straße, Brücke – je höchstens 4 Farben. */
const C = (color, label) => ({ color, label, kind: 'PLA' });
export const PRESETS = {
  natur: { label: 'Natur', colors: { valley: C('#8E9089', 'Grau'), meadow: C('#3F8E43', 'Grün'), water: C('#0086D6', 'Cyan'), road: C('#8E9089', 'Grau'), bridge: C('#FFFFFF', 'Weiß') } },
  klassisch: { label: 'Klassisch', colors: { valley: C('#FFFFFF', 'Weiß'), meadow: C('#3F8E43', 'Grün'), water: C('#0086D6', 'Cyan'), road: C('#FFFFFF', 'Weiß'), bridge: C('#C12E1F', 'Rot') } },
  wald: { label: 'Wald', colors: { valley: C('#6F5034', 'Braun'), meadow: C('#3F8E43', 'Grün'), water: C('#0086D6', 'Cyan'), road: C('#6F5034', 'Braun'), bridge: C('#8E9089', 'Grau') } },
  nacht: { label: 'Nacht', colors: { valley: C('#000000', 'Schwarz'), meadow: C('#000000', 'Schwarz'), water: C('#0086D6', 'Cyan'), road: C('#000000', 'Schwarz'), bridge: C('#E4BD68', 'Gold') } },
};

/** Rollen der Farben in der Reihenfolge, in der sie Filamente belegen (höchstens 4). */
export const ROLE_KEYS = ['valley', 'meadow', 'water', 'bridge', 'road'];
export const ROLE_LABELS = { valley: 'Tal', meadow: 'Wiese und Bäume', water: 'Wasser', road: 'Straße', bridge: 'Brücke' };

/** Druckwerte – fest seit 1.2 (gewünscht von Lennart, 17.12.2026); nach dem Probedruck hier anpassen. */
export const FIXED_PRINT = {
  plate: 2.4, // Dicke der Ansichten (Bausatz)
  deck: 2.0, // Dicke der Fahrbahnplatte (Bausatz)
  member: 1.2, // Mindeststärke von Seilen, Hängern, Streben
  fit: 0.2, // Spiel je Seite der Steckverbindungen
  seat: 0.3, // Spiel je Seite zwischen Brücke und Tal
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
    bogen: { rise: 5, spacing: 9, surface: 'beton' }, // Pfeil 1 : rise; Oberfläche Stein oder Beton
    fachwerk: { pattern: 'warren', depth: 9 }, // Höhe 1 : depth
    stabbogen: { rise: 6, spacing: 8 },
    haenge: { sag: 10, side: 0.15, spacing: 7 },
    schraegseil: { layout: 'halbfaecher', pylon: 0.22, side: 0.18, spacing: 9 },
  },
  env: {
    road: true, // Straße von beiden Brückenenden bis zur Modellkante
    meadow: true, // Wiese oben, Fels unten (eine waagerechte Farbgrenze)
    meadowDepth: 0.25, // Wiese reicht so weit (Anteil der Taltiefe) unter die Hochfläche
    trees: true, // Nadelbäume
    treeDensity: 'mittel', // wenig, mittel, viel
  },
  print: { ...FIXED_PRINT, detail: 'auto' }, // detail: Raster des Tals, auto = Handy „mittel“
  under: { front: '', line1: '', line2: '', maker: '3D-Druckservice Rostock', charge: '' },
  colors: {
    valley: C('#8E9089', 'Grau'), meadow: C('#3F8E43', 'Grün'), water: C('#0086D6', 'Cyan'),
    road: C('#8E9089', 'Grau'), bridge: C('#FFFFFF', 'Weiß'),
  },
  // filaments und slots leitet normalize() aus colors ab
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
  if (!['stein', 'beton'].includes(b.bogen.surface)) b.bogen.surface = 'beton';

  const e = p.env;
  e.road = !!e.road; e.meadow = !!e.meadow; e.trees = !!e.trees;
  e.meadowDepth = clamp(num(e.meadowDepth, 0.25), 0.05, 0.8);
  if (!['wenig', 'mittel', 'viel'].includes(e.treeDensity)) e.treeDensity = 'mittel';

  // Druckwerte sind fest (seit 1.2); nur der Detailgrad des Tals bleibt (automatisch nach Gerät)
  const detail = ['auto', 'hoch', 'mittel'].includes(p.print.detail) ? p.print.detail : 'auto';
  p.print = { ...FIXED_PRINT, detail };
  // Talbreite so begrenzen, dass die Brücke samt Auflagern im Block bleibt (auch gedreht)
  v.topWidth = Math.max(30, Math.min(v.topWidth, limits(p).maxTop));
  v.floorWidth = clamp(v.floorWidth, 4, Math.max(4, v.topWidth - 12));

  delete p.scale; // seit 1.2 ohne Maßstab
  p.name = String(p.name || 'Brücke').slice(0, 60);
  for (const k of ['front', 'line1', 'line2', 'maker', 'charge']) p.under[k] = String(p.under[k] || '').slice(0, 60);
  deriveFilaments(p, pIn);
  return p;
}

const hexOk = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** Welche Farbrollen im Modell vorkommen. */
export function activeRoles(p) {
  return ROLE_KEYS.filter((r) => r === 'valley' || r === 'bridge' || (r === 'meadow' && p.env.meadow) || (r === 'water' && p.valley.river) || (r === 'road' && p.env.road));
}

/**
 * Filamente und Slots aus den Farben je Rolle ableiten: gleiche Farbe = gleiches Filament,
 * höchstens 4 (AMS). Eine fünfte Farbe übernimmt die ähnlichste vorhandene (Hinweis colorNote).
 * Ältere Einstellungen (bis 1.1) hatten nur filaments + slots für Tal, Wasser und Brücke.
 */
function deriveFilaments(p, pIn) {
  const old = pIn && !pIn.colors && Array.isArray(pIn.filaments) && pIn.slots;
  if (old) {
    for (const r of ['valley', 'water', 'bridge']) {
      const f = pIn.filaments[(pIn.slots[r] || 1) - 1];
      if (f && hexOk(f.color)) p.colors[r] = { color: f.color.toUpperCase(), label: String(f.label || ''), kind: f.kind || 'PLA' };
    }
    p.colors.road = { ...p.colors.valley };
  }
  for (const r of ROLE_KEYS) {
    const c = p.colors[r] || DEFAULTS.colors[r];
    p.colors[r] = { color: hexOk(c.color) ? c.color.toUpperCase() : DEFAULTS.colors[r].color, label: String(c.label || '').slice(0, 30), kind: c.kind || 'PLA' };
  }
  const fil = [], slots = {}, merged = [];
  for (const r of activeRoles(p)) {
    const c = p.colors[r];
    let i = fil.findIndex((f) => f.color === c.color && f.kind === c.kind);
    if (i < 0 && fil.length < 4) { fil.push({ ...c }); i = fil.length - 1; }
    if (i < 0) {
      const a = rgb(c.color);
      let best = 0, bd = Infinity;
      fil.forEach((f, k) => { const b = rgb(f.color); const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (d < bd) { bd = d; best = k; } });
      i = best;
      merged.push(`${ROLE_LABELS[r]} in ${fil[i].label || fil[i].color}`);
    }
    slots[r] = i + 1;
  }
  for (const r of ROLE_KEYS) if (!slots[r]) slots[r] = r === 'road' && slots.meadow ? slots.meadow : slots.valley;
  p.filaments = fil;
  p.slots = slots;
  p.colorNote = merged.length ? `Mehr als 4 Farben – der Drucker hat 4 Plätze im AMS. Gedruckt wird ${merged.join(', ')}.` : '';
}

/** Chargencode wie im Wissensspeicher (Datum-Drucker), falls keiner eingegeben ist. */
export function defaultCharge(d = new Date()) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-P1S`;
}

export const fmt = (v, d = 0) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });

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
