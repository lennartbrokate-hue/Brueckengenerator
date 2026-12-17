// terrain.js – das Tal als Höhenraster und als geschlossener Körper.
// X = Brückenachse, Y = Talrichtung, Z = Höhe (mm). Das Raster beschreibt die Oberfläche
// z = h(x, y); damit hat das Gelände nie Überhänge und druckt ohne Stützen.
import * as G from './lib/geo.js';
import { ZU } from './lib/geo.js';
import { limits } from './params.js';

export const CELL = 0.5; // Rasterweite in mm (Detailgrad „hoch“; „mittel“ 0,7 mm)
export const cellFor = (detail) => (detail === 'mittel' ? 0.7 : CELL);

/** kleiner, schneller Zufallsgenerator mit Startwert (mulberry32) */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Wertrauschen auf einem Gitter mit weicher Interpolation, Ergebnis −1 … 1. */
function valueNoise(seed, cell) {
  const R = rng(seed);
  const N = 64;
  const tab = new Float32Array(N * N);
  for (let i = 0; i < tab.length; i++) tab[i] = R() * 2 - 1;
  const ox = R() * 37, oy = R() * 37;
  const at = (i, j) => tab[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const u = x / cell + ox, v = y / cell + oy;
    const i = Math.floor(u), j = Math.floor(v);
    const fu = s(u - i), fv = s(v - j);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
  };
}


/**
 * Lage von Tal und Brücke im Block. Örtliche Koordinaten: u entlang der Brücke, v entlang
 * des Tals; ohne Drehung ist u = x und v = y. Mit Drehung sind beide um die Blockmitte
 * gedreht – Tal und Brücke bleiben im rechten Winkel zueinander.
 */
export function makeFrame(p) {
  const L = p.valley.length, D = p.valley.depth;
  const lim = limits(p);
  const c = Math.cos(lim.th), s = Math.sin(lim.th);
  const cx = L / 2, cy = D / 2;
  const toBlock = (u, v) => [cx + (u - cx) * c - (v - cy) * s, cy + (u - cx) * s + (v - cy) * c];
  const toLocal = (x, y) => [cx + (x - cx) * c + (y - cy) * s, cy - (x - cx) * s + (y - cy) * c];
  // v-Bereich, den der Block in örtlichen Koordinaten überdeckt
  const corners = [[0, 0], [L, 0], [L, D], [0, D]].map(([x, y]) => toLocal(x, y));
  const vMin = Math.min(...corners.map((q) => q[1])), vMax = Math.max(...corners.map((q) => q[1]));
  const uMinB = Math.min(...corners.map((q) => q[0])), uMaxB = Math.max(...corners.map((q) => q[0]));
  return { L, D, cx, cy, th: lim.th, deg: lim.deg, c, s, toBlock, toLocal, hMax: lim.hMax, uMin: cx - lim.hMax, uMax: cx + lim.hMax, vMin, vMax, uMinB, uMaxB };
}

/** Querschnitt: Anteil der Taltiefe, der in der relativen Hangposition s (0 = Sohle, 1 = Kante) erreicht ist. */
function shape(form, s) {
  if (s <= 0) return 0;
  if (s >= 1) return 1;
  switch (form) {
    case 'u': return 1 - Math.sqrt(Math.max(0, 1 - s * s)); // Trogtal: flacher Grund, steile Wände
    case 'sohle': return Math.pow(s, 1.35);
    case 'schlucht': return Math.pow(s, 0.45); // steile Wände ab dem Grund
    default: return s; // V-Tal
  }
}

/**
 * Tal aufbauen. v = params.valley. Rückgabe: Raster Z (Oberfläche ohne Wasser), Kennwerte
 * und Hilfsfunktionen. Alle Höhen sind auf 0,2 mm (Schichthöhe) ausgelegt.
 */
export function makeValley(v, F, cell = CELL) {
  const L = v.length, D = v.depth, zTop = v.height;
  const T = v.valleyDepth;
  const zFloor = Math.round((zTop - T) / 0.2) * 0.2;
  const zw = zFloor - 0.4; // Wasserspiegel 0,4 mm unter dem Ufer (wie im Topografie-Generator)
  const zBed = zw - 0.6; // Flussbett: Wasserfarbe in den obersten 0,6 mm
  const half = v.topWidth / 2;
  const riverOn = v.river;
  let fHalf = v.form === 'sohle' ? v.floorWidth / 2 : v.form === 'u' ? 3 : v.form === 'schlucht' ? 1.2 : 1.5;
  if (riverOn) fHalf = Math.max(fHalf, v.riverWidth / 2 + 1.5);
  fHalf = Math.min(fHalf, half - 6);
  // Talgrund seitlich verschieben (Asymmetrie), die Kanten bleiben, wo sie sind
  const off = v.asym * Math.max(0, half - fHalf - 4) * 0.55;
  // Windung: Talmitte wandert in Y-Richtung, an der Brücke (Y-Mitte) ist sie genau in der Modellmitte
  const amp = v.meander * Math.min(0.12 * v.topWidth, Math.max(0, (L - v.topWidth) / 2 - 6));
  const lambda = Math.max(2.2 * D, 120);
  const xc = (y) => L / 2 + amp * Math.sin((2 * Math.PI * (y - D / 2)) / lambda);
  const n1 = valueNoise(v.seed * 7 + 1, 11);
  const n2 = valueNoise(v.seed * 7 + 2, 4.5);
  const n3 = valueNoise(v.seed * 7 + 3, 1.8);
  const rough = v.rough;

  const c = cell;
  const nx = Math.round(L / c) + 1, ny = Math.round(D / c) + 1;
  const g = { x0: 0, y0: 0, c, nx, ny };
  const Z = new Float32Array(nx * ny);
  const runL = half + off, runR = half - off;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      // örtliche Koordinaten: x = quer zum Tal (entlang der Brücke), y = entlang des Tals
      const [x, y] = F.toLocal(i * c, j * c);
      const cx = xc(y) + off; // Mitte des Talgrunds
      const d = x - cx;
      const run = d < 0 ? runL : runR;
      const a = Math.abs(d);
      const s = a <= fHalf ? 0 : (a - fHalf) / Math.max(1, run - fHalf);
      const sh = shape(v.form, s);
      let z = zFloor + T * sh;
      // Struktur: an den Hängen kräftig, auf den Hochflächen leicht, am Grund keine
      if (rough > 0) {
        const n = n1(x, y) * 0.55 + n2(x, y) * 0.35 + n3(x, y) * 0.1;
        let w;
        if (s <= 0) w = 0;
        else if (s >= 1) w = 0.45;
        else w = Math.min(1, s * 6) * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, s)));
        z += rough * 2.6 * w * n;
        if (s > 0 && s < 1) z = Math.max(zFloor + 0.2, z);
      }
      // Fluss im Talgrund
      if (riverOn) {
        const rw = v.riverWidth / 2;
        if (a < rw) z = zBed;
        else if (a < rw + 1.2) z = Math.min(z, zBed + ((a - rw) / 1.2) * (zFloor - zBed));
      }
      Z[j * nx + i] = Math.min(z, zTop + 1.5);
    }
  }
  return {
    g, Z, zTop, zFloor, zw: riverOn ? zw : null, zBed: riverOn ? zBed : null,
    river: riverOn ? { width: v.riverWidth, center: (y) => xc(y) + off } : null,
    center: xc, off, fHalf, L, D, F,
  };
}

/** Oberfläche mit Wasser (für die Auflager der Brücke). */
export function surfaceAt(V, i, j) {
  const z = V.Z[j * V.g.nx + i];
  return V.zw != null ? Math.max(z, V.zw) : z;
}

/** Oberfläche (mit Wasser) an einer beliebigen Stelle im Block, bilinear; außerhalb null. */
export function sampleSurface(V, x, y) {
  const { g } = V;
  if (x < 0 || y < 0 || x > (g.nx - 1) * g.c || y > (g.ny - 1) * g.c) return null;
  const u = Math.min(g.nx - 1.000001, x / g.c), w = Math.min(g.ny - 1.000001, y / g.c);
  const i = Math.floor(u), j = Math.floor(w), fu = u - i, fw = w - j;
  const z = (ii, jj) => surfaceAt(V, ii, jj);
  return (z(i, j) * (1 - fu) + z(i + 1, j) * fu) * (1 - fw) + (z(i, j + 1) * (1 - fu) + z(i + 1, j + 1) * fu) * fw;
}

/**
 * Untere Hüllkurve unter der Brücke (örtliche Koordinaten): P = tiefster Punkt der
 * Oberfläche im Streifen v0 … v1 an der Stelle u. Dort muss eine Stütze mindestens hinunter reichen.
 */
export function envelope(V, v0, v1) {
  const F = V.F, c = V.g.c;
  const u0 = Math.floor(F.uMinB / c) * c, n = Math.ceil((F.uMaxB - u0) / c) + 1;
  const P = new Float32Array(n);
  const nv = Math.max(2, Math.ceil((v1 - v0) / (c * 0.8)) + 1);
  for (let i = 0; i < n; i++) {
    const u = u0 + i * c;
    let m = Infinity;
    for (let k = 0; k < nv; k++) {
      const vv = v0 + ((v1 - v0) * k) / (nv - 1);
      const [x, y] = F.toBlock(u, vv);
      const z = sampleSurface(V, x, y);
      if (z != null && z < m) m = z;
    }
    P[i] = Number.isFinite(m) ? m : V.zTop;
  }
  // nur der Abschnitt, auf dem die Brücke liegen darf, zählt für Talgrund und Kanten
  const iA = Math.max(0, Math.round((F.uMin - u0) / c)), iB = Math.min(n - 1, Math.round((F.uMax - u0) / c));
  let iMin = iA;
  for (let i = iA; i <= iB; i++) if (P[i] < P[iMin]) iMin = i;
  const at = (u) => {
    const q = Math.min(n - 1.000001, Math.max(0, (u - u0) / c));
    const i = Math.floor(q), f = q - i;
    return P[i] * (1 - f) + P[i + 1] * f;
  };
  const edge = V.zTop - 0.8;
  let iL = iMin, iR = iMin;
  while (iL > 0 && P[iL] < edge) iL--;
  while (iR < n - 1 && P[iR] < edge) iR++;
  /** innerste Stellen links/rechts der Talmitte, an denen die Oberfläche die Höhe z erreicht */
  const sides = (z) => {
    let a = iMin, b = iMin;
    while (a > 0 && P[a] < z) a--;
    while (b < n - 1 && P[b] < z) b++;
    let ua = u0 + a * c, ub = u0 + b * c;
    if (a < iMin && P[a] >= z && P[a + 1] < z) ua = u0 + (a + (P[a] - z) / (P[a] - P[a + 1])) * c;
    if (b > iMin && P[b] >= z && P[b - 1] < z) ub = u0 + (b - (P[b] - z) / (P[b] - P[b - 1])) * c;
    return [ua, ub];
  };
  return { P, at, xMin: u0 + iMin * c, zMin: P[iMin], xL: u0 + iL * c, xR: u0 + iR * c, sides, c, u0 };
}

/**
 * Körper aus dem Raster Z über den Knoten [i0..i1] × [j0..j1]: Oberseite = Z, senkrechte
 * Wände, Boden bei zBot (mm). Wie im Topografie-Generator (heightSolid).
 */
export function heightSolid(Z, g, i0, j0, i1, j1, zBot = 0) {
  const W = i1 - i0 + 1, H = j1 - j0 + 1;
  const loop = [];
  for (let i = i0; i < i1; i++) loop.push([i, j0]);
  for (let j = j0; j < j1; j++) loop.push([i1, j]);
  for (let i = i1; i > i0; i--) loop.push([i, j1]);
  for (let j = j1; j > j0; j--) loop.push([i0, j]);
  const nTop = W * H, nB = loop.length;
  const V = new Float32Array((nTop + nB + 1) * 3);
  const top = (i, j) => (j - j0) * W + (i - i0);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const q = top(i, j) * 3;
    V[q] = g.x0 + i * g.c; V[q + 1] = g.y0 + j * g.c; V[q + 2] = Z[j * g.nx + i] / ZU;
  }
  loop.forEach(([i, j], k) => {
    const q = (nTop + k) * 3;
    V[q] = g.x0 + i * g.c; V[q + 1] = g.y0 + j * g.c; V[q + 2] = zBot / ZU;
  });
  const cq = (nTop + nB) * 3;
  V[cq] = g.x0 + ((i0 + i1) / 2) * g.c; V[cq + 1] = g.y0 + ((j0 + j1) / 2) * g.c; V[cq + 2] = zBot / ZU;
  const T = new Uint32Array(((W - 1) * (H - 1) * 2 + nB * 3) * 3);
  let t = 0;
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const a = top(i, j), b = top(i + 1, j), c = top(i + 1, j + 1), d = top(i, j + 1);
    const za = Z[j * g.nx + i], zb = Z[j * g.nx + i + 1], zc = Z[(j + 1) * g.nx + i + 1], zd = Z[(j + 1) * g.nx + i];
    if (Math.abs(za - zc) <= Math.abs(zb - zd)) { T[t++] = a; T[t++] = b; T[t++] = c; T[t++] = a; T[t++] = c; T[t++] = d; }
    else { T[t++] = a; T[t++] = b; T[t++] = d; T[t++] = b; T[t++] = c; T[t++] = d; }
  }
  const C = nTop + nB;
  for (let k = 0; k < nB; k++) {
    const A = loop[k], B = loop[(k + 1) % nB];
    const tA = top(A[0], A[1]), tB = top(B[0], B[1]), bA = nTop + k, bB = nTop + ((k + 1) % nB);
    T[t++] = tA; T[t++] = bA; T[t++] = bB;
    T[t++] = tA; T[t++] = bB; T[t++] = tB;
    T[t++] = C; T[t++] = bB; T[t++] = bA;
  }
  const Wm = G.wasm();
  const m = G.track(new Wm.Manifold(new Wm.Mesh({ numProp: 3, vertProperties: V, triVerts: T })));
  const st = m.status();
  if (st !== 'NoError') throw new Error('Geländenetz ungültig: ' + st);
  return m;
}

// ---------------------------------------------------------------------------
// Umgebung (seit 1.2): Straße zur Brücke, Nadelbäume
// ---------------------------------------------------------------------------
const smooth = (t) => t * t * (3 - 2 * t);

/**
 * Straße: Raster im Straßenstreifen (örtlich |v − yc| ≤ halbe Breite + 1,5 mm) auf zRoad
 * einebnen, außerhalb der Brücke (u ≤ uLeft bzw. u ≥ uRight). Daneben 2,5 mm Böschung,
 * die weich ins Gelände übergeht. Das Raster bleibt eine Höhenfläche – keine Überhänge.
 */
export function flattenRoad(V, uLeft, uRight, yc, halfW, zRoad) {
  const { g, Z, F } = V;
  const w1 = halfW + 1.5, w2 = w1 + 2.5;
  for (let j = 0; j < g.ny; j++) {
    for (let i = 0; i < g.nx; i++) {
      const [u, vv] = F.toLocal(i * g.c, j * g.c);
      if (u > uLeft && u < uRight) continue;
      const dv = Math.abs(vv - yc);
      if (dv >= w2) continue;
      // am Brückenende nicht in die Tasche hinein auslaufen: Übergang nur nach außen
      const k = j * g.nx + i;
      if (dv <= w1) Z[k] = zRoad;
      else Z[k] = zRoad + (Z[k] - zRoad) * smooth((dv - w1) / (w2 - w1));
    }
  }
}

/** Höhe des Rasters (ohne Wasser) an einer Stelle im Block, bilinear. */
function groundAt(V, x, y) {
  const { g, Z } = V;
  const u = Math.min(g.nx - 1.000001, Math.max(0, x / g.c)), w = Math.min(g.ny - 1.000001, Math.max(0, y / g.c));
  const i = Math.floor(u), j = Math.floor(w), fu = u - i, fw = w - j;
  const z = (ii, jj) => Z[jj * g.nx + ii];
  return (z(i, j) * (1 - fu) + z(i + 1, j) * fu) * (1 - fw) + (z(i, j + 1) * (1 - fu) + z(i + 1, j + 1) * fu) * fw;
}

/**
 * Nadelbäume verteilen. Nur wo der Boden über zMin liegt (Wiese), flach genug ist und weder
 * Brücke noch Straße stört (örtlicher Streifen |v − yc| < keep). Gruppen entstehen über ein
 * grobes Rauschen. Rückgabe: [{x, y, z0, r, h}] in Block-Koordinaten, z0 = Fußpunkt (mm).
 */
export function placeTrees(V, opts) {
  const { L, D, F } = V;
  const { seed, density, zMin, yc, keep } = opts;
  const R = rng(seed * 13 + 5);
  const cluster = valueNoise(seed * 13 + 6, 16);
  const per = { wenig: 220, mittel: 110, viel: 60 }[density] || 110; // mm² je Baum (im Mittel)
  const trees = [];
  const target = Math.round((L * D) / per);
  const edge = 3;
  for (let attempt = 0; attempt < target * 30 && trees.length < target * 2; attempt++) {
    const x = edge + R() * (L - 2 * edge), y = edge + R() * (D - 2 * edge);
    const r = 1.7 + R() * 1.0;
    const h = r * (2.7 + R() * 0.8);
    const accept = R();
    if (x < edge + r || x > L - edge - r || y < edge + r || y > D - edge - r) continue;
    const [, vv] = F.toLocal(x, y);
    if (keep > 0 && Math.abs(vv - yc) < keep + r) continue;
    // Boden unter dem Baum: tiefster und höchster Punkt am Fuß
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < 7; k++) {
      const a = (k / 6) * 2 * Math.PI;
      const z = k === 6 ? groundAt(V, x, y) : groundAt(V, x + r * Math.cos(a), y + r * Math.sin(a));
      lo = Math.min(lo, z); hi = Math.max(hi, z);
    }
    if (lo < zMin || hi - lo > 1.0 * r) continue;
    if (accept > Math.min(1, Math.max(0.04, 0.45 + 0.9 * cluster(x, y)))) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < t.r + r + 0.4)) continue;
    trees.push({ x, y, z0: Math.floor((lo - 0.4) / 0.2) * 0.2, r, h });
    if (trees.length >= target) break;
  }
  return trees;
}

/**
 * Umriss eines Nadelbaums (Radius, Höhe in mm) für eine Drehung um die Hochachse: drei Kegel
 * übereinander, jeder Absatz springt mit 40° gegen die Senkrechte nach außen – also ohne
 * Überhang über 45°. Spitze gekappt auf 0,6 mm Durchmesser.
 */
export function treeProfile(r, h) {
  const k = [1, 0.78, 0.56], cut = 0.42;
  const pts = [[0, 0], [r, 0]];
  const st = 1.2; // Absatz: Höhe je mm nach außen (≈ 40° gegen die Senkrechte)
  // Höhen der drei Stufen so wählen, dass die Spitze bei h liegt
  const steps = [(k[1] - k[0] * cut) * r * st, (k[2] - k[1] * cut) * r * st];
  const body = Math.max(1, h - steps[0] - steps[1]);
  const th = [0.42, 0.32, 0.26].map((f) => f * body);
  let z = 0;
  for (let i = 0; i < 3; i++) {
    z += th[i];
    if (i < 2) {
      pts.push([k[i] * r * cut, z]);
      z += steps[i];
      pts.push([k[i + 1] * r, z]);
    } else {
      pts.push([0.3, z]);
      pts.push([0, z]);
    }
  }
  return pts;
}
