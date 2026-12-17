// export.js – Prüfbericht, STL-Dateien und Bambu-Studio-Projekt aus dem Bauergebnis.
import { zipSync } from './vendor.js';
import * as G from './lib/geo.js';
import { meshCheck, fixDegenerates, DENSITY, SWAP_SECONDS, START_SECONDS } from './lib/checks.js';
import { writeSTL } from './lib/stl.js';
import { writeProject } from './lib/b3mf.js';
import { TYPES, fmt, safeName } from './params.js';

export { safeName };

function surfaceArea(a) {
  const P = a.positions, I = a.indices;
  let s = 0;
  for (let t = 0; t < I.length; t += 3) {
    const i0 = I[t] * 3, i1 = I[t + 1] * 3, i2 = I[t + 2] * 3;
    const ux = P[i1] - P[i0], uy = P[i1 + 1] - P[i0 + 1], uz = P[i1 + 2] - P[i0 + 2];
    const vx = P[i2] - P[i0], vy = P[i2 + 1] - P[i0 + 1], vz = P[i2 + 2] - P[i0 + 2];
    s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return s;
}

// Richtwerte: Hülle (2 Wände, Deck- und Bodenschichten ≈ 0,85 mm) + 15 % Füllung,
// Druck mit etwa 9 mm³/s im Mittel, 2 s je Schicht. Noch nicht an echten Drucken geeicht.
const SHELL = 0.85, INFILL = 0.15, FLOW = 9, LAYER_S = 2;
function estimate(V, SA, layers, swaps = 0, purgeMM3 = 0, tower = null) {
  const shell = Math.min(V, SA * SHELL);
  const mat = shell + Math.max(0, V - shell) * INFILL;
  const model_g = Math.round((mat * DENSITY) / 1000);
  const purge_g = Math.round(purgeMM3 * DENSITY * 1e-3 * 10) / 10;
  const tower_g = tower ? tower.g : 0;
  const time_s = Math.round(START_SECONDS + mat / FLOW + layers * LAYER_S + swaps * SWAP_SECONDS + (tower ? tower.s : 0));
  return { model_g, purge_g, tower_g, material_g: Math.round(model_g + purge_g + tower_g), time_s };
}

function check(name, slot, arrays, mesh, count, issues) {
  if (arrays.flipped == null) arrays.flipped = fixDegenerates(arrays.positions, arrays.indices);
  const c = meshCheck(arrays.positions, arrays.indices);
  const vol = G.vol3(mesh);
  if (c.openEdges || c.dupEdges) issues.push(`${name}: Netz nicht geschlossen`);
  if (c.invertedBodies) issues.push(`${name}: Körper mit nach innen zeigenden Flächen`);
  if (vol <= 0) issues.push(`${name}: Volumen <= 0`);
  return { name, filament: slot, count, volume_cm3: Math.round(vol / 10) / 100, triangles: c.triangles, bodies: c.bodies, openEdges: c.openEdges, vol, sa: surfaceArea(arrays) };
}

export function makeReport(res) {
  const p = res.params;
  const issues = [];
  const valley = res.valleyParts.map((q) => check(q.name, q.slot, q.arrays, q.mesh, 1, issues));
  const bridge = res.printItems.map((q) => check(q.name, p.slots.bridge, q.arrays, q.mesh, q.count, issues));
  for (const b of bridge) if (b.bodies > 1) issues.push(`${b.name}: besteht aus ${b.bodies} getrennten Stücken`);
  issues.push(...(res.fitIssues || []));
  let V1 = 0, S1 = 0;
  for (const q of valley) { V1 += q.vol; S1 += q.name === 'Wasser' ? q.sa * 0.15 : q.sa; }
  let V2 = 0, S2 = 0;
  for (const q of bridge) { V2 += q.vol * q.count; S2 += q.sa * q.count; }
  const e1 = estimate(V1, S1, res.layers, res.swaps.swaps, res.swaps.purgeMM3, res.primeTower ? res.tower : null);
  const e2 = estimate(V2, S2, res.bridgeLayers);
  const strip = ({ vol, sa, ...r }) => r;
  return {
    generator: 'Brückengenerator', version: res.meta.version, created: new Date().toISOString(),
    title: p.name, meta: res.meta,
    filaments: p.filaments.map((f, i) => ({ slot: i + 1, color: f.color, label: f.label, kind: f.kind || 'PLA' })),
    valley: valley.map(strip), bridge: bridge.map(strip), plates: 1 + res.bridgePlates.length,
    swaps: res.swaps.swaps, valleyPlate: e1, bridgePlate: e2,
    material_g: e1.material_g + e2.material_g, time_s: e1.time_s + e2.time_s,
    primeTower: res.primeTower, tower: res.tower, towerPos: res.towerPos, warnings: res.warnings, issues,
  };
}

function usedFilaments(res) {
  const p = res.params;
  const slots = [...res.valleyParts.map((q) => q.slot), p.slots.bridge];
  const used = [...new Set(slots)].sort((a, b) => a - b);
  return { used, map: new Map(used.map((s, i) => [s, i + 1])) };
}

/** Bambu-Studio-Projekt: Platte 1 Tal, Platte 2 (und ggf. 3) Brückenteile. thumbs: [png512, png128] oder null. */
export function makeProjectFile(res, thumbs = null) {
  const p = res.params;
  const { used, map } = usedFilaments(res);
  const title = `${p.name || 'Brücke'}`.trim();
  const plates = [{
    name: 'Tal',
    tower: res.towerPos ? [res.towerPos[0], res.towerPos[1]] : null,
    objects: [{
      name: 'Tal', x: res.place.x, y: res.place.y,
      parts: res.valleyParts.map((q) => ({ name: q.name, slot: map.get(q.slot), positions: q.arrays.positions, indices: q.arrays.indices })),
    }],
  }];
  res.bridgePlates.forEach((items, k) => {
    plates.push({
      name: res.bridgePlates.length > 1 ? `Brücke ${k + 1}` : 'Brücke', tower: null,
      objects: items.map((it) => ({
        name: it.name, x: (it.rect[0] + it.rect[2]) / 2, y: (it.rect[1] + it.rect[3]) / 2,
        parts: [{ name: it.name, slot: map.get(p.slots.bridge), positions: it.arrays.positions, indices: it.arrays.indices }],
      })),
    });
  });
  const T = TYPES[p.bridge.type];
  return writeProject({
    title, plates, thumbs: thumbs ? [thumbs] : null,
    description: `${title} – ${T.label}, Tal ${p.valley.length} × ${p.valley.depth} mm. Eigenes Design (Brückengenerator, 3D-Druckservice Rostock).`,
    filaments: used.map((s) => { const f = p.filaments[s - 1]; return { color: f.color, label: f.label, kind: f.kind || 'PLA' }; }),
    process: { enable_prime_tower: res.primeTower ? '1' : '0' },
  });
}

/** STL je Teil (Brückenteile mit Stückzahl im Namen) und das Tal einfarbig, als ZIP. */
export function makeStlZip(res) {
  const p = res.params;
  const files = {};
  const name = safeName(p.name);
  for (const q of res.valleyParts) {
    const f = p.filaments[q.slot - 1];
    files[`${name}__${safeName(q.name)}__F${q.slot}-${safeName(f ? f.label : '')}.stl`] = writeSTL([{ ...q.arrays, offset: [0, 0, 0] }]);
  }
  if (res.valleyParts.length > 1) {
    const u = G.union3(res.valleyParts.map((q) => q.mesh));
    files[`${name}__Tal_einfarbig.stl`] = writeSTL([{ ...G.meshArrays(u), offset: [0, 0, 0] }]);
  }
  for (const it of res.printItems) files[`${name}__${safeName(it.name)}__${it.count}x_drucken.stl`] = writeSTL([{ ...it.arrays, offset: [0, 0, 0] }]);
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, new Uint8Array(v instanceof ArrayBuffer ? v : v.buffer || v)])), { level: 6 });
}

const hm = (s) => `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`;

export function assemblyText(res) {
  const m = res.meta;
  if (m.mode === 'massiv') {
    return [
      'Brücke von oben in die Taschen des Tals setzen – sie liegt auf den Auflagern auf.',
      'Bei Bedarf mit zwei, drei Tropfen Sekundenkleber an den Auflagern fixieren.',
    ];
  }
  return [
    `Eine Ansicht flach hinlegen (Außenseite nach unten). Die Fahrbahnplatte mit ihren ${m.tabs} Zapfen${m.beams ? ` und die ${m.beams} Querriegel` : ''} in deren Schlitze stecken.`,
    'Die zweite Ansicht auf alle Zapfen zugleich aufsetzen und andrücken.',
    'Alle Verbindungen mit wenig Sekundenkleber sichern. Die Brücke von oben in die Taschen des Tals setzen.',
    'Als Deko- und Modellbauobjekt fertig verklebt ausliefern, nicht als Spielzeug-Bausatz (Wissensspeicher Dokument 03).',
  ].filter(Boolean);
}

export function reportText(rep, res) {
  const m = res.meta, p = res.params;
  const L = [];
  L.push(`Brückengenerator ${rep.version} – Prüfbericht`, `Erstellt: ${rep.created}`, '');
  L.push(`Modell: ${rep.title}`, `Brücke: ${m.typeLabel} (${m.mode === 'massiv' ? 'ein Teil, liegend gedruckt' : 'Bausatz aus flachen Teilen'})`);
  L.push(`Tal: ${p.valley.length} × ${p.valley.depth} mm, Hochfläche ${fmt(m.valley.height, 1)} mm, Talgrund ${fmt(m.valley.floor, 1)} mm`);
  L.push(`Spannweite: ${fmt(m.span, 1)} mm, Brückenlänge ${fmt(m.bridgeLength, 1)} mm${m.surface ? ` – Oberfläche ${m.surface === 'stein' ? 'Naturstein mit Fugen (0,6 mm tief)' : 'Beton mit gerundeten Kanten'}` : ''}`);
  const env = m.env || {};
  const envParts = [];
  if (env.road) envParts.push(`Straße auf ${fmt(env.zRoad, 1)} mm${env.roadOwn ? ' in eigener Farbe (oberste 0,6 mm)' : ''}, Mittellinie eingeprägt`);
  if (env.meadow) envParts.push(`Wiese ab ${fmt(env.zB, 1)} mm (eine Farbgrenze)`);
  if (env.trees) envParts.push(`${env.trees} Nadelbäume`);
  if (env.front) envParts.push(`Text vorn ${fmt(env.front, 1)} mm hoch eingeprägt`);
  if (envParts.length) L.push(`Umgebung: ${envParts.join(', ')}`);
  L.push(`Charge (Unterseite): ${m.charge}`);
  L.push('', 'Platte 1 – Tal:');
  for (const q of rep.valley) L.push(`  ${q.name}: Filament ${q.filament}, ${fmt(q.volume_cm3, 2)} cm³, ${q.triangles} Dreiecke, ${q.bodies} Körper${q.openEdges ? `, ${q.openEdges} offene Kanten` : ''}`);
  L.push(`  Farbwechsel ${rep.swaps}, Material ca. ${rep.valleyPlate.material_g} g, Druckzeit ca. ${hm(rep.valleyPlate.time_s)}`);
  L.push(`Platte ${res.bridgePlates.length > 1 ? `2–${1 + res.bridgePlates.length}` : 2} – Brücke:`);
  for (const q of rep.bridge) L.push(`  ${q.count}× ${q.name}: Filament ${q.filament}, je ${fmt(q.volume_cm3, 2)} cm³, ${q.bodies} Körper`);
  L.push(`  Material ca. ${rep.bridgePlate.material_g} g, Druckzeit ca. ${hm(rep.bridgePlate.time_s)}`);
  L.push('', `Gesamt (Richtwert, noch nicht an Probedrucken geeicht): ca. ${rep.material_g} g, ${hm(rep.time_s)}`);
  const f = m.fit || {};
  L.push('', `Passprobe im Rechner (Schnittvolumen, soll 0 sein): Brücke/Tal ${fmt(f.valley || 0, 2)} mm³${m.mode === 'bausatz' ? `, Fahrbahnplatte/Ansichten ${fmt(f.deck || 0, 2)} mm³, Querriegel/Ansichten ${fmt(f.beams || 0, 2)} mm³` : ''}`);
  L.push(`Spiele (fest): Brücke im Tal ${fmt(p.print.seat, 2)} mm je Seite${m.mode === 'bausatz' ? `, Zapfen ${fmt(p.print.fit, 2)} mm je Seite, Ansichten ${fmt(p.print.plate, 1)} mm, Fahrbahnplatte ${fmt(p.print.deck, 1)} mm, Seile ab ${fmt(p.print.member, 1)} mm` : ''} – Startwerte, noch nicht im Druck erprobt.`);
  L.push('', 'Zusammenbau:', ...assemblyText(res).map((s) => '  - ' + s));
  L.push('', 'Hinweise:', ...(rep.warnings.length ? rep.warnings.map((w) => '  - ' + w) : ['  keine']));
  L.push('', 'Prüfung:', ...(rep.issues.length ? rep.issues.map((w) => '  - ' + w) : ['  ohne Fehler']));
  L.push('', 'Recht: eigenes Design aus dem Generator. Keine echten Brücken nachbauen und keine Namen bekannter Brücken im Angebot (Wissensspeicher 04, 06, 09).');
  return L.join('\n');
}
