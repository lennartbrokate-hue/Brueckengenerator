// bridges.js – die Brücke als Ansicht (2D, Ebene X–Z) je Brückentyp.
// massiv: Die Ansicht wird über die ganze Brückenbreite zum Körper und liegend gedruckt
//   (Ansicht auf dem Druckbett) – Bögen und Öffnungen haben so keine Überhänge.
// bausatz: zwei gleiche Ansichten (Plattendicke), dazwischen Fahrbahnplatte und Querriegel,
//   verbunden über Zapfen in Schlitzen. Alle Teile liegen flach auf dem Druckbett.
import * as G from './lib/geo.js';
import { TYPES, BEARING } from './params.js';
import { rng } from './terrain.js';

const r02 = (v) => Math.round(v / 0.2) * 0.2;

// ---------------------------------------------------------------------------
// Konturen (alle gegen den Uhrzeigersinn, damit 'NonZero' sie vereinigt)
// ---------------------------------------------------------------------------
export const boxC = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export function segC(a, b, w) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  const nx = (-dz / l) * (w / 2), nz = (dx / l) * (w / 2);
  return [[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]];
}

export function discC(p, r, n = 20) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = (2 * Math.PI * k) / n;
    out.push([p[0] + r * Math.cos(a), p[1] + r * Math.sin(a)]);
  }
  return out;
}

/** Linienzug mit Breite w: Vierecke je Abschnitt, Kreise an den Knicken. */
export function strokeC(pts, w, out = []) {
  for (let k = 0; k + 1 < pts.length; k++) out.push(segC(pts[k], pts[k + 1], w));
  for (let k = 1; k + 1 < pts.length; k++) out.push(discC(pts[k], w / 2, 12));
  return out;
}

const area = (C) => {
  let a = 0;
  for (let i = 0, n = C.length; i < n; i++) a += C[i][0] * C[(i + 1) % n][1] - C[(i + 1) % n][0] * C[i][1];
  return a / 2;
};
const ccw = (C) => (area(C) < 0 ? C.slice().reverse() : C);
const region = (contours) => G.poly2(contours.map(ccw), 'NonZero');

/** Parabel durch (xa, za) und (xb, zb) mit Scheitel f über der Sehnenmitte, n Abschnitte, t-Bereich [t0, t1]. */
function parabola(xa, xb, za, f, n = 80, t0 = 0, t1 = 1) {
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n;
    pts.push([xa + (xb - xa) * t, za + 4 * f * t * (1 - t)]);
  }
  return pts;
}

/** Punkte entlang einer Kurve um d (senkrecht zur Kurve) verschieben; d > 0 nach oben/links. */
function offsetCurve(pts, d) {
  return pts.map((p, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [p[0] - (dz / l) * d, p[1] + (dx / l) * d];
  });
}

/** Fläche unter einer Kurve bis zmin (Kurve von links nach rechts). */
function belowC(curve, zmin) {
  return [[curve[0][0], zmin], [curve[curve.length - 1][0], zmin], ...curve.slice().reverse()];
}

// ---------------------------------------------------------------------------
// Hauptfunktion
// ---------------------------------------------------------------------------
/**
 * p: normalisierte Einstellungen, E: Hüllkurve des Geländes unter der Brücke (terrain.envelope),
 * V: Tal (terrain.makeValley). Rückgabe: { mode, elev, x0, x1, … }.
 */
export function buildBridge(p, V, E) {
  const b = p.bridge, q = p.print;
  const type = b.type, mode = TYPES[type].mode;
  const zTop = V.zTop;
  const warnings = [];
  const info = {};
  const xL = E.xL, xR = E.xR, gap = xR - xL;
  const zmin = E.zMin - 20;
  const L = V.L;
  // Bereich entlang der Brückenachse, in dem die Brücke liegen darf (auch bei gedrehtem Tal)
  const uMin = V.F.uMin, uMax = V.F.uMax;
  const ctx = { p, V, E, zTop, xL, xR, gap, zmin, L, uMin, uMax, warnings, info };
  if (gap < 10) warnings.push('Das Tal ist an der Brücke sehr schmal.');
  const res = mode === 'massiv' ? MASSIV[type](ctx) : bausatz(type, ctx);
  if (mode === 'massiv') surface(ctx, res);
  res.mode = mode;
  res.type = type;
  res.warnings = warnings;
  res.info = info;
  res.zTop = zTop;
  // Überstand über das Modell begrenzen
  if (res.x0 < uMin - 0.01 || res.x1 > uMax + 0.01) warnings.push('Die Brücke reicht über den Rand des Modells – Modell größer oder Tal schmaler wählen.');
  else if (xL - res.x0 < BEARING - 0.5 || res.x1 - xR < BEARING - 0.5) warnings.push('Die Auflager auf den Hochflächen sind kürzer als 10 mm – Modell größer oder Tal schmaler wählen.');
  return res;
}

// ---------------------------------------------------------------------------
// Massive Brücken: Wand vom Gelände bis zur Fahrbahn, minus Öffnungen
// ---------------------------------------------------------------------------
function wallC(ctx, x0, x1, hd) {
  const { E, zTop } = ctx;
  const pts = [];
  const zb = zTop - hd;
  for (let x = x0; x < x1; x += 0.5) pts.push([x, Math.min(E.at(x), zb)]);
  pts.push([x1, Math.min(E.at(x1), zb)]);
  return [...pts, [x1, zTop], [x0, zTop]];
}

function finishMassiv(ctx, x0, x1, hd, openings) {
  const wall = region([wallC(ctx, x0, x1, hd)]);
  const open = openings.length ? region(openings) : null;
  let elev = open ? G.diff2(wall, open) : wall;
  elev = G.opened(elev, 0.6); // Stege unter 0,6 mm entfallen
  elev = G.clean2(elev, 0.5);
  return elev;
}

function ends(ctx) {
  return [Math.max(ctx.uMin, ctx.xL - BEARING), Math.min(ctx.uMax, ctx.xR + BEARING)];
}

const MASSIV = {
  balken(ctx) {
    const { p, E, zTop, xL, xR, gap, zmin, info } = ctx;
    const o = p.bridge.balken;
    const [x0, x1] = ends(ctx);
    const n = Math.max(1, Math.ceil(gap / o.maxField));
    const field = gap / n;
    const hg = r02(Math.min(10, Math.max(3, field / 14)));
    const zg = zTop - hg;
    const pw = Math.max(o.pier, p.print.member * 2);
    const tp = 0.035; // Anzug der Pfeiler
    const hv = o.haunch ? Math.min(4, field / 7, hg) : 0;
    const piers = [];
    for (let k = 1; k < n; k++) piers.push(xL + k * field);
    const bounds = [xL + 0.5, ...piers, xR - 0.5];
    const openings = [];
    for (let k = 0; k + 1 < bounds.length; k++) {
      const a = bounds[k] + (k === 0 ? 0 : pw / 2), bb = bounds[k + 1] - (k + 1 === bounds.length - 1 ? 0 : pw / 2);
      if (bb - a < 2) continue;
      const ta = k === 0 ? 0 : tp, tb = k + 1 === bounds.length - 1 ? 0 : tp;
      const h = zg - zmin;
      openings.push([[a + ta * h, zmin], [bb - tb * h, zmin], [bb, zg - hv], [bb - hv, zg], [a + hv, zg], [a, zg - hv]]);
    }
    Object.assign(info, { fields: n, field, girder: hg, piers: piers.length });
    return { elev: finishMassiv(ctx, x0, x1, hg, openings), x0, x1, deckH: hg, span: gap, field };
  },

  viadukt(ctx) {
    const { p, E, zTop, xL, xR, gap, zmin, info, warnings } = ctx;
    const o = p.bridge.viadukt;
    const [x0, x1] = ends(ctx);
    const n = Math.max(1, Math.ceil(gap / o.maxArch));
    const fl = gap / n;
    const pw = Math.max(3, fl * 0.2, p.print.member * 2);
    const r = (fl - pw) / 2;
    const ct = Math.max(2.4, r * 0.28); // Scheitelstärke
    const hd = 2.4; // Fahrbahnplatte
    const zs0 = zTop - hd - ct - r;
    const H = zs0 - E.zMin;
    let nt = o.tiers === 'auto' ? Math.round(H / (1.9 * fl)) : +o.tiers;
    nt = Math.max(1, Math.min(3, nt));
    while (nt > 1 && H / nt < r + ct + 3) nt--;
    if (o.tiers !== 'auto' && nt < +o.tiers) warnings.push(`Für ${o.tiers} Etagen ist das Tal zu flach – ${nt} gebaut.`);
    const dz = H / nt;
    const openings = [], rings = [];
    for (let i = 0; i < nt; i++) {
      const zs = zs0 - i * dz;
      const bottom = i < nt - 1 ? zs0 - (i + 1) * dz + r + ct : zmin;
      for (let k = 0; k < n; k++) {
        const m = xL + (k + 0.5) * fl;
        const arc = [];
        for (let s = 0; s <= 32; s++) {
          const a = Math.PI * (1 - s / 32);
          arc.push([m + r * Math.cos(a), zs + r * Math.sin(a)]);
        }
        // Öffnung: unten links → unten rechts → Bogen von rechts über den Scheitel nach links
        openings.push([[m - r, bottom], [m + r, bottom], ...arc.slice().reverse()]);
        rings.push({ kind: 'arc', m, zs, r, t: ct });
      }
    }
    Object.assign(info, { arches: n, archSpan: fl - pw, tiers: nt, field: fl });
    return { elev: finishMassiv(ctx, x0, x1, hd + ct, openings), x0, x1, deckH: hd, span: gap, field: fl, rings, band: hd };
  },

  bogen(ctx) {
    const { p, E, zTop, zmin, info, warnings, xL, xR } = ctx;
    const o = p.bridge.bogen;
    const [x0, x1] = ends(ctx);
    const hd = 3.6;
    const zDeckB = zTop - hd;
    const width0 = (() => { const [a, b] = E.sides(zDeckB); return b - a; })();
    const da = Math.min(6, Math.max(2.8, width0 / 32));
    const zc = zDeckB - da / 2; // Scheitel: Bogenrücken berührt die Fahrbahn
    const ratio = 1 / o.rise;
    // Pfeil f so wählen, dass f = Spannweite / rise auf der Höhe der Kämpfer (zc − f)
    let lo = 0.5, hi = Math.max(1, zc - E.zMin - 0.4);
    const g = (f) => { const [a, b] = E.sides(zc - f); return f - ratio * (b - a); };
    let f;
    if (g(hi) < 0) {
      f = hi;
      warnings.push('Das Tal ist für diesen Bogen zu flach – der Bogen steht auf dem Talgrund und ist flacher als gewählt.');
    } else {
      for (let it = 0; it < 50; it++) { const m = (lo + hi) / 2; if (g(m) > 0) hi = m; else lo = m; }
      f = (lo + hi) / 2;
    }
    const zk = zc - f;
    const [xa, xb] = E.sides(zk);
    const span = xb - xa;
    // Bogenachse etwas über die Kämpfer hinaus verlängern, damit der Bogen im Hang steckt
    const ext = 0.06;
    const axis = parabola(xa, xb, zk, f, 90, -ext, 1 + ext);
    const extr = offsetCurve(axis, da / 2), intr = offsetCurve(axis, -da / 2);
    const openings = [belowC(intr, zmin)];
    const belowExt = region([belowC(extr, zmin)]);
    const cw = Math.max(2.4, p.print.member * 2);
    const xm = (xa + xb) / 2;
    const cols = [];
    for (let k = -60; k <= 60; k++) {
      const x = xm + (k + 0.5) * o.spacing;
      if (x > xL - 1 && x < xR + 1) cols.push(x);
    }
    const boxes = [];
    for (let k = 0; k + 1 < cols.length; k++) {
      const a = cols[k] + cw / 2, bb = cols[k + 1] - cw / 2;
      if (bb - a < 1.5) continue;
      boxes.push(boxC(Math.max(a, xL + 0.3), zmin, Math.min(bb, xR - 0.3), zDeckB));
    }
    if (boxes.length) {
      const sp = G.diff2(region(boxes), belowExt);
      for (const c of sp.toPolygons()) if (Math.abs(area(c)) > 0.6) openings.push(c);
    }
    Object.assign(info, { archSpan: span, rise: f, ratio: span / f, columns: cols.length, arch: da });
    return { elev: finishMassiv(ctx, x0, x1, hd, openings), x0, x1, deckH: hd, span: Math.max(span, xR - xL), field: span, rings: [{ kind: 'curve', axis, da }], band: hd };
  },
};

// ---------------------------------------------------------------------------
// Oberfläche massiver Brücken (seit 1.2): Naturstein mit Fugen oder Beton mit runden Kanten
// ---------------------------------------------------------------------------
/** Stein oder Beton je Typ: Viadukt immer Stein, Balken immer Beton, Bogen wählbar. */
export function surfaceOf(p) {
  const t = p.bridge.type;
  if (t === 'viadukt') return 'stein';
  if (t === 'bogen') return p.bridge.bogen.surface;
  return TYPES[t].mode === 'massiv' ? 'beton' : null;
}

export const JOINT = { top: 0.6, bed: 0.8, depth: 0.6 }; // Fugenbreite oben / am Druckbett, Tiefe
const COURSE = 2.8; // Höhe einer Quaderschicht

function surface(ctx, res) {
  const kind = surfaceOf(ctx.p);
  res.surface = kind;
  if (kind === 'beton') {
    // Kanten der Ansicht runden (in der Druckebene); die Längskanten rundet model.js Schicht für Schicht
    const r = ctx.p.bridge.type === 'balken' ? 1.0 : 0.6;
    const o = G.opened(res.elev, 2 * r, 16);
    res.elev = G.clean2(G.closed(o, 2 * r, 16), 0.5);
    res.roundR = ctx.p.bridge.type === 'balken' ? 1.0 : 0.8;
  } else if (kind === 'stein') {
    const seed = ctx.p.valley.seed;
    res.joints = { top: stoneJoints(res, JOINT.top, seed), bed: stoneJoints(res, JOINT.bed, seed), depth: JOINT.depth };
  }
}

/**
 * Fugenbild auf der Ansicht: Keilsteine strahlenförmig in den Bogenringen, Quader in
 * versetzten Schichten (Länge zufällig 3,8–8 mm), darüber das Gesimsband der Fahrbahn mit
 * langen Abdecksteinen. w = Fugenbreite. Ergebnis: Fläche der Fugen (in der Ansicht).
 */
function stoneJoints(res, w, seed) {
  const E = res.elev;
  const R = rng(seed * 31 + 17);
  const [xA, zA, xB, zT] = G.bounds2(E);
  const ringC = [], vous = [];
  for (const g of res.rings || []) {
    if (g.kind === 'arc') {
      const out = [], inn = [];
      const ro = g.r + g.t;
      for (let k = 0; k <= 40; k++) {
        const a = (Math.PI * k) / 40;
        out.push([g.m + ro * Math.cos(a), g.zs + ro * Math.sin(a)]);
        inn.push([g.m + g.r * Math.cos(a), g.zs + g.r * Math.sin(a)]);
      }
      ringC.push([...out, ...inn.reverse()]);
      let n = Math.max(5, Math.round((Math.PI * (g.r + g.t / 2)) / 2.8));
      if (n % 2 === 0) n++; // ungerade: Schlussstein genau im Scheitel
      for (let j = 1; j < n; j++) {
        const a = (Math.PI * j) / n;
        vous.push(segC([g.m + (g.r - 1) * Math.cos(a), g.zs + (g.r - 1) * Math.sin(a)], [g.m + (ro + 0.2) * Math.cos(a), g.zs + (ro + 0.2) * Math.sin(a)], w));
      }
      strokeC(out, w, vous); // Rücken des Bogenrings
    } else if (g.kind === 'curve') {
      const ext = offsetCurve(g.axis, g.da / 2), int = offsetCurve(g.axis, -g.da / 2);
      ringC.push([...ext, ...int.slice().reverse()]);
      strokeC(ext, w, vous);
      strokeC(int, w, vous);
      let acc = 0;
      for (let k = 1; k < g.axis.length - 1; k++) {
        const a = g.axis[k - 1], b = g.axis[k], c = g.axis[k + 1];
        acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (acc < 2.8) continue;
        acc = 0;
        const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l, nz = dx / l, h = g.da / 2 + 0.3;
        vous.push(segC([b[0] - nx * h, b[1] - nz * h], [b[0] + nx * h, b[1] + nz * h], w));
      }
    }
  }
  const rings = ringC.length ? G.offset2(region(ringC), 0.3, 'Round', 12) : null;
  // Quader: waagerechte Lagerfugen und versetzte Stoßfugen, von der Fahrbahn abwärts
  const segs = [];
  const zBand = zT - (res.band || 2.4);
  for (let z = zBand; z > zA - COURSE; z -= COURSE) {
    segs.push(segC([xA - 1, z], [xB + 1, z], w));
    let x = xA - R() * 6;
    while (x < xB) {
      x += 3.8 + R() * 4.2;
      segs.push(segC([x, z - COURSE - 0.05], [x, z + 0.05], w));
    }
  }
  // Gesims: lange Abdecksteine über der obersten Lagerfuge
  for (let x = xA + 2 + R() * 6; x < xB; x += 8 + R() * 4) segs.push(segC([x, zBand], [x, zT + 1], w));
  let J = region(segs);
  if (rings) {
    J = G.diff2(J, rings);
    J = G.union2([J, G.inter2(region(vous), rings)]);
  }
  J = G.inter2(J, E);
  // Stege zwischen Fuge und Außenkante, die dünner als 0,5 mm wären, gehören zur Fuge
  // (nur echte Stege: Rechenreste unter 0,03 mm entlang der Umrisse bleiben weg)
  const rest = G.diff2(E, J);
  const thin = G.opened(G.diff2(rest, G.opened(rest, 0.5, 8, 'Miter')), 0.03, 4, 'Miter');
  return G.clean2(G.union2([J, thin]), 0.05);
}

// ---------------------------------------------------------------------------
// Bausätze: zwei Ansichten mit Fahrbahnträger, Zapfen-Schlitzen und Knotenblechen
// ---------------------------------------------------------------------------
export function kitDims(p) {
  const q = p.print;
  const cl = q.fit;
  const lip = 1.0, wallB = 1.2;
  const slotH = q.deck + 2 * cl;
  const hg = lip + slotH + wallB;
  return {
    t: q.plate, td: q.deck, cl, lip, wallB, slotH, hg,
    mw: Math.max(2.4, q.member + 1.2), // Hauptstäbe (Gurte, Bogen, Pylone)
    sw: q.member, // Seile, Hänger, Streben
    tabW: 6, // Zapfen der Fahrbahnplatte (Länge in X)
    qBody: 4, qTab: 2.4, qT: 2.0, // Querriegel: Breite, Zapfenbreite, Dicke
  };
}

function bausatz(type, ctx) {
  const { p, zTop } = ctx;
  const K = kitDims(p);
  const members = [], pads = [], slots = [];
  const beams = [];
  const R = KIT[type](ctx, K, members, beams);
  const { x0, x1 } = R;
  // Fahrbahnträger über die ganze Länge
  members.push(boxC(x0, zTop - K.hg, x1, zTop));
  // Zapfen-Schlitze für die Fahrbahnplatte
  const len = x1 - x0 - 12;
  const nTab = Math.max(2, Math.round(len / 26) + 1);
  const tabs = [];
  for (let k = 0; k < nTab; k++) tabs.push(x0 + 6 + (len * k) / (nTab - 1));
  for (const x of tabs) slots.push(boxC(x - K.tabW / 2 - K.cl, zTop - K.lip - K.slotH, x + K.tabW / 2 + K.cl, zTop - K.lip));
  // Querriegel: Schlitz mit Knotenblech drumherum
  for (const bm of beams) {
    const hw = K.qTab / 2 + K.cl, hh = K.qT / 2 + K.cl;
    slots.push(boxC(bm.x - hw, bm.z - hh, bm.x + hw, bm.z + hh));
    pads.push(boxC(bm.x - hw - 1.2, bm.z - hh - 1.2, bm.x + hw + 1.2, bm.z + hh + 1.2));
  }
  let elev = G.diff2(region([...members, ...pads]), region(slots));
  elev = G.clean2(elev, 0.5);
  return { ...R, elev, deckH: K.hg, kit: K, tabs, beams };
}

const KIT = {
  fachwerk(ctx, K, M, beams) {
    const { p, zTop, info } = ctx;
    const o = p.bridge.fachwerk;
    const [x0, x1] = ends(ctx);
    const Lt = x1 - x0;
    const H = Math.max(8, Math.min(70, Lt / o.depth));
    const zb = zTop - K.hg / 2, zt = zb + H;
    const pan = o.pattern === 'warren' ? H * 1.15 : H * 0.95;
    let n = Math.max(4, Math.round(Lt / pan));
    if (n % 2) n++;
    const dx = Lt / n;
    const bx = (i) => x0 + i * dx;
    const top = [];
    if (o.pattern === 'warren') {
      for (let i = 0; i < n; i++) {
        const t = [x0 + (i + 0.5) * dx, zt];
        top.push(t);
        M.push(segC([bx(i), zb], t, i === 0 ? K.mw : K.sw + 0.4));
        M.push(segC(t, [bx(i + 1), zb], i === n - 1 ? K.mw : K.sw + 0.4));
      }
    } else {
      for (let i = 1; i < n; i++) top.push([bx(i), zt]);
      M.push(segC([bx(0) + 1, zb], top[0], K.mw));
      M.push(segC([bx(n) - 1, zb], top[top.length - 1], K.mw));
      for (let i = 1; i < n; i++) M.push(segC([bx(i), zb], [bx(i), zt], K.sw + 0.2));
      for (let i = 1; i < n - 1; i++) {
        const leftHalf = i < n / 2;
        // Pratt: Diagonalen fallen zur Mitte hin, Howe: sie steigen zur Mitte hin
        if (o.pattern === 'pratt') {
          if (leftHalf) M.push(segC([bx(i), zt], [bx(i + 1), zb], K.sw + 0.4));
          else M.push(segC([bx(i + 1), zt], [bx(i), zb], K.sw + 0.4));
        } else if (leftHalf) M.push(segC([bx(i), zb], [bx(i + 1), zt], K.sw + 0.4));
        else M.push(segC([bx(i + 1), zb], [bx(i), zt], K.sw + 0.4));
      }
    }
    M.push(...strokeC(top, K.mw));
    for (const t of top) M.push(discC(t, K.mw / 2 + 0.3, 14));
    // Querriegel an jedem zweiten oberen Knoten, außen beginnend
    for (let k = 0; k < top.length; k += 2) beams.push({ x: top[k][0], z: zt });
    if ((top.length - 1) % 2) beams.push({ x: top[top.length - 1][0], z: zt });
    Object.assign(info, { panels: n, trussDepth: H, field: Lt });
    return { x0, x1, span: Lt, field: Lt };
  },

  stabbogen(ctx, K, M, beams) {
    const { p, zTop, info } = ctx;
    const o = p.bridge.stabbogen;
    const [x0, x1] = ends(ctx);
    const xa = x0 + 3, xb = x1 - 3;
    const span = xb - xa, f = span / o.rise;
    const zb = zTop - K.hg / 2;
    const axis = parabola(xa, xb, zb, f, 90);
    M.push(...strokeC(axis, K.mw + 0.4));
    // Endquerträger (Bogenfüße)
    M.push(boxC(x0, zTop - K.hg, xa + 3, zTop + 3));
    M.push(boxC(xb - 3, zTop - K.hg, x1, zTop + 3));
    const archZ = (x) => zb + (4 * f * (x - xa) * (xb - x)) / (span * span);
    const xm = (xa + xb) / 2;
    let nh = 0;
    for (let k = -80; k <= 80; k++) {
      const x = xm + k * o.spacing;
      if (x < xa + 4 || x > xb - 4) continue;
      const z = archZ(x);
      if (z - zTop < 3) continue;
      M.push(segC([x, zTop - 0.3], [x, z], K.sw));
      nh++;
    }
    // Querriegel im oberen Bogenbereich
    const zq = zTop + 0.62 * (zb + f - zTop);
    const half = Math.sqrt(Math.max(0, 1 - (zq - zb) / f)) * (span / 2);
    const nb = Math.max(2, Math.min(5, Math.round((2 * half) / 24) + 1));
    for (let k = 0; k < nb; k++) {
      const x = xm - half + (2 * half * k) / (nb - 1);
      beams.push({ x, z: archZ(x) });
    }
    Object.assign(info, { archSpan: span, rise: f, ratio: span / f, hangers: nh, field: span });
    return { x0, x1, span, field: span };
  },

  haenge(ctx, K, M, beams) {
    const { p, zTop, xL, xR, uMin, uMax, info, warnings } = ctx;
    const o = p.bridge.haenge;
    const tw = Math.max(5, K.qTab + 2 * K.cl + 2.4);
    const xT1 = xL - tw / 2 - 1.5, xT2 = xR + tw / 2 + 1.5;
    const Lm = xT2 - xT1, f = Lm / o.sag;
    const zLow = zTop + 2.5, zSad = zLow + f, zTw = zSad + 2.6;
    const avail = Math.min(xT1 - 7 - uMin, uMax - 7 - xT2);
    let Lb = Lm * o.side;
    if (Lb > avail) {
      if (avail < 0.6 * Lb) warnings.push(`Die Seitenfelder sind auf ${Math.round(Math.max(2, avail))} mm gekürzt – für längere Seitenfelder das Modell breiter oder das Tal schmaler wählen.`);
      Lb = Math.max(2, avail);
    }
    const x0 = xT1 - Lb - 7, x1 = xT2 + Lb + 7;
    // Ankerblöcke
    M.push(boxC(x0, zTop - K.hg, x0 + 7, zTop + 4));
    M.push(boxC(x1 - 7, zTop - K.hg, x1, zTop + 4));
    // Pylone
    for (const xT of [xT1, xT2]) {
      M.push(boxC(xT - tw / 2, zTop - K.hg, xT + tw / 2, zTw));
      beams.push({ x: xT, z: zTw - 2.6 });
      if (zTw - zTop > 26) beams.push({ x: xT, z: zTop + (zTw - zTop) * 0.5 });
    }
    // Tragseil: Hauptfeld als Parabel, Rückhalteseile gerade zu den Ankerblöcken
    const cable = parabola(xT1, xT2, zSad, -f, 80);
    const csw = Math.max(1.6, K.sw + 0.4);
    M.push(...strokeC(cable, csw));
    M.push(segC([xT1, zSad], [x0 + 3.5, zTop + 2.5], csw));
    M.push(segC([xT2, zSad], [x1 - 3.5, zTop + 2.5], csw));
    const xm = (xT1 + xT2) / 2;
    const cz = (x) => zSad - (4 * f * (x - xT1) * (xT2 - x)) / (Lm * Lm);
    let nh = 0;
    for (let k = -80; k <= 80; k++) {
      const x = xm + (k + 0.5) * o.spacing;
      if (x < xT1 + tw / 2 + 2 || x > xT2 - tw / 2 - 2) continue;
      M.push(segC([x, zTop - 0.3], [x, cz(x) + 0.3], K.sw));
      nh++;
    }
    Object.assign(info, { mainSpan: Lm, sag: f, ratio: Lm / f, towerH: zTw - zTop, hangers: nh, sideSpan: Lb, field: Lm });
    return { x0, x1, span: Lm, field: Lm };
  },

  schraegseil(ctx, K, M, beams) {
    const { p, zTop, xL, xR, uMin, uMax, info, warnings } = ctx;
    const o = p.bridge.schraegseil;
    const tw = Math.max(5, K.qTab + 2 * K.cl + 2.4);
    const xT1 = xL - tw / 2 - 1.5, xT2 = xR + tw / 2 + 1.5;
    const Lm = xT2 - xT1, Hp = Math.max(12, Lm * o.pylon);
    const zP = zTop + Hp;
    const avail = Math.min(xT1 - 5 - uMin, uMax - 5 - xT2);
    let Lb = Lm * o.side;
    if (Lb > avail) {
      if (avail < 0.6 * Lb) warnings.push(`Die Seitenfelder sind auf ${Math.round(Math.max(2, avail))} mm gekürzt – für längere Seitenfelder das Modell breiter oder das Tal schmaler wählen.`);
      Lb = Math.max(2, avail);
    }
    const x0 = xT1 - Lb - 5, x1 = xT2 + Lb + 5;
    M.push(boxC(x0, zTop - K.hg, x0 + 6, zTop + 2.5));
    M.push(boxC(x1 - 6, zTop - K.hg, x1, zTop + 2.5));
    const reach = Lm / 2 - 3;
    const k = Math.max(3, Math.round(reach / o.spacing));
    const anchorZ = (u) => {
      // u = 0 … 1: Abstand des Seils vom Pylon (bezogen auf das längste Seil)
      if (o.layout === 'harfe') return zTop + 3.5 + (Hp - 6) * u;
      if (o.layout === 'faecher') return zP - 2.6;
      return zP - 2.6 - Hp * 0.38 * (1 - u);
    };
    let ns = 0;
    for (const [xT, side] of [[xT1, 1], [xT2, -1]]) {
      M.push(boxC(xT - tw / 2, zTop - K.hg, xT + tw / 2, zP + (o.layout === 'faecher' ? 1.5 : 0.5)));
      for (let i = 1; i <= k; i++) {
        const u = i / k;
        const za = anchorZ(u);
        // Hauptfeld
        M.push(segC([xT + side * (tw / 2 + reach * u - 1), zTop - 0.3], [xT, za], K.sw));
        // Seitenfeld (gleiche Ankerhöhen, kürzere Wege)
        M.push(segC([xT - side * (tw / 2 + (Lb - 2) * u - 1), zTop - 0.3], [xT, za], K.sw));
        ns += 2;
      }
      beams.push({ x: xT, z: zP - (o.layout === 'faecher' ? 6 : 2.6) });
      if (Hp > 28) beams.push({ x: xT, z: zTop + Hp * 0.45 });
    }
    Object.assign(info, { mainSpan: Lm, pylonH: Hp, stays: ns, sideSpan: Lb, field: Lm });
    return { x0, x1, span: Lm, field: Lm };
  },
};
