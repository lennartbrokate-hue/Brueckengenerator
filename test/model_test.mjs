// Modelltest ohne Netz: alle Brückentypen und Talformen bauen, Netze und Platten prüfen.
// node --import ./test/register.mjs test/model_test.mjs [typ|alle] [form] [aus]
//   aus = Ordner für Projektdateien und Vorschaunetze (optional)
import fs from 'node:fs';
import path from 'node:path';
import { ManifoldModule } from '../js/vendor.js';
import { initGeo } from '../js/lib/geo.js';
import { registerFont } from '../js/lib/text.js';
import { buildModel } from '../js/model.js';
import { makeReport, makeProjectFile, makeStlZip, reportText } from '../js/export.js';
import { TYPES } from '../js/params.js';

const NM = process.env.NODE_MODULES || '/home/claude/bg-dev/node_modules';
await initGeo(ManifoldModule, null);
for (const [id, f] of [['fira-xb', 'fira-sans-latin-800-normal.woff'], ['fira-b', 'fira-sans-latin-700-normal.woff']]) {
  const b = fs.readFileSync(`${NM}/@fontsource/fira-sans/files/${f}`);
  registerFont(id, id, b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}

const which = process.argv[2] || 'alle';
const form = process.argv[3] || 'v';
const out = process.argv[4] || null;
const extra = process.env.P ? JSON.parse(process.env.P) : {};
if (out) fs.mkdirSync(out, { recursive: true });

let fails = 0;
for (const type of which === 'alle' ? Object.keys(TYPES) : which.split(',')) {
  const params = {
    name: `Test ${type}`,
    ...extra,
    valley: { form, ...(extra.valley || {}) },
    bridge: { type, ...(extra.bridge || {}) },
    under: { line1: 'Anna & Ben', line2: '15.12.2026', ...(extra.under || {}) },
  };
  const t0 = Date.now();
  try {
    const res = buildModel(params);
    const rep = makeReport(res);
    const proj = makeProjectFile(res, null);
    const ms = Date.now() - t0;
    const m = res.meta;
    console.log(`${type.padEnd(12)} ${form.padEnd(8)} ${ms} ms  Spannweite ${m.span.toFixed(1)} mm, Brücke ${m.bridgeLength.toFixed(1)} mm, Teile ${m.parts.map((x) => `${x.count}× ${x.name} ${x.size.join('×')}`).join(', ')}`);
    console.log(`   Umgebung ${JSON.stringify(m.env)} Oberfläche ${m.surface} Teile Tal: ${res.valleyParts.map((q) => q.name + '→F' + q.slot).join(', ')}`);
    console.log(`   Info ${JSON.stringify(m.info, (k, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v))}`);
    console.log(`   Platten: Tal + ${res.bridgePlates.length} Brücke, Wechsel ${rep.swaps}, Material ${rep.material_g} g, Zeit ${(rep.time_s / 3600).toFixed(1)} h, Probleme: ${rep.issues.length ? rep.issues.join('; ') : 'keine'}`);
    if (res.warnings.length) console.log('   Hinweise: ' + res.warnings.join(' | '));
    if (rep.issues.length) fails++;
    if (out) {
      fs.writeFileSync(path.join(out, `${type}_${form}.3mf`), proj.bytes);
      const dump = { assembled: res.assembled.map((a) => ({ name: a.name, slot: a.slot, p: Array.from(a.arrays.positions), i: Array.from(a.arrays.indices) })), valley: res.valleyParts.map((a) => ({ name: a.name, slot: a.slot, p: Array.from(a.arrays.positions), i: Array.from(a.arrays.indices) })) };
      fs.writeFileSync(path.join(out, `${type}_${form}.json`), JSON.stringify(dump));
      fs.writeFileSync(path.join(out, `${type}_${form}_bericht.txt`), reportText(rep, res));
      if (process.env.STL) fs.writeFileSync(path.join(out, `${type}_${form}_STL.zip`), makeStlZip(res));
    }
  } catch (e) {
    fails++;
    console.log(`${type}: FEHLER ${e.stack}`);
  }
}
process.exit(fails ? 1 : 0);
