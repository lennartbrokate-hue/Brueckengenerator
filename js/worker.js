// worker.js – rechnet im Hintergrund (Web Worker), damit die Oberfläche flüssig bleibt.
// Nachrichten: build, export3mf, exportStl, report. Für jede Berechnung startet die Seite
// einen neuen Worker; so wird der WASM-Speicher vollständig freigegeben.
import { ManifoldModule, FONT_URLS } from './vendor.js';
import { initGeo } from './lib/geo.js';
import { registerFont } from './lib/text.js';
import { BED } from './lib/checks.js';
import { buildModel, shifted, bbox2D } from './model.js';
import { makeReport, makeProjectFile, makeStlZip, reportText, assemblyText } from './export.js';

let result = null, report = null, ready = null;

const post = (msg, transfer) => self.postMessage(msg, transfer || []);

async function init() {
  if (!ready) {
    ready = (async () => {
      await initGeo(ManifoldModule, null);
      await Promise.all(Object.entries(FONT_URLS).map(async ([id, f]) => {
        const r = await fetch(f.url);
        if (!r.ok) throw new Error('Schrift nicht geladen: ' + f.label);
        registerFont(id, f.label, await r.arrayBuffer());
      }));
    })();
  }
  return ready;
}

function pack(list, transfer) {
  return list.map((m) => {
    const positions = m.positions.slice(), indices = m.indices.slice();
    transfer.push(positions.buffer, indices.buffer);
    return { name: m.name, slot: m.slot, positions, indices };
  });
}

self.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    await init();
    if (msg.type === 'build') {
      result = buildModel(msg.params, (step, frac) => post({ type: 'progress', step, frac }));
      report = makeReport(result);
      const sb = result.params.slots.bridge;
      // Vorschau „Modell“: Tal und eingebaute Brücke
      const model = [
        ...result.valleyParts.map((q) => ({ name: q.name, slot: q.slot, ...q.arrays })),
        ...result.assembled.map((q) => ({ name: q.name, slot: q.slot, ...q.arrays })),
      ];
      // Vorschau „Druckplatten“: Platten nebeneinander, wie in der Projektdatei
      const plates = [];
      const gap = BED + 30;
      for (const q of result.valleyParts) {
        plates.push({ name: q.name, slot: q.slot, ...shifted(q.arrays, result.place.x - result.params.valley.length / 2, result.place.y - result.params.valley.depth / 2) });
      }
      result.bridgePlates.forEach((items, k) => {
        for (const it of items) {
          const bb = it.bb || bbox2D(it.arrays);
          plates.push({ name: it.name, slot: sb, ...shifted(it.arrays, gap * (k + 1) + (it.rect[0] + it.rect[2]) / 2 - (bb[0] + bb[3]) / 2, (it.rect[1] + it.rect[3]) / 2 - (bb[1] + bb[4]) / 2, -bb[2]) });
        }
      });
      const transfer = [];
      post({
        type: 'built', model: pack(model, transfer), plates: pack(plates, transfer), nPlates: 1 + result.bridgePlates.length,
        meta: result.meta, warnings: result.warnings, assembly: assemblyText(result),
        report: { swaps: report.swaps, material_g: report.material_g, time_s: report.time_s, valleyPlate: report.valleyPlate, bridgePlate: report.bridgePlate, issues: report.issues, plates: report.plates },
      }, transfer);
    } else if (msg.type === 'export3mf') {
      const r = makeProjectFile(result, msg.thumbs || null);
      post({ type: 'file', id: msg.id, bytes: r.bytes }, [r.bytes.buffer]);
    } else if (msg.type === 'exportStl') {
      const bytes = makeStlZip(result);
      post({ type: 'file', id: msg.id, bytes }, [bytes.buffer]);
    } else if (msg.type === 'report') {
      post({ type: 'file', id: msg.id, text: reportText(report, result) });
    }
  } catch (e) {
    post({ type: 'error', id: msg.id, message: (e && e.message) || String(e), stack: e && e.stack });
  }
};
