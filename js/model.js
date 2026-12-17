// model.js – baut aus den Einstellungen das Tal, die Brücke und die Druckteile.
//   Platte 1: Tal (Gelände, Wasser) – steht aufrecht, mehrfarbig nur in den Wasserschichten.
//   Platte 2: Brücke – massiv als ein liegendes Teil, als Bausatz in flachen Einzelteilen.
// Das Tal bekommt genau dort Taschen, wo die Brücke aufliegt: unter dem tiefsten Punkt der
// Brücke wird das Gelände im Brückenstreifen (mit Spiel) entfernt. So lässt sich die Brücke
// von oben einsetzen und sitzt auf waagerechten Auflagern.
import * as G from './lib/geo.js';
import { ZU } from './lib/geo.js';
import { textStraight, hasFont } from './lib/text.js';
import { BED, EXCLUDE, layerFilaments, swapEstimate, towerEstimate, flushMatrix } from './lib/checks.js';
import { normalize, TYPES, VERSION, defaultCharge } from './params.js';
import { makeValley, makeFrame, envelope, heightSolid, cellFor, flattenRoad, placeTrees, treeProfile } from './terrain.js';
import { buildBridge, boxC } from './bridges.js';

const r02 = (v) => Math.round(v / 0.2) * 0.2;

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------
/** Ansicht cs (Ebene x–z, mm) zum Körper zwischen yFront und yFront + w (Gelände-Koordinaten). */
function placeXZ(cs, w, yFront) {
  const m = G.track(cs.extrude(w));
  const mat = [1, 0, 0, 0, 0, 0, 1 / ZU, 0, 0, -1, 0, 0, 0, yFront + w, 0, 1];
  return G.track(m.transform(mat));
}

/** Druckkörper (liegend, Z in Schichteinheiten) in die Einbaulage: Druckbett = Rückseite, oben = Vorderseite. */
function placeBody(body, W, yFront) {
  const mat = [1, 0, 0, 0, 0, 0, 1 / ZU, 0, 0, -ZU, 0, 0, 0, yFront + W, 0, 1];
  return G.track(body.transform(mat));
}

/**
 * Massive Brücke als Druckkörper, liegend über die Brückenbreite W. Beton: Längskanten Schicht für
 * Schicht gerundet (oben Viertelkreis, am Druckbett 45°-Fase, sonst wäre es ein Überhang).
 * Stein: Fugen auf beiden Ansichtsseiten eingeprägt (am Druckbett breiter).
 */
function massivBody(B, W) {
  let body;
  if (B.roundR) {
    const R = B.roundR, n = Math.round(W / 0.2);
    const d = [];
    for (let k = 0; k < n; k++) {
      const bed = Math.max(0, R - (k + 1) * 0.2);
      const dz = (k + 0.5) * 0.2 - (W - R);
      const top = dz > 0 ? R - Math.sqrt(Math.max(0, R * R - dz * dz)) : 0;
      d.push(Math.round(Math.max(bed, top) * 100) / 100);
    }
    const parts = [];
    for (let k0 = 0, k = 1; k <= n; k++) {
      if (k < n && d[k] === d[k0]) continue;
      const cs = d[k0] > 0 ? G.offset2(B.elev, -d[k0], 'Round', 16) : B.elev;
      parts.push(G.slab(cs, k0 * 0.2, k * 0.2));
      k0 = k;
    }
    body = G.union3(parts);
  } else body = G.slab(B.elev, 0, W);
  if (B.joints) {
    const dj = B.joints.depth;
    body = G.diff3(body, G.slab(B.joints.bed, -0.2, dj));
    body = G.diff3(body, G.slab(B.joints.top, W - dj, W + 0.2));
    body = G.clean3(body, 0.02); // lose Kleinstteile an Fugen entfernen
  }
  return body;
}

/** Rechteck in örtlichen Koordinaten (u, v) als Fläche im Block. */
function localRect(F, u0, u1, v0, v1) {
  return G.poly2([[[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => F.toBlock(u, v))], 'NonZero');
}

/** Nadelbäume als Körper (Drehkörper aus treeProfile, Z in Schichteinheiten). */
function treeSolids(trees) {
  const list = [];
  for (const t of trees) {
    const prof = treeProfile(t.r, t.h).map(([r, z]) => [r, z / ZU]);
    const cs = G.poly2([prof], 'Positive');
    const m = G.track(cs.revolve(16));
    list.push(G.track(m.translate([t.x, t.y, t.z0 / ZU])));
  }
  return list.length ? G.union3(list) : null;
}

/**
 * Text vorn: in die Stirnseite des Tals geprägt, dort wo das Gelände an der Vorderkante hoch
 * genug ist (bevorzugt mittig). Versalhöhe 7 mm, bei Platzmangel kleiner bis 3,4 mm.
 */
function frontText(text, V, L, warnings) {
  const T = String(text || '').trim();
  if (!T || !hasFont('fira-b')) return null;
  const { g, Z } = V;
  const hAt = (x) => {
    const i0 = Math.max(0, Math.floor((x - 0.5) / g.c)), i1 = Math.min(g.nx - 1, Math.ceil((x + 0.5) / g.c));
    let m = Infinity;
    for (let i = i0; i <= i1; i++) m = Math.min(m, Z[i]);
    return m;
  };
  const base = 3; // Abstand vom Druckbett
  for (let cap = 7; cap >= 3.39; cap -= 0.4) {
    const t = textStraight(T, 'fira-b', cap, 0, 0, 0.2);
    if (t.cs.isEmpty()) return null;
    const b = G.bounds2(t.cs);
    const tw = b[2] - b[0], th = b[3] - b[1];
    const need = base + th + 2.2;
    const runs = [];
    let a = null;
    for (let x = 4; x <= L - 4 + 1e-6; x += 0.5) {
      const ok = hAt(x) >= need;
      if (ok && a === null) a = x;
      if (a !== null && (!ok || x + 0.5 > L - 4 + 1e-6)) { runs.push([a, ok ? x : x - 0.5]); a = null; }
    }
    let pick = null;
    for (const [r0, r1] of runs) if (r0 <= L / 2 - tw / 2 - 1 && r1 >= L / 2 + tw / 2 + 1) pick = L / 2;
    if (pick === null) {
      let best = null;
      for (const r of runs) if (r[1] - r[0] >= tw + 2 && (!best || r[1] - r[0] > best[1] - best[0])) best = r;
      if (best) pick = (best[0] + best[1]) / 2;
    }
    if (pick === null) continue;
    return { cs: G.translate2(t.cs, pick - (b[0] + b[2]) / 2, base - b[1]), cap };
  }
  warnings.push('Der Text vorn passt nicht an die Vorderseite und entfällt – kürzer schreiben oder das Tal flacher bzw. das Modell höher wählen.');
  return null;
}

/** Hohlraum der Schrift in der Vorderwand: 0,8 mm tief, Decke steigt 45° ab – keine Brücken, keine Stützen. */
function frontCavity(cs) {
  const parts = [];
  for (let k = 0; k < 4; k++) {
    const reg = G.inter2(cs, G.translate2(cs, 0, -(k + 1) * 0.2));
    if (reg.isEmpty()) continue;
    const y0 = k === 0 ? -0.5 : k * 0.2;
    parts.push(placeXZ(reg, (k + 1) * 0.2 - y0, y0));
  }
  return G.union3(parts);
}

/** Körper aus örtlichen Koordinaten (u, v) in den Block drehen (Drehung um die Blockmitte). */
function toBlock3(m, F) {
  if (!F.deg) return m;
  return G.track(G.track(G.track(m.translate([-F.cx, -F.cy, 0])).rotate([0, 0, F.deg])).translate([F.cx, F.cy, 0]));
}

/** Untere Hüllkurve einer Ansicht: tiefster Punkt je x-Streifen (dx). */
function lowerEnvelope(cs, x0, x1, dx = 0.25) {
  const n = Math.ceil((x1 - x0) / dx) + 1;
  const B = new Float64Array(n).fill(Infinity);
  for (const poly of cs.toPolygons()) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const steps = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / (dx / 2)));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        const k = Math.round((x - x0) / dx);
        if (k >= 0 && k < n && z < B[k]) B[k] = z;
      }
    }
  }
  for (let k = 0; k < n; k++) if (!Number.isFinite(B[k])) B[k] = k ? B[k - 1] : Infinity;
  for (let k = n - 2; k >= 0; k--) if (!Number.isFinite(B[k])) B[k] = B[k + 1];
  return { B, x0, dx, n };
}

function bbox2D(arr) {
  const P = arr.positions;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) {
    if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i];
    if (P[i + 1] < y0) y0 = P[i + 1]; if (P[i + 1] > y1) y1 = P[i + 1];
    if (P[i + 2] < z0) z0 = P[i + 2]; if (P[i + 2] > z1) z1 = P[i + 2];
  }
  return [x0, y0, z0, x1, y1, z1];
}

function shifted(arr, dx, dy, dz = 0) {
  const P = new Float32Array(arr.positions);
  for (let i = 0; i < P.length; i += 3) { P[i] += dx; P[i + 1] += dy; P[i + 2] += dz; }
  return { positions: P, indices: arr.indices };
}

// ---------------------------------------------------------------------------
// Unterseite: eingeprägter Text (gespiegelt, von unten lesbar)
// ---------------------------------------------------------------------------
function underText(lines, L, D, warnings) {
  const T = lines.filter((s) => s && s.trim());
  if (!T.length || !hasFont('fira-b')) return null;
  const maxW = L - 16, maxH = D - 12;
  let cap = Math.min(5, maxH / (T.length * 1.75));
  for (let it = 0; it < 14; it++) {
    const parts = [];
    let widest = 0;
    const lh = cap * 1.75;
    T.forEach((s, i) => {
      const t = textStraight(s, 'fira-b', cap, 0, ((T.length - 1) / 2 - i) * lh, 0.15);
      if (!t.cs.isEmpty()) { parts.push(t.cs); widest = Math.max(widest, t.width); }
    });
    const h = T.length * lh;
    if ((widest > maxW || h > maxH) && cap > 1.8) { cap *= Math.max(0.6, Math.min(maxW / widest, maxH / h)) * 0.97; continue; }
    let cs = G.mirrorX2(G.union2(parts));
    const b = G.bounds2(cs);
    cs = G.translate2(cs, L / 2 - (b[0] + b[2]) / 2, D / 2 - (b[1] + b[3]) / 2);
    return cs;
  }
  warnings.push('Der Text auf der Unterseite passt nicht und entfällt.');
  return null;
}

// ---------------------------------------------------------------------------
// Druckplatten
// ---------------------------------------------------------------------------
const rectsHit = (a, b, gap = 0) => a[0] < b[2] + gap && b[0] < a[2] + gap && a[1] < b[3] + gap && b[1] < a[3] + gap;
const inExclude = (r) => r[0] < EXCLUDE[0] && r[1] < EXCLUDE[1];

/** Tal mittig auf die Platte, Reinigungsturm daneben (wie Topografie-Generator). */
function placeValley(bw, bh, tower) {
  const cands = [];
  for (let x0 = 2; x0 + bw <= BED - 2; x0 += 2) for (let y0 = 2; y0 + bh <= BED - 2; y0 += 2) cands.push([x0, y0]);
  cands.sort((a, b) => Math.hypot(a[0] + bw / 2 - BED / 2, a[1] + bh / 2 - BED / 2) - Math.hypot(b[0] + bw / 2 - BED / 2, b[1] + bh / 2 - BED / 2));
  for (const [x0, y0] of cands) {
    const r = [x0, y0, x0 + bw, y0 + bh];
    if (inExclude(r)) continue;
    if (!tower) return { obj: r, tower: null };
    const tw = tower.width + 4, td = Math.ceil(tower.depth * 1.4) + 6;
    let best = null;
    for (let tx = 2; tx + tw <= BED - 2; tx += 2) for (let ty = 2; ty + td <= BED - 2; ty += 2) {
      const t = [tx, ty, tx + tw, ty + td];
      if (inExclude(t) || rectsHit(t, r, 3)) continue;
      const d = Math.hypot(tx + tw / 2 - (r[0] + r[2]) / 2, ty + td / 2 - (r[1] + r[3]) / 2);
      if (!best || d < best.d) best = { t, d };
    }
    if (best) return { obj: r, tower: [best.t[0] + 2, best.t[1] + 2, best.t[0] + 2 + tower.width, best.t[1] + 2 + tower.depth] };
  }
  return null;
}

/** Flache Teile in Reihen auf eine oder mehrere Platten legen (gesperrte Ecke vorne links frei). */
function packParts(items, warnings) {
  const gap = 5, M = 4;
  const order = items.map((it, i) => ({ ...it, i })).sort((a, b) => b.h - a.h || b.w - a.w);
  const plates = [[]];
  let y = BED - M, rowH = 0, x = M;
  for (const it of order) {
    if (it.w > BED - 2 * M || it.h > BED - 2 * M) warnings.push(`${it.name} (${Math.round(it.w)} × ${Math.round(it.h)} mm) ist größer als die Druckplatte.`);
    const tryPlace = () => {
      let r = [x, y - it.h, x + it.w, y];
      if (inExclude(r) || rectsHit(r, [0, 0, EXCLUDE[0], EXCLUDE[1]], 1)) r = [EXCLUDE[0] + 2, y - it.h, EXCLUDE[0] + 2 + it.w, y];
      return r;
    };
    let r = tryPlace();
    if (r[2] > BED - M + 0.01) { // neue Reihe
      y -= rowH + gap; rowH = 0; x = M;
      r = tryPlace();
    }
    if (r[1] < M - 0.01) { // neue Platte
      plates.push([]);
      y = BED - M; rowH = 0; x = M;
      r = tryPlace();
    }
    plates[plates.length - 1].push({ ...it, rect: r });
    x = r[2] + gap;
    rowH = Math.max(rowH, it.h);
  }
  return plates;
}

// ---------------------------------------------------------------------------
// Hauptfunktion
// ---------------------------------------------------------------------------
export function buildModel(pIn, progress = () => {}) {
  const t0 = Date.now();
  G.freeAll(); // Reste einer früheren Berechnung
  const p = normalize(pIn);
  const warnings = [];
  const v = p.valley, br = p.bridge, q = p.print;
  const L = v.length, D = v.depth, W = br.width;
  const yc = D / 2;

  progress('Tal', 0.05);
  const F = makeFrame(p);
  const V = makeValley(v, F, cellFor(q.detail));
  const seat = q.seat;
  const E = envelope(V, yc - W / 2 - seat - 0.5, yc + W / 2 + seat + 0.5);

  progress('Brücke', 0.2);
  const B = buildBridge(p, V, E);
  warnings.push(...B.warnings);
  if (B.elev.isEmpty()) throw new Error('Die Brücke ließ sich mit diesen Maßen nicht bauen.');

  // ---- Taschen im Tal: alles über der Unterkante der Brücke im Brückenstreifen entfernen
  progress('Auflager', 0.35);
  const lenv = lowerEnvelope(B.elev, B.x0 - 1, B.x1 + 1);
  const top = V.zTop + 40;
  const pts = [];
  for (let k = 0; k < lenv.n; k++) if (Number.isFinite(lenv.B[k])) pts.push([lenv.x0 + k * lenv.dx, Math.min(lenv.B[k], top - 1)]);
  const cutCS = G.poly2([[...pts, [pts[pts.length - 1][0], top], [pts[0][0], top]]], 'Positive');
  // Spiel zur Seite und nach unten, dann um das Spiel anheben: waagerechte Auflager tragen genau
  const cutOff = G.translate2(G.offset2(cutCS, seat, 'Miter'), 0, seat);
  const cut = toBlock3(placeXZ(cutOff, W + 2 * seat, yc - W / 2 - seat), F);

  // ---- Umgebung: Straße einebnen (vor dem Geländekörper), Bäume setzen
  const env = p.env;
  const zRoad = B.mode === 'massiv' ? V.zTop : r02(V.zTop - B.kit.lip - B.kit.cl);
  const hasRoadL = env.road && B.x0 - F.uMinB > 3, hasRoadR = env.road && F.uMaxB - B.x1 > 3;
  if (hasRoadL || hasRoadR) flattenRoad(V, hasRoadL ? B.x0 + 0.5 : -Infinity, hasRoadR ? B.x1 - 0.5 : Infinity, yc, W / 2, zRoad);
  const T = v.valleyDepth;
  let zB = null;
  if (env.meadow) {
    zB = r02(Math.min(V.zTop - 1.2, Math.max(V.zFloor + 1, V.zTop - env.meadowDepth * T)));
    if (env.road) zB = Math.min(zB, r02(zRoad - 0.8));
  }
  let trees = [];
  if (env.trees) {
    trees = placeTrees(V, {
      seed: v.seed, density: env.treeDensity, yc, keep: env.road ? W / 2 + 5.5 : -1,
      zMin: zB != null ? zB + 0.6 : V.zTop - 1.5,
    });
    // ohne Straße nur den Bereich der Brücke frei halten
    if (!env.road) trees = trees.filter((t) => { const [u, vv] = F.toLocal(t.x, t.y); return u < B.x0 - 4 - t.r || u > B.x1 + 4 + t.r || Math.abs(vv - yc) > W / 2 + 4 + t.r; });
  }

  // ---- Gelände
  progress('Gelände', 0.45);
  let terrain = heightSolid(V.Z, V.g, 0, 0, V.g.nx - 1, V.g.ny - 1, 0);
  let water = null;
  if (V.zw != null) {
    const rr = V.river, half = rr.width / 2 + 1.6;
    const left = [], right = [];
    for (let y = F.vMin - 2; y <= F.vMax + 2; y += 1) { left.push(F.toBlock(rr.center(y) - half, y)); right.push(F.toBlock(rr.center(y) + half, y)); }
    const band = G.inter2(G.poly2([[...left, ...right.reverse()]], 'NonZero'), G.rect2(L, D, L / 2, D / 2));
    water = G.diff3(G.slab(band, V.zBed, V.zw), terrain);
  }
  terrain = G.diff3(terrain, cut);
  if (water) water = G.diff3(water, cut);

  // Unterseite
  const charge = p.under.charge || defaultCharge();
  const lines = [p.under.line1, p.under.line2, [p.under.maker, charge ? 'Charge ' + charge : ''].filter(Boolean).join(' · ')];
  const txt = underText(lines, L, D, warnings);
  if (txt) terrain = G.diff3(terrain, G.slab(txt, 0, 0.6));
  // Text vorn (Stirnseite)
  const ft = frontText(p.under.front, V, L, warnings);
  if (ft) terrain = G.diff3(terrain, frontCavity(ft.cs));

  // Straße: Mittellinie eingeprägt (0,4 mm), eigene Farbe in den obersten 0,6 mm
  const sv = p.slots.valley, sw = p.slots.water, sm = p.slots.meadow, sr = p.slots.road;
  const plateauSlot = zB != null ? sm : sv;
  let road = null;
  if (hasRoadL || hasRoadR) {
    const block = G.rect2(L + 0.02, D + 0.02, L / 2, D / 2);
    const strips = [], dashes = [];
    if (hasRoadR) {
      strips.push(localRect(F, B.x1 - 0.5, F.uMaxB + 2, yc - W / 2, yc + W / 2));
      for (let u = B.x1 + 3; u < F.uMaxB; u += 6) dashes.push(localRect(F, u, u + 3, yc - 0.4, yc + 0.4));
    }
    if (hasRoadL) {
      strips.push(localRect(F, F.uMinB - 2, B.x0 + 0.5, yc - W / 2, yc + W / 2));
      for (let u = B.x0 - 3; u > F.uMinB; u -= 6) dashes.push(localRect(F, u - 3, u, yc - 0.4, yc + 0.4));
    }
    const strip = G.inter2(G.union2(strips), block);
    const dash = G.inter2(G.union2(dashes), block);
    terrain = G.diff3(terrain, G.slab(dash, zRoad - 0.4, zRoad + 0.6));
    if (sr !== plateauSlot) {
      road = G.inter3(terrain, G.slab(strip, zRoad - 0.6, zRoad + 0.2));
      terrain = G.diff3(terrain, road);
      road = G.clean3(G.tidy3(road), 0.02);
      if (road.isEmpty()) road = null;
    }
  }

  // Wiese oben, Fels unten: eine waagerechte Farbgrenze bei zB
  let meadow = null;
  terrain = G.clean3(G.tidy3(terrain), 0.05);
  if (zB != null) {
    const low = G.slab(G.rect2(L + 2, D + 2, L / 2, D / 2), -0.2, zB);
    meadow = G.diff3(terrain, low);
    terrain = G.inter3(terrain, low);
  }
  // Bäume: Farbe der Wiese (sonst des Tals), nie unter der Farbgrenze
  if (trees.length) {
    let tm = treeSolids(trees);
    tm = G.diff3(tm, cut);
    if (zB != null) { tm = G.diff3(tm, G.slab(G.rect2(L + 2, D + 2, L / 2, D / 2), -0.2, zB)); meadow = G.union3([meadow, tm]); }
    else terrain = G.union3([terrain, tm]);
  }
  terrain = G.clean3(G.tidy3(terrain), 0.05);
  if (meadow) meadow = G.clean3(G.tidy3(meadow), 0.05);
  if (water) water = G.clean3(G.tidy3(water), 0.02);

  // ---- Brücke: Teile für die Vorschau (eingebaut) und für den Druck (liegend)
  progress('Teile', 0.6);
  const sb = p.slots.bridge;
  const assembled = [];
  const printItems = [];
  if (B.mode === 'massiv') {
    const pm = massivBody(B, W);
    assembled.push({ key: 'bridge', name: 'Brücke', slot: sb, mesh: toBlock3(placeBody(pm, W, yc - W / 2), F) });
    printItems.push({ key: 'bridge', name: 'Brücke (liegend)', count: 1, mesh: pm });
  } else {
    const K = B.kit;
    const t = K.t;
    assembled.push({ key: 'elevA', name: 'Ansicht vorne', slot: sb, mesh: toBlock3(placeXZ(B.elev, t, yc - W / 2), F) });
    assembled.push({ key: 'elevB', name: 'Ansicht hinten', slot: sb, mesh: toBlock3(placeXZ(B.elev, t, yc + W / 2 - t), F) });
    const pe = G.slab(B.elev, 0, t);
    printItems.push({ key: 'elev', name: 'Ansicht', count: 2, mesh: pe });
    // Fahrbahnplatte mit Zapfen
    const Wi = W - 2 * t - 2 * K.cl;
    const tabL = K.cl + t;
    const deckC = [boxC(B.x0 + 0.3, -Wi / 2, B.x1 - 0.3, Wi / 2)];
    for (const x of B.tabs) {
      deckC.push(boxC(x - K.tabW / 2, Wi / 2 - 0.5, x + K.tabW / 2, Wi / 2 + tabL));
      deckC.push(boxC(x - K.tabW / 2, -Wi / 2 - tabL, x + K.tabW / 2, -Wi / 2 + 0.5));
    }
    const deckCS = G.poly2(deckC, 'NonZero');
    const zd1 = V.zTop - K.lip - K.cl, zd0 = zd1 - K.td;
    assembled.push({ key: 'deck', name: 'Fahrbahnplatte', slot: sb, mesh: toBlock3(G.translate3(G.slab(deckCS, zd0, zd1), 0, yc, 0), F) });
    printItems.push({ key: 'deck', name: 'Fahrbahnplatte', count: 1, mesh: G.slab(deckCS, 0, K.td) });
    // Querriegel
    if (B.beams.length) {
      const qp = [boxC(-Wi / 2, -K.qBody / 2, Wi / 2, K.qBody / 2), boxC(-Wi / 2 - tabL, -K.qTab / 2, -Wi / 2 + 0.5, K.qTab / 2), boxC(Wi / 2 - 0.5, -K.qTab / 2, Wi / 2 + tabL, K.qTab / 2)];
      const qCS = G.poly2(qp, 'NonZero');
      printItems.push({ key: 'beam', name: 'Querriegel', count: B.beams.length, mesh: G.slab(qCS, 0, K.qT) });
      const qA = G.rotate2(qCS, 90); // Länge quer zur Brücke
      const parts = B.beams.map((bm) => G.translate3(G.slab(qA, bm.z - K.qT / 2, bm.z + K.qT / 2), bm.x, yc, 0));
      assembled.push({ key: 'beams', name: 'Querriegel', slot: sb, mesh: toBlock3(G.compose3(parts), F) });
    }
  }

  // ---- Platte 1: Tal
  progress('Platten', 0.75);
  const valleyParts = [{ key: 'valley', name: zB != null ? 'Tal (Fels)' : 'Tal', slot: sv, mesh: terrain }];
  if (meadow && !meadow.isEmpty()) valleyParts.push({ key: 'meadow', name: trees.length ? 'Wiese und Bäume' : 'Wiese', slot: sm, mesh: meadow });
  if (water && !water.isEmpty()) valleyParts.push({ key: 'water', name: 'Wasser', slot: sw, mesh: water });
  if (road) valleyParts.push({ key: 'road', name: 'Straße', slot: sr, mesh: road });
  for (const vp of valleyParts) vp.arrays = G.meshArrays(vp.mesh);
  const zMax = Math.max(V.zTop + 2, ...valleyParts.map((vp) => G.bbox3(vp.mesh)[5])) + 0.2;
  const rangeOf = (vp) => {
    if (vp.key === 'water') return [V.zBed, V.zw];
    if (vp.key === 'road') return [zRoad - 0.6, zRoad];
    if (vp.key === 'meadow') return [zB, zMax];
    return [0, zB != null ? zB : zMax];
  };
  const ranges = valleyParts.map((vp) => ({ slot: vp.slot, ranges: [rangeOf(vp)] }));
  const layers = layerFilaments(ranges);
  const colors = p.filaments.map((f) => f.color);
  const flush = flushMatrix(colors);
  const sw1 = swapEstimate(layers, flush, colors.length);
  const multi = new Set(valleyParts.map((x) => x.slot)).size > 1;
  const tower = multi ? towerEstimate(sw1.perLayer) : null;
  let pos = placeValley(L, D, tower);
  let primeTower = multi;
  if (!pos && tower) {
    warnings.push('Kein Platz für den Reinigungsturm neben dem Tal – Tal kleiner wählen oder Wasser in Talfarbe drucken.');
    primeTower = false;
    pos = placeValley(L, D, null);
  }
  if (!pos) {
    warnings.push(`Das Tal (${L} × ${D} mm) passt nicht auf die Platte des P1S.`);
    pos = { obj: [(BED - L) / 2, (BED - D) / 2, (BED + L) / 2, (BED + D) / 2], tower: null };
  }

  // ---- Platte 2 (und weitere): Brückenteile
  for (const it of printItems) {
    it.arrays = G.meshArrays(it.mesh);
    const bb = bbox2D(it.arrays);
    it.w = bb[3] - bb[0]; it.h = bb[4] - bb[1]; it.z = bb[5] - bb[2]; it.bb = bb;
  }
  const expanded = [];
  for (const it of printItems) for (let k = 0; k < it.count; k++) expanded.push({ ...it, name: it.count > 1 ? `${it.name} ${k + 1}` : it.name });
  const bridgePlates = packParts(expanded, warnings);
  const bridgeLayers = Math.ceil(Math.max(...printItems.map((it) => it.z)) / 0.2 - 1e-6);

  for (const a of assembled) a.arrays = G.meshArrays(a.mesh);

  // ---- Passprobe im Rechner: Schnittvolumen zwischen den Teilen (soll 0 sein)
  progress('Passprobe', 0.85);
  const fit = {};
  const vInter = (a, b) => (a.isEmpty() || b.isEmpty() ? 0 : G.vol3(G.inter3(a, b)));
  const bridgeAll = G.union3(assembled.map((a) => a.mesh));
  fit.valley = valleyParts.reduce((acc, vp) => acc + vInter(vp.mesh, bridgeAll), 0);
  if (B.mode === 'bausatz') {
    const elevs = G.union3(assembled.filter((a) => a.key.startsWith('elev')).map((a) => a.mesh));
    const deck = assembled.find((a) => a.key === 'deck');
    const beams = assembled.find((a) => a.key === 'beams');
    fit.deck = deck ? vInter(deck.mesh, elevs) : 0;
    fit.beams = beams ? vInter(beams.mesh, elevs) : 0;
  }
  const fitIssues = [];
  if (fit.valley > 0.5) fitIssues.push(`Brücke und Tal überschneiden sich (${fit.valley.toFixed(2)} mm³)`);
  if (fit.deck > 0.5) fitIssues.push(`Fahrbahnplatte und Ansichten überschneiden sich (${fit.deck.toFixed(2)} mm³)`);
  if (fit.beams > 0.5) fitIssues.push(`Querriegel und Ansichten überschneiden sich (${fit.beams.toFixed(2)} mm³)`);
  // zu dünne Stellen in der Ansicht (unter der Mindeststärke)
  const thin = G.thinArea(B.elev, Math.max(0.5, q.member * 0.8));

  // ---- Kennwerte
  const span = B.span;
  const vol = (list) => list.reduce((s, x) => s + G.vol3(x.mesh) * (x.count || 1), 0);
  const meta = {
    version: VERSION, type: br.type, typeLabel: TYPES[br.type].label, mode: B.mode,
    span, surface: B.surface || null,
    env: { roadWanted: env.road, road: !!(hasRoadL || hasRoadR), roadOwn: !!road, zRoad, meadow: zB != null, zB, trees: trees.length, front: ft ? Math.round(ft.cap * 10) / 10 : 0 },
    bridgeLength: B.x1 - B.x0, x0: B.x0, x1: B.x1, xL: E.xL, xR: E.xR, gap: E.xR - E.xL,
    valley: { length: L, depth: D, height: V.zTop, floor: V.zFloor, water: V.zw },
    info: B.info, charge, rotate: F.deg, hMax: F.hMax, beams: B.beams ? B.beams.length : 0, tabs: B.tabs ? B.tabs.length : 0,
    parts: printItems.map((it) => ({ name: it.name, count: it.count, size: [it.w, it.h, it.z].map((s) => Math.round(s * 10) / 10) })),
    volValley: vol(valleyParts), volBridge: vol(printItems), seconds: 0, fit, thin,
  };
  meta.seconds = (Date.now() - t0) / 1000;
  // Zwischenergebnisse im WASM-Speicher freigeben, nur die Teile behalten
  G.freeAll([...valleyParts, ...printItems, ...assembled].map((x) => x.mesh));
  progress('Fertig', 1);
  return {
    params: p, meta, warnings, fitIssues,
    valleyParts, assembled, printItems, bridgePlates, bridgeLayers,
    layers: layers.length, swaps: sw1, primeTower, tower, towerPos: primeTower ? pos.tower : null,
    place: { x: (pos.obj[0] + pos.obj[2]) / 2, y: (pos.obj[1] + pos.obj[3]) / 2 },
  };
}

export { shifted, bbox2D };
