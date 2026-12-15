// Robustheitstest: alle Brückentypen über viele Tal- und Druckeinstellungen.
// node --import ./test/register.mjs test/matrix_test.mjs
import fs from 'node:fs';
import { ManifoldModule } from '../js/vendor.js';
import { initGeo } from '../js/lib/geo.js';
import { registerFont } from '../js/lib/text.js';
import { buildModel } from '../js/model.js';
import { makeReport, makeProjectFile } from '../js/export.js';
import { TYPES } from '../js/params.js';

const NM = process.env.NODE_MODULES || '/home/claude/bg-dev/node_modules';
await initGeo(ManifoldModule, null);
const b = fs.readFileSync(`${NM}/@fontsource/fira-sans/files/fira-sans-latin-700-normal.woff`);
registerFont('fira-b', 'fira-b', b.buffer.slice(b.byteOffset, b.byteOffset + b.length));

const CASES = [
  { name: 'Standard', valley: {} },
  { name: 'U-Tal', valley: { form: 'u' } },
  { name: 'Sohlental breit', valley: { form: 'sohle', floorWidth: 60 } },
  { name: 'Schlucht schmal tief', valley: { form: 'schlucht', topWidth: 50, valleyDepth: 90, height: 110 } },
  { name: 'flach und breit', valley: { topWidth: 200, valleyDepth: 18, height: 30, length: 236 } },
  { name: 'klein', valley: { length: 100, depth: 40, height: 40, topWidth: 60, valleyDepth: 30 } },
  { name: 'asymmetrisch, gewunden, rau', valley: { asym: 1, meander: 1, rough: 1, seed: 1234 } },
  { name: 'glatt ohne Fluss', valley: { rough: 0, meander: 0, river: false } },
  { name: 'breite Brücke, dicke Platten', valley: {}, bridge: { width: 50 }, print: { plate: 3.2, deck: 3.2, member: 2, fit: 0.4, seat: 0.6 } },
  { name: 'schmale Brücke, feine Teile', valley: {}, bridge: { width: 12 }, print: { plate: 1.6, deck: 1.6, member: 0.8, fit: 0.1, seat: 0.1 } },
  { name: 'hohes Tal (Viadukt-Etagen)', valley: { height: 150, valleyDepth: 135, topWidth: 150 }, bridge: { viadukt: { tiers: 'auto' } } },
];

let bad = 0, n = 0;
const t0 = Date.now();
for (const c of CASES) {
  for (const type of Object.keys(TYPES)) {
    n++;
    const params = { name: c.name, valley: c.valley, bridge: { ...(c.bridge || {}), type }, print: c.print || {}, under: { line1: 'Test' } };
    try {
      const t = Date.now();
      const res = buildModel(params);
      const rep = makeReport(res);
      makeProjectFile(res, null);
      const ok = !rep.issues.length;
      if (!ok) bad++;
      const f = res.meta.fit;
      console.log(`${ok ? 'ok ' : 'XX '} ${c.name.padEnd(30)} ${type.padEnd(12)} ${String(Date.now() - t).padStart(5)} ms  Platten ${rep.plates}  Teile ${res.printItems.map((x) => x.count).reduce((a, b2) => a + b2, 0)}  Schnitt ${f.valley.toFixed(2)}/${(f.deck || 0).toFixed(2)}/${(f.beams || 0).toFixed(2)}  dünn ${res.meta.thin.toFixed(2)} mm²${rep.issues.length ? '  ' + rep.issues.join('; ') : ''}${res.warnings.length ? '  [' + res.warnings.join(' | ') + ']' : ''}`);
    } catch (e) {
      bad++;
      console.log(`ERR ${c.name.padEnd(30)} ${type.padEnd(12)} ${e.message}`);
    }
  }
}
console.log(`${n - bad}/${n} ohne Fehler, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(bad ? 1 : 0);
