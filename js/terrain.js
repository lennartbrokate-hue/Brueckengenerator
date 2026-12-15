// terrain.js – das Tal als Höhenraster und als geschlossener Körper.
// X = Brückenachse, Y = Talrichtung, Z = Höhe (mm). Das Raster beschreibt die Oberfläche
// z = h(x, y); damit hat das Gelände nie Überhänge und druckt ohne Stützen.
import * as G from './lib/geo.js';
import { ZU } from './lib/geo.js';

export const CELL = 0.5; // Rasterweite in mm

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
export function makeValley(v) {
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

  const c = CELL;
  const nx = Math.round(L / c) + 1, ny = Math.round(D / c) + 1;
  const g = { x0: 0, y0: 0, c, nx, ny };
  const Z = new Float32Array(nx * ny);
  const runL = half + off, runR = half - off;
  for (let j = 0; j < ny; j++) {
    const y = j * c;
    const cx = xc(y) + off; // Mitte des Talgrunds
    for (let i = 0; i < nx; i++) {
      const x = i * c;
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
    center: xc, off, fHalf, L, D,
  };
}

/** Oberfläche mit Wasser (für die Auflager der Brücke). */
export function surfaceAt(V, i, j) {
  const z = V.Z[j * V.g.nx + i];
  return V.zw != null ? Math.max(z, V.zw) : z;
}

/**
 * Untere Hüllkurve unter der Brücke: P[i] = tiefster Punkt der Oberfläche im Streifen
 * y0 … y1 an der Stelle x = i · c. Dort muss eine Stütze mindestens hinunter reichen.
 */
export function envelope(V, y0, y1) {
  const { g } = V;
  const j0 = Math.max(0, Math.floor(y0 / g.c)), j1 = Math.min(g.ny - 1, Math.ceil(y1 / g.c));
  const P = new Float32Array(g.nx);
  for (let i = 0; i < g.nx; i++) {
    let m = Infinity;
    for (let j = j0; j <= j1; j++) m = Math.min(m, surfaceAt(V, i, j));
    P[i] = m;
  }
  let iMin = 0;
  for (let i = 1; i < g.nx; i++) if (P[i] < P[iMin]) iMin = i;
  const at = (x) => {
    const u = Math.min(g.nx - 1.000001, Math.max(0, x / g.c));
    const i = Math.floor(u), f = u - i;
    return P[i] * (1 - f) + P[i + 1] * f;
  };
  // Talkanten: von der tiefsten Stelle nach außen, bis die Oberfläche fast die Hochfläche erreicht
  const edge = V.zTop - 0.8;
  let iL = iMin, iR = iMin;
  while (iL > 0 && P[iL] < edge) iL--;
  while (iR < g.nx - 1 && P[iR] < edge) iR++;
  /** innerste Stellen links/rechts der Talmitte, an denen die Oberfläche die Höhe z erreicht */
  const sides = (z) => {
    let a = iMin, b = iMin;
    while (a > 0 && P[a] < z) a--;
    while (b < g.nx - 1 && P[b] < z) b++;
    const xa = a * g.c + (P[a] >= z && a < iMin && P[a + 1] < z ? ((P[a] - z) / (P[a] - P[a + 1])) * g.c : 0);
    const xb = b * g.c - (P[b] >= z && b > iMin && P[b - 1] < z ? ((P[b] - z) / (P[b] - P[b - 1])) * g.c : 0);
    return [xa, xb];
  };
  return { P, at, xMin: iMin * g.c, zMin: P[iMin], xL: iL * g.c, xR: iR * g.c, sides, c: g.c };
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
